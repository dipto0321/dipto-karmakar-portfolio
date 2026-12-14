import { createHmac } from "node:crypto"

import { siteConfig } from "@/content/site"
import { sendInquiryNotification } from "@/lib/inquiries/notification"
import { validateInquiry } from "@/lib/inquiries/validation"
import { setInquiryDelivery, storeInquiry } from "@/lib/supabase/inquiry-writer"

const maxRequestBytes = 24_000
const idempotencyPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export const runtime = "nodejs"

type SubmissionResponse = {
  ok: boolean
  delivery?: "sent" | "needs_email"
  errors?: Record<string, string>
  message?: string
}

function response(body: SubmissionResponse, status: number, json: boolean) {
  if (json) {
    return Response.json(body, {
      status,
      headers: { "Cache-Control": "no-store" },
    })
  }

  const email = siteConfig.contact.email.replace("mailto:", "")
  const title = body.ok ? "Inquiry received" : "Inquiry not sent"
  const message =
    body.message ??
    (body.ok
      ? body.delivery === "needs_email"
        ? "Your inquiry was saved, but email notification was not confirmed. Please email me directly."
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
    return new TextDecoder().decode(body)
  } catch {
    return "invalid"
  }
}

async function readJson(
  request: Request
): Promise<unknown | "too_large" | "invalid"> {
  const body = await readBoundedBody(request)
  if (body === "too_large" || body === "invalid") return body
  try {
    return JSON.parse(body) as unknown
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
    return new URL(origin).host.toLowerCase() === host.toLowerCase()
  } catch {
    return false
  }
}

function formDataToPayload(data: URLSearchParams) {
  return {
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

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? ""
  const json = contentType.includes("application/json")
  const form = contentType.includes("application/x-www-form-urlencoded")

  if (!json && !form)
    return response(
      { ok: false, message: "Use the inquiry form or email directly." },
      415,
      json
    )
  if (!isSameOrigin(request))
    return response(
      { ok: false, message: "This inquiry could not be accepted." },
      403,
      json
    )

  let input: unknown
  let formIdempotencyKey: string | null = null
  if (json) {
    input = await readJson(request)
    if (input === "too_large")
      return response(
        {
          ok: false,
          message: "The inquiry is too large. Shorten it and try again.",
        },
        413,
        true
      )
    if (input === "invalid")
      return response(
        { ok: false, message: "Check the form fields and try again." },
        400,
        true
      )
  } else {
    const body = await readBoundedBody(request)
    if (body === "too_large")
      return response(
        {
          ok: false,
          message: "The inquiry is too large. Shorten it and try again.",
        },
        413,
        false
      )
    if (body === "invalid") {
      return response(
        { ok: false, message: "Check the form fields and try again." },
        400,
        false
      )
    }
    const formData = new URLSearchParams(body)
    input = formDataToPayload(formData)
    formIdempotencyKey = formData.get("idempotency_key") || null
  }

  if (typeof input === "object" && input !== null && "website" in input) {
    const website = Reflect.get(input, "website")
    if (typeof website === "string" && website.trim())
      return response({ ok: true, delivery: "sent" }, 201, json)
  }

  const validation = validateInquiry(input)
  if (!validation.ok)
    return response(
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
    return response(
      {
        ok: false,
        message: json
          ? "Refresh the page and try again."
          : "The secure form needs JavaScript. Please use the direct email link below.",
      },
      400,
      json
    )
  const idempotencyKey = submittedKey

  const secret =
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) {
    return response(
      { ok: false, message: "The secure form is temporarily unavailable." },
      503,
      json
    )
  }

  // Vercel overwrites x-forwarded-for with the client's public IP. Do not use
  // this header directly on a deployment behind an untrusted proxy.
  const ip = request.headers.get("x-forwarded-for")?.trim() || "unknown"
  const rateLimitHash = createHmac("sha256", secret)
    .update(`client-inquiry-ip:${ip}`)
    .digest("hex")

  const stored = await storeInquiry(
    idempotencyKey,
    validation.value,
    rateLimitHash
  )
  if (!stored.ok) {
    if (stored.code.includes("INQUIRY_RATE_LIMITED")) {
      return response(
        {
          ok: false,
          message:
            "Too many inquiries were sent from this connection. Try again in an hour.",
        },
        429,
        json
      )
    }
    if (stored.code.includes("INQUIRY_IDEMPOTENCY_CONFLICT"))
      return response(
        {
          ok: false,
          message: "Refresh the page before resubmitting this inquiry.",
        },
        409,
        json
      )
    console.error("[inquiries] private storage request failed")
    return response(
      { ok: false, message: "The secure form is temporarily unavailable." },
      503,
      json
    )
  }

  if (stored.inquiry.delivery_status === "sent")
    return response({ ok: true, delivery: "sent" }, 201, json)

  const providerIdempotencyWindowMs = 23 * 60 * 60 * 1000
  if (
    !stored.inquiry.was_created &&
    Date.now() - Date.parse(stored.inquiry.created_at) >=
      providerIdempotencyWindowMs
  ) {
    return response({ ok: true, delivery: "needs_email" }, 201, json)
  }

  const notification = await sendInquiryNotification(
    {
      inquiryId: stored.inquiry.inquiry_id,
      idempotencyKey,
      payload: validation.value,
    },
    {
      apiKey: process.env.RESEND_API_KEY,
      from: process.env.INQUIRY_NOTIFICATION_FROM,
      to: process.env.INQUIRY_NOTIFICATION_TO,
    }
  )

  const statusRecorded = await setInquiryDelivery(
    stored.inquiry.inquiry_id,
    notification.status,
    notification.status === "failed" ? notification.failureCode : undefined
  )
  if (!statusRecorded)
    console.error("[inquiries] notification status update failed")

  if (notification.status === "sent" && statusRecorded)
    return response({ ok: true, delivery: "sent" }, 201, json)

  return response({ ok: true, delivery: "needs_email" }, 201, json)
}
