import type { InquiryPayload } from "./validation"

export type InquiryNotification = {
  inquiryId: string
  idempotencyKey: string
  payload: InquiryPayload
}

export type NotificationConfig = {
  apiKey?: string
  from?: string
  to?: string
}

export type NotificationResult =
  | { status: "sent" }
  | {
      status: "failed"
      failureCode:
        | "provider_unavailable"
        | "provider_rejected"
        | "provider_rate_limited"
        | "provider_timeout"
    }
  | { status: "not_configured" }

const serviceLabels: Record<InquiryPayload["service"], string> = {
  modernization: "Software modernization",
  product_mvp: "Product and MVP engineering",
  backend_api_integrations: "Backend APIs and integrations",
  b2b_partnership: "Embedded B2B engineering",
  other: "Other engineering work",
}

export async function sendInquiryNotification(
  inquiry: InquiryNotification,
  config: NotificationConfig,
  send: typeof fetch = fetch
): Promise<NotificationResult> {
  if (!config.apiKey || !config.from || !config.to)
    return { status: "not_configured" }

  const { payload } = inquiry
  const text = [
    `Name: ${payload.name}`,
    `Email: ${payload.email}`,
    `Service: ${serviceLabels[payload.service]}`,
    `Company: ${payload.company ?? "Not provided"}`,
    `Timeline: ${payload.timeline ?? "Not provided"}`,
    `Budget: ${payload.budget ?? "Not provided"}`,
    "",
    "Inquiry:",
    payload.description,
    "",
    "Consent: inquiry-privacy-v1",
  ].join("\n")

  try {
    const response = await send("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `client-inquiry/${inquiry.idempotencyKey}`,
      },
      body: JSON.stringify({
        from: config.from,
        to: [config.to],
        reply_to: payload.email,
        subject: `Website inquiry: ${serviceLabels[payload.service]}`,
        text,
      }),
      redirect: "error",
      signal: AbortSignal.timeout(4000),
    })

    if (response.ok) return { status: "sent" }
    if (response.status === 429)
      return { status: "failed", failureCode: "provider_rate_limited" }
    if (response.status >= 500)
      return { status: "failed", failureCode: "provider_unavailable" }
    return { status: "failed", failureCode: "provider_rejected" }
  } catch (error) {
    return {
      status: "failed",
      failureCode:
        error instanceof Error && error.name === "TimeoutError"
          ? "provider_timeout"
          : "provider_unavailable",
    }
  }
}
