import { ArrowUpRight } from "lucide-react"

import { SectionError } from "@/components/shared/section-error"
import { cn } from "@/lib/utils"
import { getProjects } from "@/lib/supabase/queries/projects"
import type { Project } from "@/types/project"

function ProjectCard({ project }: Readonly<{ project: Project }>) {
  return (
    <article
      id={`project-${project.id}`}
      className={cn(
        "flex h-full scroll-mt-24 flex-col rounded-lg border border-border bg-card p-5 sm:p-7",
        project.featured && "border-t-2 border-t-accent-cyan/55 md:p-9"
      )}
    >
      {project.status && (
        <p className="mb-3 font-mono text-xs text-accent-cyan">
          {project.status}
        </p>
      )}
      <h3
        className={cn(
          "font-heading text-2xl font-semibold tracking-tight",
          project.featured && "md:text-4xl"
        )}
      >
        {project.title}
      </h3>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
        {project.description}
      </p>
      {project.architectureHighlights.length > 0 && (
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground marker:text-accent-cyan">
          {project.architectureHighlights.map((highlight) => (
            <li key={highlight}>{highlight}</li>
          ))}
        </ul>
      )}
      <ul aria-label="Technologies" className="mt-4 flex flex-wrap gap-2">
        {project.techStack.map((technology) => (
          <li
            key={technology}
            className="rounded border border-border px-2 py-1 font-mono text-xs text-muted-foreground"
          >
            {technology}
          </li>
        ))}
      </ul>
      {project.caseStudy.length > 0 && (
        <details className="mt-5 border-t border-border">
          <summary className="cursor-pointer py-3 text-sm font-medium text-foreground hover:text-accent-cyan">
            {project.title} case study
          </summary>
          <dl className="mb-4 grid gap-4 sm:grid-cols-2">
            {project.caseStudy.map(({ heading, body }) => (
              <div key={heading}>
                <dt className="text-sm font-medium">{heading}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {body}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      <ul className="mt-auto flex flex-wrap gap-x-5 pt-4">
        {project.links
          .filter(({ url }) => /^https:\/\//i.test(url))
          .map(({ label, url }) => (
            <li key={url}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                aria-label={`${project.title} ${label} (opens in new tab)`}
                className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-accent-cyan hover:underline"
              >
                {label}
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </a>
            </li>
          ))}
      </ul>
    </article>
  )
}

export async function ProjectsSection() {
  const { data: projects } = await getProjects()

  return (
    <section
      id="work"
      aria-label="Selected work"
      className="relative mx-auto max-w-6xl scroll-mt-24 px-6 py-16 md:py-24 lg:px-8"
    >
      <h2 className="font-heading text-3xl font-semibold tracking-tight md:text-4xl">
        Selected engineering projects
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
        Independent work across product engineering, developer tooling, and
        applied AI.
      </p>
      {!projects ? (
        <div className="mt-10">
          <SectionError message="Projects could not be loaded from the CMS." />
        </div>
      ) : projects.length > 0 ? (
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {projects.map((project) => (
            <li
              key={project.id}
              className={project.featured ? "md:col-span-2" : undefined}
            >
              <ProjectCard project={project} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-8 text-sm text-muted-foreground">
          No projects are available.
        </p>
      )}
    </section>
  )
}
