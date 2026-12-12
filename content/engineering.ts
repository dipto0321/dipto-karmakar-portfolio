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
  | { kind: "Learning"; topic: string; project: keyof typeof projectTitles }

export const engineeringDomains = [
  {
    title: "Product Engineering",
    description:
      "Product flows from the interface through integrations and the API.",
    sources: [
      { kind: "Commercial", experience: "myze" },
      { kind: "Commercial", experience: "chosenmasters" },
      { kind: "Independent", project: "spendrift" },
    ],
  },
  {
    title: "Backend and Data Engineering",
    description:
      "Operational queries, role-based APIs, and persistent application data.",
    sources: [
      { kind: "Commercial", experience: "kiwibot" },
      { kind: "Commercial", experience: "anansi" },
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
      { kind: "Independent", project: "portfolio" },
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
  {
    title: "Applied AI",
    description:
      "Model-assisted workflows with explicit review and predictable fallback behavior.",
    sources: [
      { kind: "Independent", project: "skillVector" },
      { kind: "Independent", project: "spendrift" },
      {
        kind: "Learning",
        topic: "LLM evaluation and agentic workflows",
        project: "skillVector",
      },
    ],
  },
  {
    title: "Developer Tooling and Automation",
    description:
      "Repeatable scaffolding, migration workflows, and release automation.",
    sources: [
      { kind: "Independent", project: "backendctl" },
      { kind: "Independent", project: "nodeup" },
    ],
  },
  {
    title: "Testing and Engineering Quality",
    description: "Code review, browser coverage, and regression checks.",
    sources: [
      { kind: "Commercial", experience: "microverse" },
      { kind: "Independent", project: "portfolio" },
      { kind: "Independent", project: "skillVector" },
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
