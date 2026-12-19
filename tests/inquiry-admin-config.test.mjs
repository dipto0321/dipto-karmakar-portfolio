import { test } from "node:test"
import assert from "node:assert/strict"
import { localInboxConfig } from "../lib/supabase/inquiry-reader.ts"

test("local admin configuration fails closed unless every setting is isolated", () => {
  const values = {
    INQUIRY_ADMIN_LOCAL_URL: "http://127.0.0.1:54321",
    INQUIRY_ADMIN_LOCAL_PUBLIC_KEY: "synthetic-public",
    INQUIRY_ADMIN_OWNER_ID: "11111111-1111-4111-8111-111111111111",
    INQUIRY_ADMIN_LOCAL_ORIGIN: "http://localhost:3000",
    VERCEL: undefined,
  }
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]))
  const apply = (settings) => {
    for (const [key, value] of Object.entries(settings)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
  const url = values.INQUIRY_ADMIN_LOCAL_ORIGIN + "/admin/inquiries"
  try {
    apply(values)
    assert.ok(localInboxConfig(url))
    for (const key of Object.keys(values).filter(key => key !== "VERCEL")) {
      apply({ [key]: undefined })
      assert.equal(localInboxConfig(url), null, key)
      apply(values)
    }
    for (const invalid of [
      { INQUIRY_ADMIN_LOCAL_URL: "https://example.supabase.co" },
      { INQUIRY_ADMIN_LOCAL_URL: "http://127.0.0.1:54321/path" },
      { INQUIRY_ADMIN_OWNER_ID: "invalid" },
      { INQUIRY_ADMIN_LOCAL_ORIGIN: "https://example.com" },
      { VERCEL: "1" },
    ]) {
      apply(invalid)
      assert.equal(localInboxConfig(url), null)
      apply(values)
    }
    assert.equal(localInboxConfig("https://example.com/admin/inquiries"), null)
  } finally {
    apply(previous)
  }
})
