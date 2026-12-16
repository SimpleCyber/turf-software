import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "List Your Turf",
  alternates: {
    canonical: "/onboarding",
  },
};

export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
