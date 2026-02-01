import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import HelpDeckWidget from "@/components/HelpDeckWidget";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://turf-beta.vercel.app"),
  title:
    "Satav Turf | Mahi Turf | Best Football & Cricket Turf in Wagholi, Pune",
  description:
    "Book Satav Turf (also known as Mahi Turf) in Wagholi, Pune. Premium slots for Football, Cricket, and Badminton online. Best sports facilities in Pune.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Satav Turf & Mahi Turf | Sports Turf Booking in Wagholi, Pune",
    description:
      "Online booking for Satav Turf and Mahi Turf in Wagholi, Pune. Premium Football, Cricket, and Badminton courts.",
    url: "https://turf-beta.vercel.app",
    siteName: "Satav Turf",
    images: [
      {
        url: "/football_header.png",
        width: 1200,
        height: 630,
        alt: "Satav Turf & Mahi Turf Wagholi",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Satav Turf & Mahi Turf Wagholi | Book Online",
    description:
      "Book your sports slots at Satav Turf (Mahi Turf) Wagholi, Pune.",
    images: ["/football_header.png"],
  },
  icons: {
    icon: "/ball.png",
    apple: "/icon-192x192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Satav Turf",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "SportsActivityLocation",
              name: "Satav Turf & Mahi Turf",
              url: "https://turf-beta.vercel.app",
              logo: "https://turf-beta.vercel.app/ball.png",
              description:
                "Premium sports turf booking for Football, Cricket, and Badminton at Satav Turf (Mahi Turf) in Wagholi, Pune.",
              address: {
                "@type": "PostalAddress",
                streetAddress: "Wagholi",
                addressLocality: "Pune",
                addressRegion: "Maharashtra",
                addressCountry: "IN",
              },
              potentialAction: {
                "@type": "ReserveAction",
                target: {
                  "@type": "EntryPoint",
                  urlTemplate: "https://turf-beta.vercel.app/",
                  actionPlatform: [
                    "http://schema.org/DesktopWebPlatform",
                    "http://schema.org/MobileWebPlatform",
                  ],
                },
                result: {
                  "@type": "Reservation",
                  name: "Turf Slot Booking",
                },
              },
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
