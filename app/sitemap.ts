import type { MetadataRoute } from "next"

import { professionalProfile, siteConfig } from "@/content/site"

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: siteConfig.siteUrl,
    },
    {
      url: new URL(professionalProfile.recruiterPath, siteConfig.siteUrl).href,
    },
  ]
}
