import type { MetadataRoute } from "next";
import { getPublishedTurfsPage } from "@/lib/server/turf-queries";

const BASE_URL = "https://turf-beta.vercel.app";

/**
 * Bounded multi-tenant sitemap: includes core public routes (`/`, `/onboarding`)
 * plus up to 50 published turf slugs without performing unbounded Firestore scans.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${BASE_URL}/onboarding`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  try {
    const { turfs } = await getPublishedTurfsPage({ limit: 50 });
    for (const turf of turfs) {
      if (turf.status === "published" && turf.slug) {
        entries.push({
          url: `${BASE_URL}/t/${encodeURIComponent(turf.slug)}`,
          lastModified: new Date(),
          changeFrequency: "daily",
          priority: 0.9,
        });
      }
    }
  } catch {
    // Gracefully fall back to static platform routes when server credentials are unavailable at build time.
  }

  return entries;
}
