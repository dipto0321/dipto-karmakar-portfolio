import type { Metadata } from "next"

import { siteConfig } from "@/content/site"

const title = "Privacy"
const description =
  "How Dipto Karmakar handles information you share when making contact by email."
const url = new URL("/privacy", siteConfig.siteUrl).href

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
}

export default function PrivacyPage() {
  return (
    <main id="top" tabIndex={-1} className="min-h-svh outline-none">
      <article className="mx-auto max-w-3xl px-6 pt-28 pb-20 sm:pt-32 lg:px-8 lg:pt-40">
        <p className="font-mono text-sm text-accent-cyan">Site information</p>
        <h1 className="mt-4 font-heading text-4xl font-semibold tracking-tight md:text-5xl">
          {title}
        </h1>

        <section
          id="client-inquiries"
          aria-labelledby="contact-privacy-title"
          className="mt-10 space-y-5 leading-relaxed text-muted-foreground"
        >
          <h2
            id="contact-privacy-title"
            className="font-heading text-2xl font-semibold text-foreground"
          >
            Contact by email
          </h2>
          <p>
            When you email me, I receive your email address and the information
            you choose to share. I use it to review your request and respond to
            you. I do not use your messages for marketing or automated
            decisions.
          </p>
          <p>
            Your messages are processed by our respective email providers. Any
            retained submissions from the former site contact feature remain
            private and are subject to the original 180-day retention policy.
          </p>
          <p>
            To request correction or deletion of information you have shared,
            email{" "}
            <a
              href={siteConfig.contact.email}
              className="font-medium text-accent-cyan underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {siteConfig.contact.email.replace("mailto:", "")}
            </a>
            .
          </p>
        </section>
      </article>
    </main>
  )
}
