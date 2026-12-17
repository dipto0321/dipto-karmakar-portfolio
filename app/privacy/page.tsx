import type { Metadata } from "next"

import { siteConfig } from "@/content/site"

const title = "Privacy"
const description =
  "How client inquiry details are used, stored, and retained when contacting Dipto Karmakar."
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
          aria-labelledby="inquiry-privacy-title"
          className="mt-10 space-y-5 leading-relaxed text-muted-foreground"
        >
          <h2
            id="inquiry-privacy-title"
            className="font-heading text-2xl font-semibold text-foreground"
          >
            Client inquiries
          </h2>
          <p>
            When you send an inquiry, I collect the name, email address, service
            type, and project description you provide. Company, timeline, and
            budget details are optional. I use this information only to review
            and respond to your request; it is not used for marketing or
            automated decisions.
          </p>
          <p>
            When the secure form is enabled, Cloudflare Turnstile checks your
            browser for signs of automated abuse. I verify its temporary token
            before saving your inquiry. You can also email me directly.
          </p>
          <p>
            Inquiry records are stored in a private Supabase database with no
            public read access. If email notifications are configured, the
            submitted details are also processed by Resend to notify me. The
            form records whether that notification was sent or needs recovery.
          </p>
          <p>
            Inquiry records have a 180-day retention period. The release
            checklist requires a daily Supabase Cron deletion job to be enabled
            before production inquiries are accepted. Temporary rate-limit
            records contain an HMAC of the platform-provided client IP address
            rather than the IP address itself and expire after two days.
          </p>
          <p>
            To ask me to correct or delete an inquiry earlier, email{" "}
            <a
              href={siteConfig.contact.email}
              className="font-medium text-accent-cyan underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {siteConfig.contact.email.replace("mailto:", "")}
            </a>
            . If you prefer not to use the form, contact me directly by email.
          </p>
        </section>
      </article>
    </main>
  )
}
