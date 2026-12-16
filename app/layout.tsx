import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { HelpDeckWidget } from "@/components/HelpDeckWidget";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/**
 * Multi-tenant platform metadata (single-tenant Satav/Mahi Turf branding removed per SPEC.md §6).
 */
export const metadata: Metadata = {
  metadataBase: new URL("https://turf-beta.vercel.app"),
  title: {
    default: "TurfFlow | Discover & Book Sports Turfs Online",
    template: "%s | TurfFlow",
  },
  description:
    "Discover and book Football, Cricket, and Badminton turfs online with instant slot availability, UPI payments, and self-serve venue management.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "TurfFlow | Multi-Tenant Sports Turf Booking Platform",
    description:
      "Find nearby sports turfs, check real-time court availability, and book slots online.",
    url: "https://turf-beta.vercel.app",
    siteName: "TurfFlow",
    images: [
      {
        url: "/football_header.png",
        width: 1200,
        height: 630,
        alt: "TurfFlow Sports Turf Booking Platform",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TurfFlow | Discover & Book Sports Turfs Online",
    description:
      "Real-time court availability and instant slot booking for Football, Cricket, and Badminton turfs.",
    images: ["/football_header.png"],
  },
  icons: {
    icon: "/ball.png",
    apple: "/icon-192x192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "TurfFlow",
  },
  formatDetection: {
    telephone: false,
  },
};

/**
 * WCAG 1.4.4 compliant viewport: pinch-to-zoom is preserved (no maximumScale restriction).
 */
export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <link rel="preconnect" href="https://turf-1613f.firebaseapp.com" crossOrigin="" />
        <link rel="dns-prefetch" href="https://turf-1613f.firebaseapp.com" />
        <link rel="preconnect" href="https://apis.google.com" crossOrigin="" />
        <link rel="dns-prefetch" href="https://apis.google.com" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebApplication",
              name: "TurfFlow",
              applicationCategory: "SportsApplication",
              operatingSystem: "Web",
              url: "https://turf-beta.vercel.app",
              logo: "https://turf-beta.vercel.app/ball.png",
              description:
                "Multi-tenant sports turf discovery, real-time slot booking, and venue management platform.",
            }),
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AuthProvider>
          <HelpDeckWidget />
          {children}
        </AuthProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').then(
                    function(registration) {
                      console.log('ServiceWorker registration successful with scope: ', registration.scope);
                    },
                    function(err) {
                      console.log('ServiceWorker registration failed: ', err);
                    }
                  );
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
