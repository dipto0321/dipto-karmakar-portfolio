import { sendInquiryNotification } from "@/lib/inquiries/notification"
import { createInquiryHandler } from "@/lib/inquiries/handler"
import { siteConfig } from "@/content/site"
import {
  claimInquiryDelivery,
  setInquiryDelivery,
  storeInquiry,
} from "@/lib/supabase/inquiry-writer"

export const runtime = "nodejs"

// Requires separate hosting, provider and hosted staging approval before release.
const intakeApproved = false
const emailApproved = false
const siteKey =
  intakeApproved && process.env.TURNSTILE_SECRET_KEY
    ? process.env.TURNSTILE_SITE_KEY
    : undefined

export function GET() {
  return Response.json(
    { siteKey: siteKey ?? null },
    { headers: { "Cache-Control": "no-store" } }
  )
}

export const POST = createInquiryHandler({
  hostname: "www.diptokarmakar.me",
  turnstileSecret: siteKey ? process.env.TURNSTILE_SECRET_KEY : undefined,
  storeInquiry,
  claimInquiryDelivery,
  setInquiryDelivery,
  sendInquiryNotification,
  email: siteConfig.contact.email.replace("mailto:", ""),
  supabaseSecret:
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY,
  notificationConfig: emailApproved
    ? {
        apiKey: process.env.RESEND_API_KEY,
        from: process.env.INQUIRY_NOTIFICATION_FROM,
        to: process.env.INQUIRY_NOTIFICATION_TO,
      }
    : {},
  deployment:
    process.env.VERCEL === "1"
      ? "vercel"
      : process.env.NODE_ENV === "production"
        ? "unsupported"
        : "local",
})
