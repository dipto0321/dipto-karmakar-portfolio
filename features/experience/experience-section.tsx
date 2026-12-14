import { Briefcase } from "lucide-react"

import { SectionError } from "@/components/shared/section-error"
import { Reveal } from "@/components/shared/reveal"
import { getAboutContent } from "@/lib/supabase/queries/about-content"
import { getExperiences } from "@/lib/supabase/queries/experiences"
import type { ExperienceItem } from "@/types/experience"

function RoleRow({
  role,
  delay,
  compact,
}: Readonly<{ role: ExperienceItem; delay: number; compact: boolean }>) {
  const details = (
    <>
      <ul className="mt-2 max-w-xl space-y-1.5">
        {role.impact.map((point) => (
          <li
            key={point}
            className="flex gap-2 text-sm leading-relaxed text-muted-foreground"
          >
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent-cyan/60" />
            {point}
          </li>
        ))}
      </ul>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {role.technologies.map((tag) => (
          <li
            key={tag}
            className="rounded border border-border bg-secondary/60 px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
          >
            {tag}
          </li>
        ))}
      </ul>
    </>
  )

  return (
    <Reveal as="li" delay={delay} className="relative pb-10 pl-8 last:pb-0">
      <span className="absolute top-1.5 left-0 h-2.5 w-2.5 rounded-full border border-accent-cyan bg-background ring-4 ring-background" />
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3
          id={`role-${role.id}`}
          className="scroll-mt-24 font-heading text-lg font-semibold tracking-tight text-foreground"
        >
          {role.role}
          <span className="text-muted-foreground"> · {role.company}</span>
        </h3>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          {role.period}
        </span>
      </div>
      {(role.contractType ?? role.workMode ?? role.location) && (
        <p className="mt-0.5 font-mono text-xs text-muted-foreground">
          {[role.contractType, role.workMode, role.location]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {compact ? (
        <details className="group mt-2">
          <summary className="min-h-11 w-fit cursor-pointer py-2 text-sm text-accent-cyan underline underline-offset-4">
            Role details and technologies
          </summary>
          {details}
        </details>
      ) : (
        details
      )}
    </Reveal>
  )
}

export async function ExperienceSection() {
  const [{ data: experiences }, { data: about }] = await Promise.all([
    getExperiences(),
    getAboutContent(),
  ])
  const compactRoleIds = new Set([
    "youmewho-full-stack-developer",
    "chosenmasters-full-stack-developer",
    "anansi-skills-back-end-developer",
    "microverse-technical-support-engineer",
    "microverse-technical-support-engineer-pt",
    "unipolar-software-developer",
  ])

  return (
    <section
      id="about"
      aria-label="About and experience"
      className="relative scroll-mt-20 border-t border-border"
    >
      <div className="mx-auto max-w-6xl px-6 py-20 md:py-28 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Narrative + capabilities */}
          <div className="lg:col-span-5">
            {about ? (
              <>
                <Reveal delay={100}>
                  <h2 className="font-heading text-3xl leading-tight font-semibold tracking-tight text-balance text-foreground md:text-4xl">
                    {about.heading}
                  </h2>
                  <p className="mt-5 text-sm leading-relaxed text-pretty text-muted-foreground md:text-base">
                    {about.body}
                  </p>
                </Reveal>
              </>
            ) : (
              <SectionError message="About content could not be loaded from the CMS." />
            )}
          </div>

          {/* Experience timeline */}
          <div className="lg:col-span-7">
            <h2
              id="experience"
              className="mb-8 flex scroll-mt-24 items-center gap-3 font-heading text-2xl font-semibold tracking-tight"
            >
              <Briefcase
                className="h-3.5 w-3.5 text-accent-cyan"
                aria-hidden="true"
              />
              Professional experience
            </h2>
            {experiences ? (
              <ol
                aria-labelledby="experience"
                className="relative border-l border-border pl-0"
              >
                {experiences.map((role, i) => (
                  <RoleRow
                    key={role.id}
                    role={role}
                    delay={i * 80}
                    compact={compactRoleIds.has(role.id)}
                  />
                ))}
              </ol>
            ) : (
              <SectionError message="Experience could not be loaded from the CMS." />
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
