import { inquiryServices } from "@/lib/inquiries/validation"

export const statuses = [
  "pending",
  "sending",
  "sent",
  "failed",
  "unknown",
  "not_configured",
  "recovered",
] as const
const services = [
  "Modernization",
  "Product / MVP",
  "Backend / APIs",
  "B2B partnership",
  "Other",
]
const path = "/admin/inquiries"

const escape = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!
  )
const label = (value: string) => escape(value.replaceAll("_", " "))
const date = (value: string) =>
  escape(
    new Date(value).toLocaleString("en-GB", {
      timeZone: "UTC",
      dateStyle: "medium",
      timeStyle: "short",
    })
  )
const service = (value: string) =>
  escape(services[inquiryServices.indexOf(value as never)] ?? value)

export type Filters = {
  search: string
  service: string
  status: string
  days: number
  page: number
}
export const defaults: Filters = {
  search: "",
  service: "",
  status: "",
  days: 0,
  page: 0,
}

export type Row = {
  id: string
  name: string
  company: string | null
  service: string
  delivery_status: string
  created_at: string
}
export type Detail = Row & {
  email: string
  description: string
  timeline: string | null
  budget: string | null
  consent_version: string
  consented_at: string
  expires_at: string
  delivery_attempts: number
  delivery_failure_code: string | null
}

export function document(content: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Inquiry inbox</title>
<style>
:root { color-scheme:dark; --background:oklch(.16 .008 256); --foreground:oklch(.96 .004 256); --card:oklch(.19 .009 256); --primary:oklch(.84 .13 200); --muted:oklch(.66 .012 256); --border:oklch(1 0 0 / 12%)}

* { box-sizing:border-box}
body { margin:0; background:var(--background); color:var(--foreground); font:16px/1.6 system-ui,sans-serif}
main { max-width:1100px; margin:auto; padding:clamp(16px,4vw,48px); overflow-wrap:anywhere }
h1,h2,p { margin:0 0 16px}
h1 { font-size:clamp(26px,4vw,36px)}
h2 { font-size:20px}
a { color:var(--primary)}
button,input,select { font:inherit; padding:9px 12px; border:1px solid var(--border); border-radius:8px; background:var(--card); color:inherit; min-height:44px; max-width:100%}
button { cursor:pointer}
button[type=submit] { border-color:var(--primary)}
:focus-visible { outline:2px solid var(--primary); outline-offset:3px}
label { display:grid; gap:4px; font-size:14px}
header,.pagination { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; margin-bottom:24px}
header h1 { margin:0}
.panel { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:20px; margin-bottom:24px}
.filters { display:grid; grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr)) auto; align-items:end; gap:12px}
.counts { display:grid; grid-template-columns:repeat(auto-fit,minmax(110px,1fr)); gap:12px; margin-bottom:24px}
.count { padding:12px; border:1px solid var(--border); border-radius:8px; text-transform:capitalize}
.count strong { display:block; font-size:24px}
.list { list-style:none; padding:0; margin:0}
.row { display:grid; grid-template-columns:minmax(0,2fr) minmax(0,1.3fr) minmax(0,1fr) minmax(0,1.4fr); gap:12px; padding:14px 0; border-bottom:1px solid var(--border); align-items:center; overflow-wrap:anywhere}
.row small,small,.muted { color:var(--muted)}
.row small { display:block}
.status { text-transform:capitalize}
.description { white-space:pre-wrap; overflow-wrap:anywhere}
dl { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:18px}
dt { font-size:14px; color:var(--muted)}
dd { margin:0; overflow-wrap:anywhere}
.sign-in { max-width:440px; margin:48px auto}
.sign-in form { display:grid; gap:16px}
.pagination { margin-top:20px}
.pagination form { margin:0}
@media(max-width:700px) { .filters,.row { grid-template-columns:repeat(2,minmax(0,1fr))}
.row>div:first-child { grid-column:1/-1}
.filters label:first-child { grid-column:1/-1}
}
@media(max-width:380px) { .filters,.row { grid-template-columns:1fr}
}

</style></head><body><main>${content}</main></body></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store, max-age=0",
        "X-Robots-Tag": "noindex, nofollow",
        "Referrer-Policy": "same-origin",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      },
    }
  )
}

export function signIn(message = "", status = 401) {
  return document(
    `<section class="sign-in panel"><h1>Inquiry inbox</h1><p class="muted">Local owner access</p>${message ? `<p role="alert">${escape(message)}</p>` : ""}
<form method="post" action="${path}"><input type="hidden" name="action" value="login"><label>Email<input name="email" type="email" autocomplete="username" required maxlength="254"></label><label>Password<input name="password" type="password" autocomplete="current-password" required maxlength="256"></label><button type="submit">Sign in</button></form></section>`,
    status
  )
}

const header = `<header><h1>Inquiry inbox</h1><form method="post" action="${path}"><button name="action" value="logout" type="submit">Sign out</button></form></header>`
const options = (
  values: readonly string[],
  current: string,
  display: (value: string) => string
) =>
  values
    .map(
      (value) =>
        `<option value="${escape(value)}"${value === current ? " selected" : ""}>${display(value)}</option>`
    )
    .join("")
const hidden = (filters: Filters, page: number) =>
  Object.entries({ ...filters, page })
    .map(
      ([key, value]) =>
        `<input type="hidden" name="${key}" value="${escape(value)}">`
    )
    .join("")

export function inbox(
  rows: Row[],
  counts: Record<string, number>,
  filters: Filters
) {
  const paging = (page: number, text: string) =>
    `<form method="post" action="${path}"><input type="hidden" name="action" value="filter">${hidden(filters, page)}<button type="submit">${text}</button></form>`
  return document(`${header}<h2>Notification delivery</h2><div class="counts">${statuses.map((status) => `<div class="count"><small>${label(status)}</small><strong>${escape(counts[status] ?? 0)}</strong></div>`).join("")}</div>
<section class="panel"><form class="filters" method="post" action="${path}"><input type="hidden" name="action" value="filter">
<label>Search name or company<input name="search" maxlength="120" value="${escape(filters.search)}"></label>
<label>Service<select name="service">${options(["", ...inquiryServices], filters.service, (v) => (v ? service(v) : "All services"))}</select></label>
<label>Delivery<select name="status">${options(["", ...statuses], filters.status, (v) => (v ? label(v) : "All states"))}</select></label>
<label>Received<select name="days">${options(["0", "7", "30", "90"], String(filters.days), (v) => (v === "0" ? "Any time" : `Last ${v} days`))}</select></label>
<button type="submit">Filter</button></form></section>
<section class="panel"><h2>Recent inquiries</h2>${
    rows.length
      ? `<ul class="list">${rows
          .slice(0, 20)
          .map(
            (row) =>
              `<li class="row"><div><a href="${path}?id=${encodeURIComponent(row.id)}">${escape(row.name)}</a><small>${escape(row.company ?? "Individual")}</small></div><div>${service(row.service)}</div><div class="status">${label(row.delivery_status)}</div><small>${date(row.created_at)} UTC</small></li>`
          )
          .join("")}</ul>`
      : "<p>No inquiries match these filters.</p>"
  }
<nav class="pagination" aria-label="Pagination">${filters.page > 0 ? paging(filters.page - 1, "Previous") : ""}<span>Page ${filters.page + 1}</span>${rows.length > 20 && filters.page < 899 ? paging(filters.page + 1, "Next") : ""}</nav></section>`)
}

export function detail(row: Detail) {
  const email = /^[^\s@?&#%]+@[^\s@?&#%]+\.[^\s@?&#%]+$/.test(row.email)
    ? `<a href="mailto:${escape(encodeURIComponent(row.email).replace("%40", "@"))}">Reply by email</a>`
    : ""
  return document(
    `${header}<p><a href="${path}">Back to inquiries</a></p><section class="panel"><h2>${escape(row.name)}</h2><p>${escape(row.email)} · ${escape(row.company ?? "Individual")}</p><p>${email}</p><dl>${[
      ["Service", service(row.service)],
      ["Received (UTC)", date(row.created_at)],
      ["Delivery state", label(row.delivery_status)],
      ["Delivery attempts", escape(row.delivery_attempts)],
      ["Failure", escape(row.delivery_failure_code ?? "None")],
      ["Timeline", escape(row.timeline ?? "Unspecified")],
      ["Budget", escape(row.budget ?? "Unspecified")],
      ["Consent version", escape(row.consent_version)],
      ["Consented (UTC)", date(row.consented_at)],
      ["Expires (UTC)", date(row.expires_at)],
    ]
      .map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`)
      .join(
        ""
      )}</dl><h2>Inquiry</h2><p class="description">${escape(row.description)}</p></section>`
  )
}
