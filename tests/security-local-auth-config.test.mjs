import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

// Minimal section reader for the scalar TOML keys asserted below.
function sections(source) {
  const result = new Map()
  let current = null
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim()
    if (!line) continue
    const header = /^\[([^\]]+)\]$/.exec(line)
    if (header) {
      current = new Map()
      result.set(header[1], current)
      continue
    }
    const entry = /^([\w.-]+)\s*=\s*(.*)$/.exec(line)
    if (entry && current) current.set(entry[1], entry[2].trim())
  }
  return result
}

const config = sections(
  readFileSync(new URL("../supabase/config.toml", import.meta.url), "utf8")
)

test("local Auth keeps manually provisioned email sign-in enabled and public signup disabled", () => {
  const auth = config.get("auth")
  const email = config.get("auth.email")
  assert.equal(auth?.get("enable_signup"), "false")
  assert.equal(auth?.get("enable_anonymous_sign_ins"), "false")
  assert.equal(email?.get("enabled"), "true")
  assert.equal(email?.has("enable_signup"), false)
  assert.equal(config.get("auth.sms")?.get("enabled"), "false")
})

test("local email testing uses the current local_smtp section", () => {
  assert.equal(config.get("local_smtp")?.get("enabled"), "true")
  assert.equal(config.has("inbucket"), false)
})
