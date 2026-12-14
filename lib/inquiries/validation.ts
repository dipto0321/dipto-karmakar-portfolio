export const inquiryServices = [
  "modernization",
  "product_mvp",
  "backend_api_integrations",
  "b2b_partnership",
  "other",
] as const

export type InquiryService = (typeof inquiryServices)[number]

export type InquiryPayload = {
  name: string
  email: string
  service: InquiryService
  description: string
  company: string | null
  timeline: string | null
  budget: string | null
  consent: true
}

export type InquiryField = keyof InquiryPayload
export type InquiryErrors = Partial<Record<InquiryField, string>>

export type InquiryValidation =
  { ok: true; value: InquiryPayload } | { ok: false; errors: InquiryErrors }

const limits: Record<InquiryField, number> = {
  name: 100,
  email: 254,
  service: 40,
  description: 4000,
  company: 120,
  timeline: 120,
  budget: 120,
  consent: 0,
}

function readText(input: Record<string, unknown>, field: InquiryField) {
  const value = input[field]
  return typeof value === "string" ? value.trim() : ""
}

function characterLength(value: string) {
  return Array.from(value).length
}

export function validateInquiry(input: unknown): InquiryValidation {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, errors: { description: "Enter your inquiry details." } }
  }

  const fields = input as Record<string, unknown>
  const name = readText(fields, "name")
  const email = readText(fields, "email").toLowerCase()
  const service = readText(fields, "service")
  const description = readText(fields, "description")
  const company = readText(fields, "company")
  const timeline = readText(fields, "timeline")
  const budget = readText(fields, "budget")
  const errors: InquiryErrors = {}

  if (!name) errors.name = "Enter your name."
  else if (characterLength(name) > limits.name)
    errors.name = "Use 100 characters or fewer."

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ||
    email.length > limits.email
  )
    errors.email = "Enter a valid email address."

  if (!inquiryServices.includes(service as InquiryService))
    errors.service = "Choose a service."

  if (characterLength(description) < 10)
    errors.description = "Add at least 10 characters about the work."
  else if (characterLength(description) > limits.description)
    errors.description = "Use 4,000 characters or fewer."

  if (characterLength(company) > limits.company)
    errors.company = "Use 120 characters or fewer."
  if (characterLength(timeline) > limits.timeline)
    errors.timeline = "Use 120 characters or fewer."
  if (characterLength(budget) > limits.budget)
    errors.budget = "Use 120 characters or fewer."
  if (fields.consent !== true && fields.consent !== "on")
    errors.consent = "Consent is required to send your inquiry."

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  return {
    ok: true,
    value: {
      name,
      email,
      service: service as InquiryService,
      description,
      company: company || null,
      timeline: timeline || null,
      budget: budget || null,
      consent: true,
    },
  }
}
