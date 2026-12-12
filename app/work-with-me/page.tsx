import type { Metadata } from "next"
import { ArrowDown, Mail } from "lucide-react"

import { servicesPath, siteConfig } from "@/content/site"
import { ServicesSection } from "@/features/services/services-section"

const title = "Work with me"
const socialTitle = `${title} | ${siteConfig.name}`
const description =
  "Independent engineering services from Dipto Karmakar. I modernize software, build products and MVPs, develop APIs and integrations, and work alongside B2B product teams."
const url = new URL(servicesPath, siteConfig.siteUrl).href
const email = siteConfig.contact.email.replace("mailto:", "")
const inquiryHref = `${siteConfig.contact.email}?subject=${encodeURIComponent("Engineering project inquiry")}`

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: {
    title: socialTitle,
    description,
    type: "website",
    url,
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title: socialTitle,
    description,
    images: ["/opengraph-image"],
  },
}

export default function WorkWithMePage() {
  return (
    <main id="top" tabIndex={-1} className="min-h-svh outline-none">
      <header className="bg-dot-grid border-b border-border">
        <div className="mx-auto max-w-6xl px-6 pt-28 pb-12 sm:pt-32 md:pb-16 lg:px-8 lg:pt-40">
          <p className="font-mono text-sm text-accent-cyan">
            Independent {siteConfig.title}
          </p>
          <h1 className="mt-4 font-heading text-[clamp(2.5rem,6.5vw,5.5rem)] leading-[0.98] font-semibold tracking-[-0.065em]">
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-pretty text-muted-foreground">
            I work directly with founders and product teams to improve existing
            software, ship new products, and take ownership of focused
            engineering work.
          </p>
          <a
            href="#inquiry"
            className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/85"
          >
            Start a project inquiry
            <ArrowDown aria-hidden="true" className="size-4" />
          </a>
        </div>
      </header>

      <ServicesSection />

      <section
        id="inquiry"
        tabIndex={-1}
        aria-labelledby="inquiry-title"
        className="scroll-mt-20 border-t border-border bg-card"
      >
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-12 md:grid-cols-2 md:py-16 lg:px-8">
          <div>
            <h2
              id="inquiry-title"
              className="font-heading text-3xl font-semibold tracking-tight md:text-4xl"
            >
              Tell me about your project
            </h2>
            <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
              I’ll review what you share and reply by email to discuss fit,
              scope, and timing.
            </p>
            <a
              href={inquiryHref}
              className="mt-6 inline-flex min-h-11 max-w-full items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/85"
            >
              <Mail aria-hidden="true" className="size-4 shrink-0" />
              <span className="break-all">{email}</span>
            </a>
          </div>
          <div className="border-l border-accent-cyan/45 pl-5">
            <h3 className="font-semibold">What to include in your email</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
              <li>What you’re building or what needs to change</li>
              <li>Your current setup and the outcome you’re aiming for</li>
              <li>Your target timeline and any constraints I should know</li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  )
}
