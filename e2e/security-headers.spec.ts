import { test, expect } from "@playwright/test"

test.describe("security headers", () => {
  test("home page sends hardening headers and no powered-by fingerprint", async ({
    request,
  }) => {
    const response = await request.get("/")
    expect(response.ok()).toBeTruthy()

    const headers = response.headers()
    expect(headers["x-content-type-options"]).toBe("nosniff")
    expect(headers["x-frame-options"]).toBe("DENY")
    expect(headers["strict-transport-security"]).toBe("max-age=31536000")
    expect(headers["referrer-policy"]).toContain("strict-origin")
    expect(headers["permissions-policy"]).toContain("microphone=()")
    expect(headers["x-powered-by"]).toBeUndefined()

    const csp = headers["content-security-policy"] ?? ""
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("base-uri 'self'")
    expect(csp).toContain("form-action 'self'")
    expect(csp).not.toContain("challenges.cloudflare.com")
  })
})
