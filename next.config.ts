import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow isolated dist directories (e.g. `.next-e2e` for Playwright) without colliding with `.next/dev/lock`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
    ],
  },
};

export default nextConfig;
