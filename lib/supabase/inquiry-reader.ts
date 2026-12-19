import { createClient } from "@supabase/supabase-js"

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const ownerIdPattern = uuid

// Only isolated loopback projects are supported until hosted release approval.
export function localInboxConfig(requestUrl: string) {
  const url = process.env.INQUIRY_ADMIN_LOCAL_URL
  const key = process.env.INQUIRY_ADMIN_LOCAL_PUBLIC_KEY
  const ownerId = process.env.INQUIRY_ADMIN_OWNER_ID
  const origin = process.env.INQUIRY_ADMIN_LOCAL_ORIGIN
  if (
    !url ||
    !key ||
    !ownerId ||
    !uuid.test(ownerId) ||
    !origin ||
    process.env.VERCEL
  )
    return null
  try {
    const backend = new URL(url)
    const frontend = new URL(origin)
    if (
      backend.origin !== url ||
      frontend.origin !== origin ||
      backend.protocol !== "http:" ||
      frontend.protocol !== "http:" ||
      backend.hostname !== "127.0.0.1" ||
      !["localhost", "127.0.0.1"].includes(frontend.hostname) ||
      new URL(requestUrl).origin !== origin
    )
      return null
    return { url, key, ownerId: ownerId.toLowerCase(), origin }
  } catch {
    return null
  }
}

type Config = NonNullable<ReturnType<typeof localInboxConfig>>

export function inquiryReader(config: Config, token?: string) {
  return createClient(config.url, config.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      fetch: (input, init) =>
        fetch(input, { ...init, cache: "no-store", redirect: "error" }),
    },
  })
}

export async function verifiedReader(
  config: Config,
  token: string | undefined
) {
  if (!token || token.length > 3500 || !/^[\w.-]+$/.test(token)) return null
  const reader = inquiryReader(config, token)
  const { data, error } = await reader.auth.getUser(token)
  return !error && data.user?.id === config.ownerId && !data.user.is_anonymous
    ? reader
    : null
}
