import { ArrowUpRight } from "lucide-react"
import Image from "next/image"
import Link from "next/link"

import { professionalProfile, servicesPath, siteConfig } from "@/content/site"
import { getHeroContent } from "@/lib/supabase/queries/hero-content"

export async function HeroSection() {
  const { data: hero } = await getHeroContent()

  return (
    <section
      aria-label="Introduction"
      className="relative overflow-hidden border-b border-border"
    >
      <div className="bg-dot-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent)] opacity-50" />
      <div className="relative mx-auto grid max-w-6xl items-end gap-9 px-6 pt-28 pb-12 sm:pt-32 md:grid-cols-[minmax(0,1fr)_minmax(0,0.47fr)] md:pb-16 lg:gap-20 lg:px-8 lg:pt-40">
        <div>
          <p className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-accent-cyan"
            />
            {hero?.availability ?? siteConfig.availability}
          </p>
          <h1 className="mt-5 font-heading text-[clamp(2.5rem,6.5vw,5.5rem)] leading-[0.98] font-semibold tracking-[-0.065em] text-balance">
            {siteConfig.name}
          </h1>
          <p className="mt-4 font-mono text-sm tracking-wide text-accent-cyan">
            {siteConfig.title}
          </p>
          <p className="mt-6 text-xl font-medium tracking-tight sm:text-3xl">
            Senior software engineer building products and the systems behind them.
          </p>
          <p className="mt-3 max-w-xl leading-relaxed text-pretty text-muted-foreground sm:text-lg">
            {hero?.tagline && hero.tagline !== hero.headline
              ? hero.tagline
              : siteConfig.summary}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3 text-sm font-medium">
            <Link
              href={servicesPath}
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-3 text-primary-foreground transition-colors hover:bg-primary/85 motion-reduce:transition-none"
            >
              Work with me
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href={professionalProfile.recruiterPath}
              className="inline-flex min-h-11 items-center gap-2 px-2 text-muted-foreground hover:text-foreground"
            >
              Recruiter view{" "}
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <figure className="flex items-center gap-4 border-t border-border pt-4 md:block md:border-t-0 md:pt-0">
          <div className="relative size-16 shrink-0 overflow-hidden rounded-md border border-border md:aspect-[5/4] md:h-auto md:w-full md:rounded-lg">
            <Image
              src={siteConfig.avatarPath}
              alt={`Portrait of ${siteConfig.name}`}
              fill
              sizes="(min-width: 1152px) 340px, (min-width: 768px) 32vw, 64px"
              className="object-cover object-center saturate-75"
            />
          </div>
          <figcaption className="font-mono text-xs leading-relaxed text-muted-foreground md:mt-3">
            {siteConfig.locationShort} · {siteConfig.timezone}
          </figcaption>
        </figure>
      </div>
    </section>
  )
}
