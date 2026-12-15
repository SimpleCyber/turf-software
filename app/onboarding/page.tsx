import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import OnboardingWizard from "@/components/onboarding/OnboardingWizard";

export const metadata: Metadata = {
  title: "List Your Turf | Multi-Tenant Turf Onboarding",
  description:
    "Self-serve onboarding for turf owners: configure sports, courts, location, UPI/QR payment setup, and activate your booking page.",
};

export default function OnboardingPage() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white">
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="min-h-[44px] inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            <ArrowLeft className="w-4 h-4" />
            Home
          </Link>
          <nav aria-label="Onboarding navigation" className="flex items-center gap-2">
            <Link
              href="/admin"
              className="min-h-[44px] inline-flex items-center px-3.5 py-2 rounded-xl text-xs font-bold text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              Turf Admin
            </Link>
          </nav>
        </div>
      </header>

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
