"use client"

import { useState } from "react"

const filters = ["All", "Commercial", "Independent", "Learning"] as const
type Filter = (typeof filters)[number]

export interface Evidence {
  kind: Exclude<Filter, "All">
  title: string
  detail?: string
  href?: string
  relatedProject?: string
}

interface Domain {
  title: string
  description: string
  evidence: Evidence[]
}

export function EngineeringExplorer({ domains }: { domains: Domain[] }) {
  const [filter, setFilter] = useState<Filter>("All")
  const visible =
    filter === "All"
      ? domains
      : domains
          .map((domain) => ({
            ...domain,
            evidence: domain.evidence.filter(({ kind }) => kind === filter),
          }))
          .filter(({ evidence }) => evidence.length > 0)

  return (
    <>
      <fieldset className="engineering-evidence-filters mt-7 flex flex-wrap gap-2">
        <legend className="sr-only">Filter engineering evidence</legend>
        {filters.map((value) => (
          <label key={value} className="relative cursor-pointer">
            <input
              className="peer sr-only"
              type="radio"
              name="engineering-evidence"
              checked={filter === value}
              onChange={() => setFilter(value)}
            />
            <span className="flex min-h-11 items-center rounded-md border border-border px-3 text-sm text-muted-foreground peer-checked:border-accent-cyan/45 peer-checked:bg-secondary peer-checked:text-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
              {value}
            </span>
          </label>
        ))}
      </fieldset>
      <p role="status" className="sr-only">
        {visible.length} engineering domains
      </p>
      {visible.length === 0 && (
        <p className="mt-5 text-muted-foreground">
          No evidence is available for this filter.
        </p>
      )}
      <ul className="mt-5 grid items-start gap-3 md:grid-cols-2">
        {visible.map(({ title, description, evidence }) => (
          <li key={title}>
            <details className="rounded-lg border border-border bg-card open:border-accent-cyan/35">
              <summary className="min-h-14 cursor-pointer px-4 py-4 font-medium hover:text-accent-cyan">
                {title}
              </summary>
              <div className="border-t border-border px-4 py-4">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
                {evidence.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">
                    Evidence is currently unavailable.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-border">
                    {evidence.map(
                      ({ kind, title, detail, href, relatedProject }) => (
                        <li key={title} className="py-2.5 text-sm">
                          <span className="mr-2 font-mono text-xs text-muted-foreground">
                            {kind}
                          </span>
                          {href && !relatedProject ? (
                            <a
                              href={href}
                              className="text-accent-cyan underline underline-offset-4"
                            >
                              {title}
                            </a>
                          ) : (
                            <span>
                              {title}
                              {relatedProject && (
                                <>
                                  {" "}
                                  ·{" "}
                                  <a
                                    href={href}
                                    className="text-accent-cyan underline underline-offset-4"
                                  >
                                    {relatedProject}
                                  </a>
                                </>
                              )}
                            </span>
                          )}
                          {detail && (
                            <p className="mt-1 leading-relaxed text-muted-foreground">
                              {detail}
                            </p>
                          )}
                        </li>
                      )
                    )}
                  </ul>
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </>
  )
}
