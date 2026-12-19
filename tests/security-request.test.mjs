import assert from "node:assert/strict"
import test from "node:test"
import { randomUUID } from "node:crypto"
import {
  hasExpectedOrigin,
  isRequestId,
  readBoundedBody,
} from "../lib/security/request.ts"
import { validateContactApproval } from "../lib/security/contact.ts"

const origin = "https://portfolio.example"
const post = (body, headers = {}) =>
  new Request(`${origin}/protected`, {
    method: "POST",
    body,
    headers,
    duplex: "half",
  })

test("only accepts the explicitly configured request origin", () => {
  assert.equal(hasExpectedOrigin(post("{}", { origin }), origin), true)
  assert.equal(hasExpectedOrigin(post("{}"), origin), false)
  assert.equal(
    hasExpectedOrigin(
      post("{}", {
        origin: "https://evil.example",
        "x-forwarded-host": "evil.example",
      }),
      origin
    ),
    false
  )
  assert.equal(
    hasExpectedOrigin(
      new Request("http://portfolio.example/protected", {
        headers: { origin },
      }),
      origin
    ),
    false
  )
  assert.equal(hasExpectedOrigin(post("{}", { origin }), ""), false)
})

test("validates opaque request identifiers before storage", () => {
  assert.equal(isRequestId(randomUUID()), true)
  for (const value of [
    null,
    undefined,
    1,
    "",
    "bad",
    "00000000-0000-0000-0000-000000000000",
  ])
    assert.equal(isRequestId(value), false)
})

test("reads a bounded body and rejects declared or actual oversized requests", async () => {
  assert.deepEqual(await readBoundedBody(post("hello"), 5), {
    ok: true,
    body: "hello",
  })
  assert.deepEqual(
    await readBoundedBody(post("ok", { "content-length": "1000" }), 10),
    { ok: false, status: 413 }
  )
  let cancelled = false
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(11))
    },
    cancel() {
      cancelled = true
    },
  })
  assert.deepEqual(
    await readBoundedBody(post(body, { "content-length": "1" }), 10),
    { ok: false, status: 413 }
  )
  assert.equal(cancelled, true)
})

test("handles split Unicode and rejects malformed UTF-8 or missing bodies", async () => {
  const encoded = new TextEncoder().encode("é")
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(encoded.slice(0, 1))
      controller.enqueue(encoded.slice(1))
      controller.close()
    },
  })
  assert.deepEqual(await readBoundedBody(post(body), 2), {
    ok: true,
    body: "é",
  })
  assert.deepEqual(await readBoundedBody(post(new Uint8Array([0xff])), 5), {
    ok: false,
    status: 400,
  })
  assert.deepEqual(await readBoundedBody(new Request(origin), 5), {
    ok: false,
    status: 400,
  })
  assert.deepEqual(await readBoundedBody(post("x"), 0), {
    ok: false,
    status: 400,
  })
})

const contact = {
  name: "Avery Client",
  email: "AVERY@example.test",
  company: "",
  consent: true,
}

test("normalizes bounded contact details without retaining unrelated fields", () => {
  assert.deepEqual(
    validateContactApproval({ ...contact, unexpected: "discard" }),
    {
      ok: true,
      value: {
        name: "Avery Client",
        email: "avery@example.test",
        company: null,
        consent: true,
      },
    }
  )
  assert.equal(
    validateContactApproval({ ...contact, company: "Café" }).ok,
    true
  )
})

test("rejects missing explicit consent, malformed identity and overlong fields", () => {
  for (const invalid of [
    null,
    [],
    "text",
    { ...contact, consent: false },
    { ...contact, consent: "on" },
    { ...contact, consent: undefined },
    { ...contact, name: "N".repeat(101) },
    { ...contact, email: "bad" },
    { ...contact, company: "C".repeat(121) },
    { ...contact, company: {} },
  ])
    assert.equal(validateContactApproval(invalid).ok, false)
})
