export async function verifyTurnstile(
  token: unknown,
  secret: string | undefined,
  hostname: string,
  send: typeof fetch = fetch
) {
  if (!secret?.trim() || !hostname) return 503
  if (typeof token !== "string" || !token.trim() || token.length > 2048)
    return 403
  try {
    const response = await send(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: new URLSearchParams({ secret, response: token }),
        signal: AbortSignal.timeout(4000),
        redirect: "error",
      }
    )
    if (!response.ok) return 503
    const result = await response.json()
    return result?.success === true &&
      result.hostname === hostname &&
      result.action === "inquiry"
      ? 200
      : 403
  } catch {
    return 503
  }
}
