import assert from "node:assert/strict"
import test from "node:test"

import { sendInquiryNotification } from "../lib/inquiries/notification.ts"

const inquiry = {
  inquiryId: "5ed7b4e1-a44b-41a4-a672-c28c14353911",
  idempotencyKey: "83e1cffc-7ae5-49c2-a4c1-9705c8a5cf21",
  payload: {
    name: "Avery Client",
    email: "avery@example.com",
    service: "modernization",
    description: "Improve our TypeScript product workflow.",
    company: null,
    timeline: null,
    budget: null,
    consent: true,
  },
}

test("does not call the provider when notification settings are absent", async () => {
  let calls = 0
  const result = await sendInquiryNotification(inquiry, {}, async () => {
    calls += 1
    return new Response(null, { status: 200 })
  })
  assert.deepEqual(result, { status: "not_configured" })
  assert.equal(calls, 0)
})

test("sends a plain-text, idempotent owner notification", async () => {
  let captured
  const result = await sendInquiryNotification(
    inquiry,
    {
      apiKey: "test-key",
      from: "Portfolio <inquiries@example.com>",
      to: "owner@example.com",
    },
    async (url, init) => {
      captured = { url, init, body: JSON.parse(String(init?.body)) }
      return new Response(JSON.stringify({ id: "email-test-id" }), {
        status: 200,
      })
    }
  )
  assert.deepEqual(result, { status: "sent" })
  assert.equal(captured.url, "https://api.resend.com/emails")
  assert.equal(
    captured.init.headers["Idempotency-Key"],
    `client-inquiry/${inquiry.idempotencyKey}`
  )
  assert.deepEqual(captured.body.to, ["owner@example.com"])
  assert.equal(captured.body.reply_to, "avery@example.com")
  assert.match(captured.body.text, /Improve our TypeScript product workflow/)
  assert.equal("html" in captured.body, false)
})

test("maps provider failures to safe status codes without returning provider details", async () => {
  const result = await sendInquiryNotification(
    inquiry,
    {
      apiKey: "test-key",
      from: "inquiries@example.com",
      to: "owner@example.com",
    },
    async () => new Response("sensitive provider response", { status: 429 })
  )
  assert.deepEqual(result, {
    status: "failed",
    failureCode: "provider_rate_limited",
  })
})

test("treats an upstream server error as an unknown delivery outcome", async () => {
  const result = await sendInquiryNotification(
    inquiry,
    {
      apiKey: "test-key",
      from: "inquiries@example.com",
      to: "owner@example.com",
    },
    async () => new Response("temporary provider response", { status: 503 })
  )
  assert.deepEqual(result, {
    status: "failed",
    failureCode: "provider_unavailable",
  })
})
