import type { MetadataRoute } from "next";

/**
 * Web App Manifest for the multi-tenant TurfFlow booking platform.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TurfFlow",
    short_name: "TurfFlow",
    description: "Discover and book sports turfs online in seconds",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#000000",
    orientation: "any",
    scope: "/",
    icons: [
      {
        src: "/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
