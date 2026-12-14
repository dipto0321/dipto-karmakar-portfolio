import "server-only"

import { createClient } from "@supabase/supabase-js"

import type { InquiryPayload } from "@/lib/inquiries/validation"

type StoredInquiry = {
  inquiry_id: string
  was_created: boolean
  delivery_status: "pending" | "sent" | "failed" | "not_configured"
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

export async function storeInquiry(
  idempotencyKey: string,
  payload: InquiryPayload,
  rateLimitHash: string
): Promise<StoreInquiryResult> {
  if (!inquiryClient) return { ok: false, code: "not_configured" }

  const { data, error } = await inquiryClient.rpc("submit_client_inquiry", {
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
  status: "sent" | "failed" | "not_configured",
  failureCode?: string
) {
  if (!inquiryClient) return false
  const { error } = await inquiryClient.rpc("set_client_inquiry_delivery", {
    p_inquiry_id: inquiryId,
    p_delivery_status: status,
    p_failure_code: failureCode ?? null,
  })
  return !error
}
