import { createServer } from "node:http"
import { randomUUID } from "node:crypto"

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

// Local Auth/REST contract fixture. SQL role and revocation checks run separately.
const owner = { id: "11111111-1111-4111-8111-111111111111", email: "owner@example.test", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-12-01T00:00:00Z" }
const other = { ...owner, id: "22222222-2222-4222-8222-222222222222", email: "other@example.test" }
const sessions = new Map()
const inquiries = Array.from({ length: 23 }, (_, index) => ({
  id: `11111111-1111-4111-8111-${String(index).padStart(12, "0")}`,
  name: index === 0 ? "Synthetic <script>client</script>" : `Synthetic client ${index}`,
  company: "Fixture company", service: index === 0 ? "modernization" : "other",
  delivery_status: index === 0 ? "failed" : "pending", created_at: "2026-12-19T12:00:00Z",
}))
const reply = (response, status, data) => response.writeHead(status).end(JSON.stringify(data))

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://127.0.0.1")
  response.setHeader("Content-Type", "application/json")
  const token = request.headers.authorization?.replace(/^Bearer /, "")
  const user = sessions.get(token)
  if (pathname === "/auth/v1/user") {
    return user ? reply(response, 200, user) : reply(response, 401, { message: "Expired session" })
  }
  if (pathname === "/auth/v1/logout") {
    sessions.delete(token)
    return response.writeHead(204).end()
  }
  if (pathname === "/auth/v1/token" || pathname.startsWith("/rest/v1/rpc/")) {
    let body = ""
    for await (const chunk of request) body += chunk
    const args = JSON.parse(body || "{}")
    if (pathname === "/auth/v1/token") {
      const account = [owner, other].find(account => account.email === args.email)
      if (!account || args.password !== "synthetic-password") return reply(response, 400, { message: "Invalid credentials" })
      const access = randomUUID()
      sessions.set(access, account)
      return reply(response, 200, { access_token: access, refresh_token: randomUUID(), token_type: "bearer", expires_in: 3600, user: account })
    }
    if (user?.id !== owner.id) return reply(response, 403, { code: "42501", message: "Denied" })
    if (pathname.endsWith("/list_owner_inquiries")) {
      if (args.p_search === "fixture-error") return reply(response, 500, { message: "Private fixture error" })
      const rows = inquiries.filter(row =>
        (!args.p_service || row.service === args.p_service) &&
        (!args.p_status || row.delivery_status === args.p_status) &&
        (!args.p_search || (row.name + " " + row.company).toLowerCase().includes(args.p_search.toLowerCase()))
      ).slice(args.p_page * 20, args.p_page * 20 + 21)
      return reply(response, 200, { rows, counts: { pending: 22, failed: 1 } })
    }
    if (pathname.endsWith("/get_owner_inquiry")) {
      const row = inquiries.find(row => row.id === args.p_id)
      return reply(response, 200, row ? { ...row, email: "synthetic@example.test", description: "<img src=x onerror=alert(1)> " + "Long synthetic description ".repeat(100), timeline: "Two weeks", budget: null, consent_version: "inquiry-privacy-v1", consented_at: row.created_at, expires_at: "2027-06-17T12:00:00Z", delivery_attempts: 1, delivery_failure_code: "provider_timeout" } : null)
    }
    return reply(response, 404, { message: "Unknown fixture RPC" })
  }
  const table = pathname.startsWith("/rest/v1/")
    ? tables.get(pathname.slice("/rest/v1/".length))
    : undefined

  if (request.method !== "GET" || !table) {
    response
      .writeHead(404)
      .end(JSON.stringify({ message: "Unknown fixture request" }))
    return
  }

  const single = request.headers.accept === "application/vnd.pgrst.object+json"
  response.end(JSON.stringify(single ? table[0] : table))
}).listen(55482, "127.0.0.1")
