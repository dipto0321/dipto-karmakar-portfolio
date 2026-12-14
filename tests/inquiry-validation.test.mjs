import assert from "node:assert/strict"
import test from "node:test"

import { validateInquiry } from "../lib/inquiries/validation.ts"

const validInquiry = {
  name: "Avery Client",
  email: "AVERY@example.com",
  service: "modernization",
  description: "We need help improving a TypeScript product.",
  company: "",
  timeline: "",
  budget: "",
  consent: true,
}

test("normalizes a valid inquiry and retains optional fields only when supplied", () => {
  const result = validateInquiry(validInquiry)
  assert.equal(result.ok, true)
  if (result.ok) {
    assert.equal(result.value.email, "avery@example.com")
    assert.equal(result.value.company, null)
    assert.equal(result.value.consent, true)
  }
})

test("rejects missing consent, malformed email, unsupported service, and short details", () => {
  const result = validateInquiry({
    ...validInquiry,
    email: "not-an-email",
    service: "unlisted-service",
    description: "short",
    consent: false,
  })
  assert.equal(result.ok, false)
  if (!result.ok) {
    assert.ok(result.errors.email)
    assert.ok(result.errors.service)
    assert.ok(result.errors.description)
    assert.ok(result.errors.consent)
  }
})

test("enforces server-side field length limits and accepts Unicode text", () => {
  const tooLong = validateInquiry({
    ...validInquiry,
    name: "N".repeat(101),
    description: "D".repeat(4001),
  })
  assert.equal(tooLong.ok, false)
  if (!tooLong.ok) {
    assert.ok(tooLong.errors.name)
    assert.ok(tooLong.errors.description)
  }

  const unicode = validateInquiry({
    ...validInquiry,
    description: "Help with café inventory and product details.",
  })
  assert.equal(unicode.ok, true)
})

test("rejects non-object payloads", () => {
  assert.equal(validateInquiry(null).ok, false)
  assert.equal(validateInquiry("name=value").ok, false)
  assert.equal(validateInquiry([]).ok, false)
})
