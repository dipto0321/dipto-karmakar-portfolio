# Security policy

## Reporting a vulnerability

Please report suspected vulnerabilities privately to the contact address shown on the homepage instead of opening a public issue. Include reproduction steps and impact; do not attach secrets or other people's personal data.

Reports are reviewed by the site owner on a best-effort basis. There is no public bug-bounty programme.

## Scope notes

- Public CMS reads are anonymous and read-only (row level security); no public lead data is exposed.
- Inquiry submissions are validated server-side, rate-limited, and stored privately with no public read path.
- Server-only credentials are never shipped to the browser.
