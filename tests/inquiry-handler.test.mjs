import assert from "node:assert/strict"
import test from "node:test"

import { createInquiryHandler } from "../lib/inquiries/handler.ts"

const key = "83e1cffc-7ae5-49c2-a4c1-9705c8a5cf21"
const payload = {
  name: "Avery Client",
  email: "avery@example.com",
  service: "modernization",
  description: "Improve our TypeScript product workflow.",
  consent: true,
  website: "",
  "cf-turnstile-response": "synthetic",
}

function dependencies(overrides = {}) {
  return {
    storeInquiry: async () => ({
      ok: true,
      inquiry: {
        inquiry_id: "5ed7b4e1-a44b-41a4-a672-c28c14353911",
        was_created: true,
        delivery_status: "pending",
        created_at: new Date().toISOString(),
      },
    }),
    claimInquiryDelivery: async () => ({ claimed: true, status: "sending" }),
    setInquiryDelivery: async () => true,
    sendInquiryNotification: async () => ({ status: "sent" }),
    email: "hello@example.com",
    hostname: "portfolio.example",
    turnstileSecret: "mock-secret",
    siteverifyFetch: async () =>
      Response.json({
        success: true,
        hostname: "portfolio.example",
        action: "inquiry",
      }),
    supabaseSecret: "test-secret",
    notificationConfig: {
      apiKey: "test-key",
      from: "inquiries@example.com",
      to: "owner@example.com",
    },
    deployment: "vercel",
    ...overrides,
  }
}

function makeRequest({
  body = payload,
  origin = "https://portfolio.example",
  ip = "192.0.2.7",
  extraHeaders = {},
} = {}) {
  return new Request("https://portfolio.example/api/inquiries", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      Host: "portfolio.example",
      "X-Forwarded-For": ip,
      "Idempotency-Key": key,
      ...extraHeaders,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  })
}

test("rejects cross-origin submissions before private storage", async () => {
  let stored = false
  const handler = createInquiryHandler(
    dependencies({ storeInquiry: async () => (stored = true) })
  )
  const result = await handler(
    makeRequest({ origin: "https://attacker.example" })
  )
  assert.equal(result.status, 403)
  assert.equal(stored, false)
})

test("rejects requests over the body limit before private storage", async () => {
  let stored = false
  const handler = createInquiryHandler(
    dependencies({ storeInquiry: async () => (stored = true) })
  )
  const result = await handler(
    makeRequest({
      body: JSON.stringify({ ...payload, description: "x".repeat(24_100) }),
    })
  )
  assert.equal(result.status, 413)
  assert.equal(stored, false)
})

test("accepts a honeypot submission without storing or notifying it", async () => {
  let stored = false
  let notified = false
  const handler = createInquiryHandler(
    dependencies({
      storeInquiry: async () => (stored = true),
      sendInquiryNotification: async () => {
        notified = true
        return { status: "sent" }
      },
    })
  )
  const result = await handler(
    makeRequest({ body: { ...payload, website: "bot content" } })
  )
  assert.equal(result.status, 201)
  assert.equal(stored, false)
  assert.equal(notified, false)
})

test("returns a safe rate-limit response without exposing SQL details", async () => {
  const handler = createInquiryHandler(
    dependencies({
      storeInquiry: async () => ({
        ok: false,
        code: "INQUIRY_RATE_LIMITED private@example.test",
      }),
    })
  )
  const result = await handler(makeRequest())
  assert.equal(result.status, 429)
  assert.doesNotMatch(await result.text(), /private@example\.test/)
})

test("does not return database errors or inquiry data to the caller", async () => {
  const privateFailure =
    "insert failed for Avery Client <avery@example.com>: secret database detail"
  const handler = createInquiryHandler(
    dependencies({
      storeInquiry: async () => ({ ok: false, code: privateFailure }),
    })
  )
  const result = await handler(makeRequest())
  assert.equal(result.status, 503)
  assert.doesNotMatch(
    await result.text(),
    /Avery Client|avery@example\.com|secret database detail/
  )
})

test("fails closed on spoofable IP lists and disabled server storage", async () => {
  let calls = 0
  const configured = createInquiryHandler(
    dependencies({ storeInquiry: async () => (calls += 1) })
  )
  const spoofed = await configured(
    makeRequest({ ip: "192.0.2.7, 198.51.100.9" })
  )
  assert.equal(spoofed.status, 503)
  assert.equal(calls, 0)

  const disabled = createInquiryHandler(
    dependencies({ supabaseSecret: undefined })
  )
  const unavailable = await disabled(makeRequest())
  assert.equal(unavailable.status, 503)
  assert.equal(calls, 0)
})

test("does not automatically retry a provider outcome that is unknown", async () => {
  let claims = 0
  let notifications = 0
  const handler = createInquiryHandler(
    dependencies({
      storeInquiry: async () => ({
        ok: true,
        inquiry: {
          inquiry_id: "5ed7b4e1-a44b-41a4-a672-c28c14353911",
          was_created: false,
          delivery_status: "unknown",
          created_at: new Date().toISOString(),
        },
      }),
      claimInquiryDelivery: async () => {
        claims += 1
        return { claimed: false, status: "unknown" }
      },
      sendInquiryNotification: async () => {
        notifications += 1
        return { status: "sent" }
      },
    })
  )
  const result = await handler(makeRequest())
  assert.equal(result.status, 201)
  assert.deepEqual(await result.json(), { ok: true, delivery: "needs_email" })
  assert.equal(claims, 0)
  assert.equal(notifications, 0)
})

test("coordinates concurrent retries with one notification claim", async () => {
  let currentStatus = "pending"
  let activeLease
  let notificationCalls = 0
  let releaseNotification
  const notificationGate = new Promise((resolve) => {
    releaseNotification = resolve
  })
  const deps = dependencies({
    storeInquiry: async () => ({
      ok: true,
      inquiry: {
        inquiry_id: "5ed7b4e1-a44b-41a4-a672-c28c14353911",
        was_created: currentStatus === "pending",
        delivery_status: currentStatus,
        created_at: new Date().toISOString(),
      },
    }),
    claimInquiryDelivery: async (_id, leaseToken) => {
      if (currentStatus !== "pending")
        return { claimed: false, status: currentStatus }
      currentStatus = "sending"
      activeLease = leaseToken
      return { claimed: true, status: "sending" }
    },
    sendInquiryNotification: async () => {
      notificationCalls += 1
      await notificationGate
      return { status: "sent" }
    },
    setInquiryDelivery: async (_id, token, result) => {
      if (currentStatus !== "sending" || token !== activeLease) return false
      currentStatus = result.status === "sent" ? "sent" : "failed"
      return true
    },
  })
  const handler = createInquiryHandler(deps)
  const first = handler(makeRequest())
  await new Promise((resolve) => setImmediate(resolve))
  const second = await handler(makeRequest())

  assert.equal(second.status, 201)
  assert.deepEqual(await second.json(), { ok: true, delivery: "pending" })
  assert.equal(notificationCalls, 1)
  releaseNotification()
  const completed = await first
  assert.deepEqual(await completed.json(), { ok: true, delivery: "sent" })
  assert.equal(currentStatus, "sent")
})

test("does not let a stale failure overwrite a confirmed notification", async () => {
  let status = "sending"
  let activeToken = "current-claim"
  const deps = dependencies({
    claimInquiryDelivery: async () => ({ claimed: false, status }),
    setInquiryDelivery: async (_id, token, result) => {
      if (status !== "sending" || token !== activeToken) return false
      status = result.status === "sent" ? "sent" : "failed"
      return true
    },
  })
  status = "sent"
  activeToken = ""
  const changed = await deps.setInquiryDelivery(
    "5ed7b4e1-a44b-41a4-a672-c28c14353911",
    "stale-claim",
    { status: "failed", failureCode: "provider_rejected" }
  )
  assert.equal(changed, false)
  assert.equal(status, "sent")
})

test("rejects missing, oversized, replayed, misbound and unverifiable challenges before storage", async () => {
  for (const [token, result, status] of [
    [undefined, null, 403],
    ["x".repeat(2049), null, 403],
    ["used", { success: false, "error-codes": ["timeout-or-duplicate"] }, 403],
    [
      "wrong",
      { success: true, hostname: "evil.example", action: "inquiry" },
      403,
    ],
    [
      "wrong",
      { success: true, hostname: "portfolio.example", action: "login" },
      403,
    ],
    ["timeout", null, 503],
    ["down", new Response(null, { status: 503 }), 503],
  ]) {
    let checks = 0
    const handler = createInquiryHandler(
      dependencies({
        siteverifyFetch: async () => {
          checks++
          if (!result) throw Error("secret")
          return result instanceof Response ? result : Response.json(result)
        },
        storeInquiry: async () => assert.fail("unexpected write"),
      })
    )
    const response = await handler(
      makeRequest({ body: { ...payload, "cf-turnstile-response": token } })
    )
    assert.equal(response.status, status)
    assert.equal(checks, token && token.length <= 2048 ? 1 : 0)
  }
})

test("missing secret and exhausted quota fail closed", async () => {
  for (const [overrides, status] of [
    [{ turnstileSecret: undefined }, 503],
    [
      {
        storeInquiry: async () => ({ ok: false, code: "INQUIRY_GLOBAL_LIMIT" }),
      },
      429,
    ],
  ]) {
    const handler = createInquiryHandler(
      dependencies({
        claimInquiryDelivery: async () => assert.fail(),
        ...overrides,
      })
    )
    assert.equal((await handler(makeRequest())).status, status)
  }
})

test("no send without a reserved attempt and approved configuration", async () => {
  for (const overrides of [
    { notificationConfig: {}, claimInquiryDelivery: async () => assert.fail() },
    { claimInquiryDelivery: async () => null },
    {
      claimInquiryDelivery: async () => ({ claimed: false, status: "failed" }),
    },
  ]) {
    const handler = createInquiryHandler(
      dependencies({
        sendInquiryNotification: async () => assert.fail(),
        ...overrides,
      })
    )
    assert.equal(
      (await (await handler(makeRequest())).json()).delivery,
      "needs_email"
    )
  }
})

test("form submissions require Siteverify and never persist tokens", async () => {
  const handler = createInquiryHandler(
    dependencies({
      siteverifyFetch: async (url, init) => {
        assert.equal(
          url,
          "https://challenges.cloudflare.com/turnstile/v0/siteverify"
        )
        assert.equal(init.body.get("response"), "synthetic")
        assert.equal(init.body.get("secret"), "mock-secret")
        assert.equal(init.redirect, "error")
        return Response.json({
          success: true,
          hostname: "portfolio.example",
          action: "inquiry",
        })
      },
      storeInquiry: async (_, data) => {
        assert.equal("cf-turnstile-response" in data, false)
        return dependencies().storeInquiry()
      },
    })
  )
  const data = new URLSearchParams({ ...payload, consent: "on" })
  const request = () =>
    makeRequest({
      body: data.toString(),
      extraHeaders: { "Content-Type": "application/x-www-form-urlencoded" },
    })
  assert.equal((await handler(request())).status, 201)
  data.delete("cf-turnstile-response")
  assert.equal((await handler(request())).status, 403)
})
