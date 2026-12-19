import { createServer } from "node:http"

// Synthetic CMS responses for isolated builds and browser tests.
const experiences = [
  ["myze-senior-frontend-engineer", "Myze"],
  ["proptechcore-senior-frontend-engineer", "ProptechCore"],
  ["kiwibot-senior-frontend-engineer", "Kiwibot"],
  ["chosenmasters-full-stack-developer", "Chosenmasters"],
  ["anansi-skills-back-end-developer", "Anansi Skills"],
  ["unipolar-software-developer", "Unipolar"],
].map(([id, company], sort_order) => ({
  id,
  company,
  role: "Fixture engineering role",
  period: "Fixture period",
  location: null,
  is_current: false,
  contract_type: null,
  work_mode: null,
  impact: ["Synthetic contribution A", "Synthetic contribution B"],
  technologies: ["C#/WPF"],
  sort_order,
}))

const projects = ["SkillVector", "Spendrift", "backendctl", "nodeup"].map(
  (title, sort_order) => ({
    id: `fixture-${sort_order}`,
    title,
    description: "Synthetic project description",
    tech_stack: ["TypeScript"],
    architecture_highlights: ["Synthetic architecture detail"],
    links: [{ label: "Source", url: "https://example.test/project" }],
    featured: sort_order === 0,
    sort_order,
    case_study: [
      { heading: "Engineering decision", body: "Synthetic case study" },
      { heading: "Coaching and trade-offs", body: "Synthetic case study" },
    ],
  })
)

const tables = new Map([
  [
    "hero_content",
    [
      {
        id: 1,
        title: "Senior Software Engineer",
        headline: "Fixture headline",
        tagline: "Fixture tagline",
        availability: "Fixture availability",
      },
    ],
  ],
  [
    "about_content",
    [
      {
        id: 1,
        heading: "Fixture about",
        body: "Synthetic about content",
        capabilities: [],
      },
    ],
  ],
  [
    "impact_stats",
    [
      {
        id: 1,
        value: "1",
        label: "Fixture statistic",
        detail: null,
        sort_order: 0,
      },
    ],
  ],
  ["experiences", experiences],
  ["projects", projects],
])

createServer((request, response) => {
  const { pathname } = new URL(request.url, "http://127.0.0.1")
  const table = pathname.startsWith("/rest/v1/")
    ? tables.get(pathname.slice("/rest/v1/".length))
    : undefined

  response.setHeader("Content-Type", "application/json")
  if (request.method !== "GET" || !table) {
    response
      .writeHead(404)
      .end(JSON.stringify({ message: "Unknown fixture request" }))
    return
  }

  const single = request.headers.accept === "application/vnd.pgrst.object+json"
  response.end(JSON.stringify(single ? table[0] : table))
}).listen(55482, "127.0.0.1")
