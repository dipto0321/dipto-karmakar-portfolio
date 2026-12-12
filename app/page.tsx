import { siteConfig } from "@/content/site"
import { ContactSection } from "@/features/contact/contact-section"
import { EngineeringMap } from "@/features/engineering-map/engineering-map"
import { ExperienceSection } from "@/features/experience/experience-section"
import { HeroSection } from "@/features/hero/hero-section"
import { ProjectsSection } from "@/features/projects/projects-section"

export default function Page() {
  return (
    <main
      id="top"
      tabIndex={-1}
      className="min-h-svh bg-background outline-none"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ProfilePage",
            url: siteConfig.siteUrl,
            mainEntity: {
              "@type": "Person",
              "@id": `${siteConfig.siteUrl}/#person`,
              name: siteConfig.name,
              jobTitle: siteConfig.title,
              url: siteConfig.siteUrl,
              email: siteConfig.contact.email.replace("mailto:", ""),
              image: new URL(siteConfig.avatarPath, siteConfig.siteUrl).href,
              address: {
                "@type": "PostalAddress",
                addressLocality: "Dhaka",
                addressCountry: "BD",
              },
              description: siteConfig.summary,
              sameAs: [siteConfig.contact.linkedin, siteConfig.contact.github],
              knowsAbout: siteConfig.keywords,
            },
          }),
        }}
      />
      <HeroSection />
      <ProjectsSection />
      <EngineeringMap />
      <ExperienceSection />
      <ContactSection />
    </main>
  )
}
