import Link from "next/link"

import { experienceIds, projectTitles } from "@/content/engineering"
import { engineeringServices } from "@/content/services"
import { getExperiences } from "@/lib/supabase/queries/experiences"
import { getProjects } from "@/lib/supabase/queries/projects"

export async function ServicesSection() {
  const [{ data: roles }, { data: projects }] = await Promise.all([
    getExperiences(),
    getProjects(),
  ])
  const services = engineeringServices.map(({ evidence, ...service }) => {
    if (evidence.kind === "Commercial") {
      const role = roles?.find(
        ({ id }) => id === experienceIds[evidence.experience]
      )
      return {
        ...service,
        kind: evidence.kind,
        proof: role && {
          label: role.company,
          detail: role.impact[evidence.contribution],
          href: `/#role-${role.id}`,
        },
      }
    }
    const project = projects?.find(
      ({ title }) => title === projectTitles[evidence.project]
    )
    return {
      ...service,
      kind: evidence.kind,
      proof: project && {
        label: project.title,
        detail: project.description,
        href: `/#project-${project.id}`,
      },
    }
  })

  return (
    <section
      aria-labelledby="services-title"
      className="mx-auto max-w-6xl px-6 py-12 md:py-16 lg:px-8"
    >
      <h2
        id="services-title"
        className="font-heading text-3xl font-semibold tracking-tight md:text-4xl"
      >
        Engineering services
      </h2>
      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {services.map(({ title, description, kind, proof }) => (
          <li
            key={title}
            className="rounded-lg border border-border bg-card p-6"
          >
            <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              {description}
            </p>
            {proof && (
              <div className="mt-5 border-t border-border pt-4">
                <p className="font-mono text-xs text-muted-foreground">
                  {kind === "Commercial"
                    ? "Commercial experience"
                    : "Independent project"}
                </p>
                <Link
                  href={proof.href}
                  className="mt-1 inline-flex min-h-8 items-center text-sm font-medium text-accent-cyan underline underline-offset-4"
                >
                  {proof.label}
                </Link>
                {proof.detail && (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {proof.detail}
                  </p>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <Link
        href="/#engineering-map"
        className="mt-5 inline-flex min-h-11 items-center text-sm font-medium text-accent-cyan underline underline-offset-4"
      >
        Explore the Engineering Map
      </Link>
    </section>
  )
}
