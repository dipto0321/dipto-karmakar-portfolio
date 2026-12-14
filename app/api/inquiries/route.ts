import { sendInquiryNotification } from "@/lib/inquiries/notification"
import { createInquiryHandler } from "@/lib/inquiries/handler"
import { siteConfig } from "@/content/site"
import {
  claimInquiryDelivery,
  setInquiryDelivery,
  storeInquiry,
} from "@/lib/supabase/inquiry-writer"

export const runtime = "nodejs"

export const POST = createInquiryHandler({
  storeInquiry,
  claimInquiryDelivery,
  setInquiryDelivery,
  sendInquiryNotification,
  email: siteConfig.contact.email.replace("mailto:", ""),
  supabaseSecret:
    process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY,
  notificationConfig: {
    apiKey: process.env.RESEND_API_KEY,
    from: process.env.INQUIRY_NOTIFICATION_FROM,
    to: process.env.INQUIRY_NOTIFICATION_TO,
  },
  deployment:
    process.env.VERCEL === "1"
      ? "vercel"
      : process.env.NODE_ENV === "production"
        ? "unsupported"
        : "local",
})
