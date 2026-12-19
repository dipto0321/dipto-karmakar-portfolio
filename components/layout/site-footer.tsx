import Link from "next/link"

import { siteConfig } from "@/content/site"

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 py-6 sm:flex-row lg:px-8">
        <p className="font-mono text-xs text-muted-foreground">
          © {new Date().getFullYear()} {siteConfig.name}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-5">
          <p className="font-mono text-xs text-muted-foreground">
            {siteConfig.title}
          </p>
          <Link
            href="/privacy"
            className="inline-flex min-h-11 items-center font-mono text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            Privacy
          </Link>
        </div>
      </div>
    </footer>
  )
}
