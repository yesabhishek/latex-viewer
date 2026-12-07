import type { MetadataRoute } from "next";

import { isSelfHosted } from "@/lib/deployment";
import { siteConfig } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  if (isSelfHosted) {
    return [];
  }
  const legal = new Date("2026-12-07");
  return [
    { url: `${siteConfig.url}/`, lastModified: legal, changeFrequency: "weekly", priority: 1 },
    { url: `${siteConfig.url}/pricing`, lastModified: legal, changeFrequency: "monthly", priority: 0.8 },
    { url: `${siteConfig.url}/self-host`, lastModified: legal, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteConfig.url}/contact`, lastModified: legal, changeFrequency: "yearly", priority: 0.4 },
    { url: `${siteConfig.url}/privacy`, lastModified: legal, changeFrequency: "yearly", priority: 0.3 },
    { url: `${siteConfig.url}/terms`, lastModified: legal, changeFrequency: "yearly", priority: 0.3 },
    { url: `${siteConfig.url}/refund`, lastModified: legal, changeFrequency: "yearly", priority: 0.3 },
  ];
}
