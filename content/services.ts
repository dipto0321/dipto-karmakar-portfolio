import { experienceIds, projectTitles } from "@/content/engineering"

type ServiceEvidence =
  | {
      kind: "Commercial"
      experience: keyof typeof experienceIds
      contribution: number
    }
  | { kind: "Independent"; project: keyof typeof projectTitles }

export const engineeringServices: {
  title: string
  description: string
  evidence: ServiceEvidence
}[] = [
  {
    title: "Software modernization",
    description:
      "I help untangle legacy applications, clarify architecture, and replace brittle components in stages so your team can keep shipping.",
    evidence: { kind: "Commercial", experience: "kiwibot", contribution: 1 },
  },
  {
    title: "Product and MVP engineering",
    description:
      "I turn a defined product need into a usable first release, building the core workflow from interface to database and leaving room for the next iteration.",
    evidence: { kind: "Independent", project: "spendrift" },
  },
  {
    title: "Backend APIs and integrations",
    description:
      "I build backend services and connect them to existing products, from API contracts and data models to third-party and real-time integrations.",
    evidence: { kind: "Commercial", experience: "kiwibot", contribution: 0 },
  },
  {
    title: "Embedded B2B engineering partnerships",
    description:
      "I work inside your product team as an independent engineer, taking ownership of a defined area and contributing to delivery, estimates, and technical decisions.",
    evidence: {
      kind: "Commercial",
      experience: "proptech",
      contribution: 1,
    },
  },
]
