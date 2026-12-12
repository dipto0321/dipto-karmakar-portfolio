import type { Metadata } from "next"
import Link from "next/link"

import { SectionError } from "@/components/shared/section-error"
import { engineeringDomains, recruiterSelection } from "@/content/engineering"
import { professionalProfile, siteConfig } from "@/content/site"
import { getExperiences } from "@/lib/supabase/queries/experiences"
import { getHeroContent } from "@/lib/supabase/queries/hero-content"
import { getProjects } from "@/lib/supabase/queries/projects"

const title = "Recruiter view"
const url = new URL(professionalProfile.recruiterPath, siteConfig.siteUrl).href

export const metadata: Metadata = {
  title,
  description: professionalProfile.recruiterDescription,
  alternates: { canonical: url },
  openGraph: {
    title: `${siteConfig.name} · ${title}`,
    description: professionalProfile.recruiterDescription,
    type: "website",
    url,
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.name} · ${title}`,
    description: professionalProfile.recruiterDescription,
    images: ["/opengraph-image"],
  },
}

export default async function RecruiterPage() {
  const [{ data: roles }, { data: projects }, { data: hero }] =
    await Promise.all([getExperiences(), getProjects(), getHeroContent()])
  const selectedRoles = roles?.filter((role) =>
    recruiterSelection.experience.some((id) => id === role.id)
  )
  const selectedProjects = projects?.filter((project) =>
    recruiterSelection.projects.some((name) => name === project.title)
  )
  const email = siteConfig.contact.email.replace("mailto:", "")
  return (
    <main
      id="top"
      tabIndex={-1}
      className="recruiter-sheet mx-auto max-w-5xl px-6 pt-28 pb-16 outline-none lg:px-8"
    >
      <header className="grid gap-6 border-b border-border pb-7 md:grid-cols-[1fr_18rem] md:items-end print:grid-cols-[1fr_15rem] print:gap-4 print:pb-3">
        <div>
          <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-6xl print:text-3xl">
            {siteConfig.name}
          </h1>
          <p className="mt-2 text-xl font-medium text-accent-cyan">
            {siteConfig.title}
          </p>
          <p className="mt-4 max-w-xl text-pretty text-muted-foreground print:mt-2">
            {siteConfig.summary}
          </p>
        </div>
        <div className="border-l border-accent-cyan/45 pl-4">
          <h2 className="font-semibold">
            {hero?.availability ?? siteConfig.availability}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {professionalProfile.availability}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {professionalProfile.overlap}
          </p>
        </div>
      </header>

      <address className="my-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm not-italic print:my-2">
        <a
          href={siteConfig.resumePath}
          download
          className="inline-flex min-h-11 items-center rounded-md bg-primary px-3 py-2 font-semibold text-primary-foreground print:min-h-0 print:px-0"
        >
          Download résumé (PDF)
        </a>
        <a
          href={siteConfig.contact.email}
          className="break-all underline underline-offset-4"
        >
          {email}
        </a>
        <a
          href={siteConfig.contact.linkedin}
          className="underline underline-offset-4"
        >
          LinkedIn
        </a>
        <a
          href={siteConfig.contact.github}
          className="underline underline-offset-4"
        >
          GitHub
        </a>
        <a href={siteConfig.siteUrl} className="hidden print:inline">
          {new URL(siteConfig.siteUrl).hostname}
        </a>
      </address>

      <section
        aria-labelledby="recruiter-capabilities"
        className="border-y border-border py-5 print:py-2"
      >
        <h2 id="recruiter-capabilities" className="text-xl font-semibold">
          Engineering capabilities
        </h2>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground print:mt-1">
          {engineeringDomains.map(({ title }) => (
            <li key={title}>{title}</li>
          ))}
        </ul>
        <Link
          href="/#engineering-map"
          className="mt-3 inline-block text-sm text-accent-cyan underline underline-offset-4 print:hidden"
        >
          Explore the evidence
        </Link>
      </section>

      <div className="mt-7 grid gap-8 md:grid-cols-[3fr_2fr] print:mt-3 print:grid-cols-[3fr_2fr] print:gap-5">
        <section aria-labelledby="recruiter-experience">
          <h2 id="recruiter-experience" className="text-xl font-semibold">
            Selected commercial experience
          </h2>
          {selectedRoles?.length ? (
            <ul className="mt-2 divide-y divide-border">
              {selectedRoles.map((role) => (
                <li
                  key={role.id}
                  className="py-3 print:break-inside-avoid print:py-1.5"
                >
                  <h3 className="font-semibold">{role.company}</h3>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {role.role}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {[role.period, role.location].filter(Boolean).join(" · ")}
                  </p>
                  {role.impact[0] && (
                    <p className="mt-1 text-sm leading-relaxed">
                      {role.impact[0]}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <SectionError message="Selected experience could not be loaded. The résumé and contact links are available above." />
          )}
        </section>

        <section aria-labelledby="recruiter-projects">
          <h2 id="recruiter-projects" className="text-xl font-semibold">
            Selected independent projects
          </h2>
          {selectedProjects?.length ? (
            <ul className="mt-2 divide-y divide-border">
              {selectedProjects.map((project) => (
                <li
                  key={project.id}
                  className="py-3 print:break-inside-avoid print:py-1.5"
                >
                  <h3 className="font-semibold">
                    <a
                      href={`/#project-${project.id}`}
                      className="underline underline-offset-4"
                    >
                      {project.title}
                    </a>
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {project.description}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <SectionError message="Selected projects could not be loaded." />
          )}
        </section>
      </div>
    </main>
  )
}
