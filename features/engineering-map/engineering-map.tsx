import { SectionError } from "@/components/shared/section-error"
import {
  engineeringDomains,
  experienceIds,
  projectTitles,
} from "@/content/engineering"
import { getExperiences } from "@/lib/supabase/queries/experiences"
import { getProjects } from "@/lib/supabase/queries/projects"
import { EngineeringExplorer, type Evidence } from "./engineering-explorer"

export async function EngineeringMap() {
  const [{ data: roles }, { data: projects }] = await Promise.all([
    getExperiences(),
    getProjects(),
  ])
  const domains = engineeringDomains.map(({ title, description, sources }) => {
    const evidence = sources.flatMap<Evidence>((source) => {
      if (source.kind === "Commercial") {
        const role = roles?.find(
          (item) => item.id === experienceIds[source.experience]
        )
        return role
          ? [
              {
                kind: source.kind,
                title: role.company,
                detail:
                  role.impact[
                    ("contribution" in source ? source.contribution : 0) ?? 0
                  ],
                href: `#role-${role.id}`,
              },
            ]
          : []
      }
      const project = projects?.find(
        (item) => item.title === projectTitles[source.project]
      )
      const caseStudy =
        "caseStudyHeading" in source
          ? project?.caseStudy.find(
              ({ heading }) => heading === source.caseStudyHeading
            )
          : undefined
      return project
        ? [
            {
              kind: source.kind,
              title: project.title,
              detail: caseStudy
                ? [project.architectureHighlights[0], caseStudy.body]
                    .filter(Boolean)
                    .join(" ")
                : project.architectureHighlights[0],
              href: `#project-${project.id}`,
            },
          ]
        : []
    })
    return { title, description, evidence }
  })

  return (
    <section
      id="engineering-map"
      aria-labelledby="engineering-map-title"
      className="scroll-mt-20 border-t border-border"
    >
      <div className="mx-auto max-w-6xl px-6 py-16 md:py-24 lg:px-8">
        <h2
          id="engineering-map-title"
          className="text-3xl font-semibold tracking-tight md:text-4xl"
        >
          Engineering map
        </h2>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Explore the commercial work and independent projects behind each
          capability.
        </p>
        {(!roles || !projects) && (
          <div className="mt-5">
            <SectionError message="Some engineering evidence could not be loaded from the CMS." />
          </div>
        )}
        <EngineeringExplorer domains={domains} />
      </div>
    </section>
  )
}
