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
} as const

type EvidenceSource =
  | {
      kind: "Commercial"
      experience: keyof typeof experienceIds
      contribution?: number
    }
  | {
      kind: "Independent"
      project: keyof typeof projectTitles
      caseStudyHeading?: string
    }

export const engineeringDomains = [
  {
    title: "Product Engineering",
    description:
      "Shipped product workflows across interfaces, service integrations, and application behavior.",
    sources: [
      { kind: "Commercial", experience: "myze" },
      { kind: "Commercial", experience: "chosenmasters" },
    ],
  },
  {
    title: "Backend and Data Engineering",
    description:
      "Commercial API design and operational data work across backend services.",
    sources: [
      { kind: "Commercial", experience: "kiwibot", contribution: 0 },
      { kind: "Commercial", experience: "anansi", contribution: 0 },
    ],
  },
  {
    title: "Architecture and Developer Tooling",
    description:
      "Commercial modernization and component systems, alongside independent backend scaffolding and Node.js upgrade tools.",
    sources: [
      { kind: "Commercial", experience: "kiwibot", contribution: 1 },
      { kind: "Commercial", experience: "proptech", contribution: 0 },
      { kind: "Independent", project: "backendctl" },
      { kind: "Independent", project: "nodeup" },
    ],
  },
  {
    title: "Applied AI",
    description:
      "Optional model-assisted features with bounded context, user review, and predictable local behavior.",
    sources: [
      {
        kind: "Independent",
        project: "skillVector",
        caseStudyHeading: "Coaching and trade-offs",
      },
      {
        kind: "Independent",
        project: "spendrift",
        caseStudyHeading: "Engineering decision",
      },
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
