import { NextRequest } from "next/server"
import {
  defaults,
  detail,
  document,
  inbox,
  signIn,
  statuses,
  type Filters,
} from "@/features/inquiries/admin/view"
import { inquiryServices } from "@/lib/inquiries/validation"
import {
  inquiryReader,
  localInboxConfig,
  ownerIdPattern,
  verifiedReader,
} from "@/lib/supabase/inquiry-reader"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const cookieName = "inquiry_owner"
const path = "/admin/inquiries"
type Config = NonNullable<ReturnType<typeof localInboxConfig>>

function unavailable() {
  return document(
    '<h1>Inbox unavailable</h1><p>Check the local inbox configuration and try again.</p><p><a href="/admin/inquiries">Return to inbox</a></p>',
    503
  )
}

function redirect(token = "", age = 0) {
  const response = document("", 303)
  response.headers.set("Location", path)
  response.headers.set(
    "Set-Cookie",
    `${cookieName}=${token}; Path=${path}; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`
  )
  return response
}

async function read(
  request: NextRequest,
  config: Config,
  filters: Filters,
  id?: string
) {
  const reader = await verifiedReader(
    config,
    request.cookies.get(cookieName)?.value
  )
  if (!reader) return signIn()
  if (id !== undefined) {
    if (!ownerIdPattern.test(id))
      return document("<h1>Inquiry not found</h1>", 404)
    const { data, error } = await reader.rpc("get_owner_inquiry", { p_id: id })
    if (error) return error.code === "42501" ? signIn() : unavailable()
    return data
      ? detail(data)
      : document(
          '<h1>Inquiry not found</h1><a href="/admin/inquiries">Back to inquiries</a>',
          404
        )
  }
  const { data, error } = await reader.rpc("list_owner_inquiries", {
    p_search: filters.search,
    p_service: filters.service,
    p_status: filters.status,
    p_days: filters.days,
    p_page: filters.page,
  })
  if (error) return error.code === "42501" ? signIn() : unavailable()
  return inbox(data.rows, data.counts, filters)
}

export async function GET(request: NextRequest) {
  const config = localInboxConfig(request.url)
  if (!config) return document("<h1>Not found</h1>", 404)
  try {
    return await read(
      request,
      config,
      defaults,
      request.nextUrl.searchParams.get("id") ?? undefined
    )
  } catch {
    return unavailable()
  }
}

export async function POST(request: NextRequest) {
  const config = localInboxConfig(request.url)
  if (!config) return document("<h1>Not found</h1>", 404)
  if (
    request.headers.get("origin") !== config.origin ||
    !request.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded")
  ) {
    return document("<h1>Request rejected</h1>", 403)
  }
  try {
    // Bound the actual body before parsing, including chunked requests.
    const stream = request.body?.getReader()
    if (!stream) return document("<h1>Invalid request</h1>", 400)
    const decoder = new TextDecoder()
    let size = 0
    let body = ""
    while (true) {
      const { done, value } = await stream.read()
      if (done) break
      size += value.byteLength
      if (size > 4096) {
        await stream.cancel()
        return document("<h1>Request too large</h1>", 413)
      }
      body += decoder.decode(value, { stream: true })
    }
    const form = new URLSearchParams(body + decoder.decode())
    const action = form.get("action")
    const token = request.cookies.get(cookieName)?.value
    if (action === "logout") {
      // Revoke the current local session via the Auth endpoint. The database
      // also checks session existence before each read.
      if (token && token.length <= 3500) {
        const result = await inquiryReader(config, token).auth.admin.signOut(
          token,
          "local"
        )
        if (
          result.error &&
          ![401, 403, 404].includes(result.error.status ?? 0)
        ) {
          const response = unavailable()
          response.headers.set(
            "Set-Cookie",
            `${cookieName}=; Path=${path}; HttpOnly; Secure; SameSite=Strict; Max-Age=0`
          )
          return response
        }
      }
      return redirect()
    }
    if (action === "login") {
      const email = form.get("email") ?? ""
      const password = form.get("password") ?? ""
      if (!email || email.length > 254 || !password || password.length > 256)
        return signIn("Sign-in failed.")
      const reader = inquiryReader(config)
      const { data, error } = await reader.auth.signInWithPassword({
        email,
        password,
      })
      if (
        error ||
        !data.session ||
        data.user?.id !== config.ownerId ||
        data.user.is_anonymous
      ) {
        if (data.session) await reader.auth.signOut({ scope: "local" })
        return signIn("Sign-in failed.")
      }
      const access = data.session.access_token
      if (
        !/^[\w.-]+$/.test(access) ||
        access.length > 3500 ||
        !Number.isInteger(data.session.expires_in) ||
        data.session.expires_in <= 0
      )
        return signIn("Sign-in failed.")
      return redirect(access, Math.min(3600, data.session.expires_in))
    }
    if (action !== "filter") return document("<h1>Invalid request</h1>", 400)
    const filters = {
      search: form.get("search") ?? "",
      service: form.get("service") ?? "",
      status: form.get("status") ?? "",
      days: Number(form.get("days") ?? 0),
      page: Number(form.get("page") ?? 0),
    }
    if (
      filters.search.length > 120 ||
      (filters.service &&
        !inquiryServices.some((value) => value === filters.service)) ||
      (filters.status && !statuses.some((value) => value === filters.status)) ||
      ![0, 7, 30, 90].includes(filters.days) ||
      !Number.isInteger(filters.page) ||
      filters.page < 0 ||
      filters.page > 899
    ) {
      return document("<h1>Invalid filters</h1>", 400)
    }
    return await read(request, config, filters)
  } catch {
    return unavailable()
  }
}
