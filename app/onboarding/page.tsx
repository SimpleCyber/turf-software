import type { Metadata } from "next";
import OnboardingWizard from "@/components/onboarding/OnboardingWizard";

export const metadata: Metadata = {
  title: "List Your Turf | Multi-Tenant Turf Onboarding",
  description:
    "Self-serve onboarding for turf owners: configure sports, courts, location, UPI/QR payment setup, and activate your booking page.",
};

export default function OnboardingPage() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white">
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-zinc-900 dark:text-white">
            List Your Turf
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
            Set up your venue details, courts, photos, and UPI payment
            collection in minutes.
          </p>
        </div>

        <OnboardingWizard />
      </main>
    </div>
  );
}
