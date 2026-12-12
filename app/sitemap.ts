import type { MetadataRoute } from "next"

import { professionalProfile, servicesPath, siteConfig } from "@/content/site"

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: siteConfig.siteUrl,
    },
    {
      url: new URL(professionalProfile.recruiterPath, siteConfig.siteUrl).href,
    },
    {
      url: new URL(servicesPath, siteConfig.siteUrl).href,
    },
  ]
}
