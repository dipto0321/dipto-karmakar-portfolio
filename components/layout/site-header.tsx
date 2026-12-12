"use client"

import { ArrowUpRight, Menu, X } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { professionalProfile, servicesPath } from "@/content/site"
import { useEffect, useRef, useState } from "react"

const links = [
  { label: "Work", href: "#work" },
  { label: "About", href: "#about" },
  { label: "Engineering map", href: "#engineering-map" },
  { label: "Experience", href: "#experience" },
  { label: "Contact", href: "#contact" },
]

export function SiteHeader() {
  const pathname = usePathname()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return (
    <header
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          setOpen(false)
          menuButton.current?.focus()
        }
      }}
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 motion-reduce:transition-none ${
        scrolled || open
          ? "border-b border-border bg-background/80 backdrop-blur-md"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 lg:px-8"
      >
        <a
          href={pathname === "/" ? "#top" : "/"}
          onClick={() => setOpen(false)}
          aria-label="Dipto Karmakar — portfolio home"
          className="flex items-center gap-2 font-mono text-sm font-medium tracking-tight text-foreground"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-pulse-soft absolute inline-flex h-full w-full rounded-full bg-accent-cyan" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-cyan" />
          </span>
          <span className="text-accent-cyan" aria-hidden="true">
            ~/
          </span>
          <span aria-hidden="true">Dipto</span>
        </a>

        <ul className="hidden list-none items-center gap-1 md:flex">
          {links.map((link) => (
            <li key={link.href}>
              <a
                href={pathname === "/" ? link.href : `/${link.href}`}
                className="inline-flex rounded-md px-2 py-1.5 font-mono text-xs whitespace-nowrap text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground lg:px-3"
              >
                {link.label}
              </a>
            </li>
          ))}
          <li>
            <Link
              href={servicesPath}
              aria-current={pathname === servicesPath ? "page" : undefined}
              className="inline-flex rounded-md px-2 py-1.5 font-mono text-xs whitespace-nowrap text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground aria-[current=page]:text-accent-cyan lg:px-3"
            >
              Work with me
            </Link>
          </li>
        </ul>

        <div className="flex items-center gap-2">
          <Link
            href={professionalProfile.recruiterPath}
            aria-current={
              pathname === professionalProfile.recruiterPath
                ? "page"
                : undefined
            }
            className="group hidden items-center gap-1.5 rounded-md border border-border bg-secondary/60 px-3 py-1.5 font-mono text-xs whitespace-nowrap text-foreground transition-colors hover:border-accent-cyan/50 hover:bg-secondary md:inline-flex"
          >
            Recruiter view
            <ArrowUpRight className="h-3.5 w-3.5 text-accent-cyan transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>

          <button
            ref={menuButton}
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-secondary/60 text-foreground transition-colors hover:bg-secondary md:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      <div
        id="mobile-menu"
        aria-hidden={!open}
        inert={open ? undefined : true}
        className={`overflow-hidden border-t border-border bg-background/95 backdrop-blur-md transition-[max-height] duration-300 ease-out motion-reduce:transition-none md:hidden ${
          open
            ? "max-h-[80dvh] overflow-y-auto"
            : "max-h-0 border-t-transparent"
        }`}
      >
        <ul className="flex list-none flex-col px-6 py-4">
          {links.map((link) => (
            <li key={link.href} className="border-b border-border">
              <a
                href={pathname === "/" ? link.href : `/${link.href}`}
                onClick={() => setOpen(false)}
                className="block py-3 font-mono text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </a>
            </li>
          ))}
          <li>
            <Link
              href={servicesPath}
              aria-current={pathname === servicesPath ? "page" : undefined}
              onClick={() => setOpen(false)}
              className="block py-3 font-mono text-sm text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:text-accent-cyan"
            >
              Work with me
            </Link>
          </li>
        </ul>
        <div className="px-6 pb-4">
          <Link
            href={professionalProfile.recruiterPath}
            aria-current={
              pathname === professionalProfile.recruiterPath
                ? "page"
                : undefined
            }
            onClick={() => setOpen(false)}
            className="group inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-accent-cyan px-4 py-2.5 font-mono text-sm font-medium text-accent-cyan-foreground"
          >
            Recruiter view
            <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>
      </div>
    </header>
  )
}
