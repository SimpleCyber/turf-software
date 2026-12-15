import type { MetadataRoute } from "next";

/**
 * Crawler directives: allow public discovery and `/t/[slug]`, block private portals and APIs.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/super-admin/", "/api/"],
    },
    sitemap: "https://turf-beta.vercel.app/sitemap.xml",
  };
}
