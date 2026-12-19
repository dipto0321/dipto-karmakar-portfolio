// Contact identity and consent rules shared by future approved handoff paths.
// Project-specific brief fields must be validated separately.
export function validateContactApproval(input: unknown) {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false } as const

  const fields = input as Record<string, unknown>
  const readText = (value: unknown) =>
    typeof value === "string" ? value.trim() : ""
  const name = readText(fields.name)
  const email = readText(fields.email).toLowerCase()
  const company = readText(fields.company)
  if (
    !name ||
    Array.from(name).length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ||
    email.length > 254 ||
    (fields.company != null && typeof fields.company !== "string") ||
    Array.from(company).length > 120 ||
    fields.consent !== true
  )
    return { ok: false } as const

  return {
    ok: true,
    value: { name, email, company: company || null, consent: true },
  } as const
}
