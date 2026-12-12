import { ArrowUpRight, FileText, Mail, MapPin } from "lucide-react"
import Link from "next/link"

import { Reveal } from "@/components/shared/reveal"
import { GithubIcon, LinkedinIcon } from "@/components/shared/social-icons"
import { professionalProfile, servicesPath, siteConfig } from "@/content/site"

const email = siteConfig.contact.email.replace("mailto:", "")

const channels = [
  {
    label: "Résumé",
    value: "Career history and skills · PDF",
    href: siteConfig.resumePath,
    icon: FileText,
  },
  {
    label: "GitHub",
    value: siteConfig.contact.github.replace("https://", ""),
    href: siteConfig.contact.github,
    icon: GithubIcon,
  },
  {
    label: "LinkedIn",
    value: siteConfig.contact.linkedin
      .replace("https://www.", "")
      .replace(/\/$/, ""),
    href: siteConfig.contact.linkedin,
    icon: LinkedinIcon,
  },
]

export function ContactSection() {
  return (
    <section
      id="contact"
      aria-label="Contact"
      className="bg-dot-grid relative border-t border-border"
    >
      <div className="mx-auto max-w-6xl px-6 py-20 md:py-32 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
          <Reveal className="min-w-0 lg:col-span-7">
            <h2 className="font-heading text-4xl font-semibold tracking-tight text-balance md:text-5xl">
              Availability and contact
            </h2>
            <p className="mt-5 max-w-lg leading-relaxed text-pretty text-muted-foreground">
              {professionalProfile.availability}
            </p>
            <p className="mt-3 max-w-lg leading-relaxed text-pretty text-muted-foreground">
              I’m interested in software, full-stack, backend, and product
              engineering roles, including AI-native and forward deployed
              engineering opportunities.
            </p>

            <a
              href={siteConfig.contact.email}
              className="group mt-8 inline-flex items-center gap-2 rounded-md bg-primary px-5 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <Mail className="h-4 w-4" />
              {email}
              <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
            <Link
              href={servicesPath}
              className="mt-3 flex min-h-11 w-fit items-center text-sm font-medium text-accent-cyan underline underline-offset-4"
            >
              Explore my engineering services
            </Link>
          </Reveal>

          <Reveal delay={120} className="min-w-0 lg:col-span-5">
            <ul className="overflow-hidden rounded-lg border border-border">
              {channels.map((c) => (
                <li
                  key={c.label}
                  className="border-b border-border last:border-b-0"
                >
                  <a
                    href={c.href}
                    target={"_blank"}
                    rel="noreferrer"
                    className="group flex items-center gap-4 bg-card px-5 py-4 transition-colors hover:bg-secondary/60 focus-visible:outline-offset-[-3px]"
                  >
                    <c.icon
                      className="h-4 w-4 text-accent-cyan"
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11px] tracking-widest text-muted-foreground uppercase">
                        {c.label}
                      </p>
                      <p className="truncate text-sm text-foreground">
                        {c.value}
                      </p>
                      <span className="sr-only"> (opens in new tab)</span>
                    </div>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="h-4 w-4 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                    />
                  </a>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex items-center gap-2 px-1 font-mono text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 text-accent-cyan" />
              {siteConfig.locationShort} · {siteConfig.timezone}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
