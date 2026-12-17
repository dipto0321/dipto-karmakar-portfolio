import { createHmac, randomUUID } from "node:crypto"
import { isIP } from "node:net"

import { verifyTurnstile } from "./turnstile.ts"
import { validateInquiry } from "./validation.ts"
import type { InquiryPayload, InquiryValidation } from "./validation.ts"
import type {
  InquiryNotification,
  NotificationConfig,
  NotificationResult,
} from "./notification"

const maxRequestBytes = 24_000
const providerIdempotencyWindowMs = 23 * 60 * 60 * 1000
const idempotencyPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

type DeliveryStatus =
  | "pending"
  | "sending"
  | "sent"
  | "failed"
  | "unknown"
  | "not_configured"
  | "recovered"

type StoredInquiry = {
  inquiry_id: string
  was_created: boolean
  delivery_status: DeliveryStatus
  created_at: string
}

type Dependencies = {
  storeInquiry: (
    idempotencyKey: string,
    payload: InquiryPayload,
    rateLimitHash: string
  ) => Promise<
    { ok: true; inquiry: StoredInquiry } | { ok: false; code: string }
  >
  claimInquiryDelivery: (
    inquiryId: string,
    leaseToken: string
  ) => Promise<{ claimed: boolean; status: DeliveryStatus | "blocked" } | null>
  setInquiryDelivery: (
    inquiryId: string,
    leaseToken: string,
    result: NotificationResult
  ) => Promise<boolean>
  sendInquiryNotification: (
    inquiry: InquiryNotification,
    config: NotificationConfig
  ) => Promise<NotificationResult>
  email: string
  turnstileSecret?: string
  hostname: string
  siteverifyFetch?: typeof fetch
  supabaseSecret?: string
  notificationConfig: NotificationConfig
  deployment: "vercel" | "local" | "unsupported"
}

type SubmissionResponse = {
  ok: boolean
  delivery?: "sent" | "pending" | "needs_email" | "recovered"
  errors?: Record<string, string>
  message?: string
}

function response(
  body: SubmissionResponse,
  status: number,
  json: boolean,
  email: string
) {
  if (json) {
    return Response.json(body, {
      status,
      headers: { "Cache-Control": "no-store" },
    })
  }

  const title = body.ok ? "Inquiry received" : "Inquiry not sent"
  const message =
    body.message ??
    (body.ok
      ? body.delivery === "needs_email"
        ? "Your inquiry was saved, but email notification was not confirmed. Please email me directly."
        : body.delivery === "pending"
          ? "Your inquiry was saved and its notification is being processed. Please wait before sending a duplicate."
          : "Your inquiry was saved. I will follow up by email."
      : "Please use the direct email link below to send your inquiry.")
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><main><h1>${title}</h1><p>${message}</p><p><a href="mailto:${email}">${email}</a></p><p><a href="/work-with-me#inquiry">Return to the inquiry form</a></p></main></html>`
  return new Response(html, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/html; charset=utf-8",
    },
  })
}

async function readBoundedBody(
  request: Request
): Promise<string | "too_large" | "invalid"> {
  const declaredLength = Number(request.headers.get("content-length") ?? 0)
  if (declaredLength > maxRequestBytes) return "too_large"

  const reader = request.body?.getReader()
  if (!reader) return "invalid"

  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxRequestBytes) {
      await reader.cancel()
      return "too_large"
    }
    chunks.push(value)
  }

  const body = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(body)
  } catch {
    return "invalid"
  }
}

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin")
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  if (!origin || !host) return false

  try {
    const parsed = new URL(origin)
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.host.toLowerCase() === host.toLowerCase()
    )
  } catch {
    return false
  }
}

function formDataToPayload(data: URLSearchParams) {
  return {
    "cf-turnstile-response": data.get("cf-turnstile-response"),
    name: data.get("name"),
    email: data.get("email"),
    service: data.get("service"),
    description: data.get("description"),
    company: data.get("company"),
    timeline: data.get("timeline"),
    budget: data.get("budget"),
    consent: data.get("consent") === "on",
    website: data.get("website"),
  }
}

function trustedClientIp(
  request: Request,
  deployment: Dependencies["deployment"]
) {
  if (deployment === "local") return "127.0.0.1"
  if (deployment !== "vercel") return null

  const forwarded = request.headers.get("x-forwarded-for")?.trim()
  if (!forwarded || forwarded.includes(",") || isIP(forwarded) === 0)
    return null

  if (isIP(forwarded) === 4) return forwarded
  try {
    return new URL(`http://[${forwarded}]/`).hostname
      .replace(/^\[|\]$/g, "")
      .toLowerCase()
  } catch {
    return null
  }
}

export function createInquiryHandler(dependencies: Dependencies) {
  return async function POST(request: Request) {
    const respond = (body: SubmissionResponse, status: number, json: boolean) =>
      response(body, status, json, dependencies.email)
    const contentType = request.headers.get("content-type") ?? ""
    const json = contentType.includes("application/json")
    const form = contentType.includes("application/x-www-form-urlencoded")

    if (!json && !form)
      return respond(
        { ok: false, message: "Use the inquiry form or email directly." },
        415,
        json
      )
    if (!isSameOrigin(request))
      return respond(
        { ok: false, message: "This inquiry could not be accepted." },
        403,
        json
      )

    let input: unknown
    let formIdempotencyKey: string | null = null
    if (json) {
      const body = await readBoundedBody(request)
      if (body === "too_large")
        return respond(
          {
            ok: false,
            message: "The inquiry is too large. Shorten it and try again.",
          },
          413,
          true
        )
      if (body === "invalid")
        return respond(
          { ok: false, message: "Check the form fields and try again." },
          400,
          true
        )
      try {
        input = JSON.parse(body) as unknown
      } catch {
        return respond(
          { ok: false, message: "Check the form fields and try again." },
          400,
          true
        )
      }
    } else {
      const body = await readBoundedBody(request)
      if (body === "too_large")
        return respond(
          {
            ok: false,
            message: "The inquiry is too large. Shorten it and try again.",
          },
          413,
          false
        )
      if (body === "invalid")
        return respond(
          { ok: false, message: "Check the form fields and try again." },
          400,
          false
        )
      const formData = new URLSearchParams(body)
      input = formDataToPayload(formData)
      formIdempotencyKey = formData.get("idempotency_key") || null
    }

    if (typeof input === "object" && input !== null && "website" in input) {
      const website = Reflect.get(input, "website")
      if (typeof website === "string" && website.trim())
        return respond({ ok: true, delivery: "sent" }, 201, json)
    }

    const validation: InquiryValidation = validateInquiry(input)
    if (!validation.ok)
      return respond(
        {
          ok: false,
          errors: validation.errors,
          message: "Review the highlighted fields.",
        },
        422,
        json
      )

    const submittedKey =
      request.headers.get("idempotency-key") ?? formIdempotencyKey
    if (!submittedKey || !idempotencyPattern.test(submittedKey))
      return respond(
        {
          ok: false,
          message: json
            ? "Refresh the page and try again."
            : "The secure form needs JavaScript. Please use the direct email link below.",
        },
        400,
        json
      )

    if (!dependencies.supabaseSecret)
      return respond(
        { ok: false, message: "The secure form is temporarily unavailable." },
        503,
        json
      )

    const ip = trustedClientIp(request, dependencies.deployment)
    if (!ip)
      return respond(
        { ok: false, message: "The secure form is temporarily unavailable." },
        503,
        json
      )
    const origin = new URL(request.headers.get("origin")!)
    if (
      origin.hostname !== dependencies.hostname ||
      (dependencies.deployment !== "local" && origin.protocol !== "https:")
    )
      return respond(
        { ok: false, message: "This inquiry could not be accepted." },
        403,
        json
      )
    const verification = await verifyTurnstile(
      typeof input === "object" && input
        ? Reflect.get(input, "cf-turnstile-response")
        : null,
      dependencies.turnstileSecret,
      dependencies.hostname,
      dependencies.siteverifyFetch
    )
    if (verification !== 200)
      return respond(
        {
          ok: false,
          message: "Verification failed. Please retry or email me directly.",
        },
        verification,
        json
      )
    const rateLimitHash = createHmac("sha256", dependencies.supabaseSecret)
      .update(`client-inquiry-ip:${ip}`)
      .digest("hex")

    const stored = await dependencies.storeInquiry(
      submittedKey,
      validation.value,
      rateLimitHash
    )
    if (!stored.ok) {
      if (stored.code === "INQUIRY_GLOBAL_LIMIT")
        return respond(
          {
            ok: false,
            message:
              "The daily inquiry limit was reached. Please email me directly.",
          },
          429,
          json
        )
      if (stored.code.includes("INQUIRY_RATE_LIMITED"))
        return respond(
          {
            ok: false,
            message:
              "Too many inquiries were sent from this connection. Try again in an hour.",
          },
          429,
          json
        )
      if (stored.code.includes("INQUIRY_IDEMPOTENCY_CONFLICT"))
        return respond(
          {
            ok: false,
            message: "Refresh the page before resubmitting this inquiry.",
          },
          409,
          json
        )
      console.error("[inquiries] private storage request failed")
      return respond(
        { ok: false, message: "The secure form is temporarily unavailable." },
        503,
        json
      )
    }

    const { inquiry } = stored
    if (inquiry.delivery_status === "sent")
      return respond({ ok: true, delivery: "sent" }, 201, json)
    if (inquiry.delivery_status === "unknown")
      return respond({ ok: true, delivery: "needs_email" }, 201, json)
    if (
      !inquiry.was_created &&
      Date.now() - Date.parse(inquiry.created_at) >= providerIdempotencyWindowMs
    )
      return respond({ ok: true, delivery: "needs_email" }, 201, json)

    if (inquiry.delivery_status === "recovered")
      return respond({ ok: true, delivery: "recovered" }, 201, json)

    const { apiKey, from, to } = dependencies.notificationConfig
    if (!apiKey || !from || !to)
      return respond({ ok: true, delivery: "needs_email" }, 201, json)
    const leaseToken = randomUUID()
    const claim = await dependencies.claimInquiryDelivery(
      inquiry.inquiry_id,
      leaseToken
    )
    if (!claim || (claim.claimed && claim.status !== "sending"))
      return respond({ ok: true, delivery: "needs_email" }, 201, json)
    if (!claim.claimed) {
      return respond(
        {
          ok: true,
          delivery:
            claim.status === "sending" || claim.status === "pending"
              ? "pending"
              : "needs_email",
        },
        201,
        json
      )
    }

    const notification = await dependencies.sendInquiryNotification(
      {
        inquiryId: inquiry.inquiry_id,
        idempotencyKey: submittedKey,
        payload: validation.value,
      },
      dependencies.notificationConfig
    )

    const statusRecorded = await dependencies.setInquiryDelivery(
      inquiry.inquiry_id,
      leaseToken,
      notification
    )
    if (!statusRecorded)
      console.error("[inquiries] notification status update failed")

    if (notification.status === "sent" && statusRecorded)
      return respond({ ok: true, delivery: "sent" }, 201, json)

    return respond({ ok: true, delivery: "needs_email" }, 201, json)
  }
}
