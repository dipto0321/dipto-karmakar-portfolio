// Reusable request guards. Callers must supply the configured trusted origin
// and explicit byte limit before parsing or making downstream requests.
export function hasExpectedOrigin(request: Request, origin: string) {
  if (!/^https?:\/\//.test(origin)) return false
  return (
    request.headers.get("origin") === origin &&
    new URL(request.url).origin === origin
  )
}

export function isRequestId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value
    )
  )
}

export async function readBoundedBody(
  request: Request,
  maxBytes: number
): Promise<{ ok: true; body: string } | { ok: false; status: 400 | 413 }> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0)
    return { ok: false, status: 400 }
  const declaredLength = Number(request.headers.get("content-length") ?? 0)
  if (!Number.isSafeInteger(declaredLength) || declaredLength < 0)
    return { ok: false, status: 400 }
  if (declaredLength > maxBytes) return { ok: false, status: 413 }

  if (!request.body || request.bodyUsed || request.body.locked)
    return { ok: false, status: 400 }
  const reader = request.body.getReader()

  let size = 0
  let body = ""
  const decoder = new TextDecoder("utf-8", { fatal: true })
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBytes) {
        await reader.cancel()
        return { ok: false, status: 413 }
      }
      body += decoder.decode(value, { stream: true })
    }
    return { ok: true, body: body + decoder.decode() }
  } catch {
    return { ok: false, status: 400 }
  } finally {
    reader.releaseLock()
  }
}
