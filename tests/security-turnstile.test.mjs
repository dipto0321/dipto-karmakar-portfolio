import assert from "node:assert/strict"
import test from "node:test"
import { verifyTurnstile } from "../lib/security/turnstile.ts"

const host = "portfolio.example"
const action = "approved-action"
const secret = "fixture-only"

test("verifies a challenge against the expected hostname and action", async () => {
  const result = await verifyTurnstile(
    "token",
    secret,
    host,
    action,
    async (url, init) => {
      assert.equal(
        url,
        "https://challenges.cloudflare.com/turnstile/v0/siteverify"
      )
      assert.equal(init.method, "POST")
      assert.equal(init.body.get("secret"), secret)
      assert.equal(init.body.get("response"), "token")
      assert.equal(init.redirect, "error")
      return Response.json({ success: true, hostname: host, action })
    }
  )
  assert.equal(result, 200)
})

test("fails closed before verification for absent configuration and malformed tokens", async () => {
  const noRequest = async () => assert.fail("unexpected outbound request")
  for (const args of [
    [undefined, host, action],
    [secret, "", action],
    [secret, host, ""],
  ])
    assert.equal(await verifyTurnstile("token", ...args, noRequest), 503)
  for (const token of [undefined, "", " ", "x".repeat(2049), 1])
    assert.equal(
      await verifyTurnstile(token, secret, host, action, noRequest),
      403
    )
})

test("denies provider-rejected or misbound challenges", async () => {
  for (const result of [
    { success: false, "error-codes": ["timeout-or-duplicate"] },
    { success: true, hostname: "evil.example", action },
    { success: true, hostname: host, action: "wrong" },
    { success: "true", hostname: host, action },
  ])
    assert.equal(
      await verifyTurnstile("token", secret, host, action, async () =>
        Response.json(result)
      ),
      403
    )
})

test("unavailable verification fails closed without exposing provider details", async () => {
  for (const send of [
    async () => {
      throw Error("private fixture error")
    },
    async () => new Response(null, { status: 503 }),
    async () => new Response("not json"),
  ])
    assert.equal(
      await verifyTurnstile("token", secret, host, action, send),
      503
    )
})
