export const experienceIds = {
  myze: "myze-senior-frontend-engineer",
  proptech: "proptechcore-senior-frontend-engineer",
  kiwibot: "kiwibot-senior-frontend-engineer",
  chosenmasters: "chosenmasters-full-stack-developer",
  anansi: "anansi-skills-back-end-developer",
  microverse: "microverse-technical-support-engineer",
} as const

export const projectTitles = {
  skillVector: "SkillVector",
  spendrift: "Spendrift",
  backendctl: "backendctl",
  nodeup: "nodeup",
  portfolio: "diptokarmakar.me",
} as const

type EvidenceSource =
  | {
      kind: "Commercial"
      experience: keyof typeof experienceIds
      contribution?: number
    }
  | { kind: "Independent"; project: keyof typeof projectTitles }

export const engineeringDomains = [
  {
    title: "Product and Full-Stack Delivery",
    description:
      "Shipped product workflows across interfaces, service integrations, and application behavior.",
    sources: [
      { kind: "Commercial", experience: "myze" },
      { kind: "Commercial", experience: "chosenmasters" },
      { kind: "Independent", project: "spendrift" },
    ],
  },
  {
    title: "Backend and Data Engineering",
    description:
      "Commercial API and data work, supported by an independently built full-stack product.",
    sources: [
      { kind: "Commercial", experience: "kiwibot", contribution: 0 },
      { kind: "Commercial", experience: "anansi", contribution: 0 },
      { kind: "Independent", project: "spendrift" },
    ],
  },
  {
    title: "Software Architecture and Modernization",
    description:
      "Legacy refactoring, shared component systems, and readable application boundaries.",
    sources: [
      { kind: "Commercial", experience: "kiwibot", contribution: 1 },
      { kind: "Commercial", experience: "proptech" },
    ],
  },
  {
    title: "Real-Time Systems and Integrations",
    description:
      "Live operational data, payment workflows, and device integrations.",
    sources: [
      { kind: "Commercial", experience: "myze", contribution: 1 },
      { kind: "Commercial", experience: "proptech", contribution: 2 },
      { kind: "Commercial", experience: "kiwibot", contribution: 1 },
    ],
  },
] satisfies { title: string; description: string; sources: EvidenceSource[] }[]

export const recruiterSelection = {
  experience: [
    experienceIds.myze,
    experienceIds.proptech,
    experienceIds.kiwibot,
    experienceIds.chosenmasters,
    experienceIds.anansi,
  ],
  projects: [
    projectTitles.skillVector,
    projectTitles.spendrift,
    projectTitles.backendctl,
  ],
} as const
