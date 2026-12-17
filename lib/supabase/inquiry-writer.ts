import "server-only"

import { createClient } from "@supabase/supabase-js"

import type { NotificationResult } from "@/lib/inquiries/notification"
import type { InquiryPayload } from "@/lib/inquiries/validation"

type StoredInquiry = {
  inquiry_id: string
  was_created: boolean
  delivery_status:
    | "pending"
    | "sending"
    | "sent"
    | "failed"
    | "unknown"
    | "not_configured"
    | "recovered"
  created_at: string
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseSecret =
  process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY

const inquiryClient =
  supabaseUrl && supabaseSecret
    ? createClient(supabaseUrl, supabaseSecret, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null

export type StoreInquiryResult =
  { ok: true; inquiry: StoredInquiry } | { ok: false; code: string }

export async function claimInquiryDelivery(
  inquiryId: string,
  leaseToken: string
): Promise<{
  claimed: boolean
  status: StoredInquiry["delivery_status"] | "blocked"
} | null> {
  if (!inquiryClient) return null
  const { data, error } = await inquiryClient.rpc(
    "claim_client_inquiry_delivery_v2",
    { p_inquiry_id: inquiryId, p_lease_token: leaseToken }
  )
  if (error) return null
  const claim = (Array.isArray(data) ? data[0] : data) as
    | {
        claimed: boolean
        delivery_status: StoredInquiry["delivery_status"] | "blocked"
      }
    | undefined
  if (typeof claim?.claimed !== "boolean" || !claim.delivery_status) return null
  return { claimed: claim.claimed, status: claim.delivery_status }
}

export async function storeInquiry(
  idempotencyKey: string,
  payload: InquiryPayload,
  rateLimitHash: string
): Promise<StoreInquiryResult> {
  if (!inquiryClient) return { ok: false, code: "not_configured" }

  const { data, error } = await inquiryClient.rpc("submit_client_inquiry_v2", {
    p_idempotency_key: idempotencyKey,
    p_name: payload.name,
    p_email: payload.email,
    p_service: payload.service,
    p_description: payload.description,
    p_company: payload.company,
    p_timeline: payload.timeline,
    p_budget: payload.budget,
    p_consent: payload.consent,
    p_rate_limit_hash: rateLimitHash,
  })

  if (error) return { ok: false, code: error.message }

  const inquiry = (Array.isArray(data) ? data[0] : data) as
    StoredInquiry | undefined
  if (!inquiry?.inquiry_id) return { ok: false, code: "empty_result" }
  return { ok: true, inquiry }
}

export async function setInquiryDelivery(
  inquiryId: string,
  leaseToken: string,
  result: NotificationResult
) {
  if (!inquiryClient) return false
  const status =
    result.status === "failed"
      ? result.failureCode === "provider_timeout" ||
        result.failureCode === "provider_unavailable"
        ? "unknown"
        : "failed"
      : result.status
  const { data, error } = await inquiryClient.rpc(
    "set_client_inquiry_delivery",
    {
      p_inquiry_id: inquiryId,
      p_lease_token: leaseToken,
      p_delivery_status: status,
      p_failure_code: result.status === "failed" ? result.failureCode : null,
    }
  )
  return !error && data === true
}
