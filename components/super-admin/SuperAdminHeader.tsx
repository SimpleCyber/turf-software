"use client";

import Link from "next/link";
import { ArrowLeft, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Strictly read-only Super Admin Platform Inspector header.
 * Provides accessible navigation links (Home and, when also a turf member, `/admin`)
 * plus a sign-out control, with zero turf-mutation or admin-creation actions.
 */
export default function SuperAdminHeader() {
  const { user, isAdmin, logout } = useAuth();

  return (
    <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-6">
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-lime-100 dark:bg-lime-900/30 text-lime-900 dark:text-lime-300 text-xs font-black uppercase tracking-wider mb-2">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>Read-Only Platform Inspector</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white tracking-tight">
          Super Admin Console
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-1 font-medium">
          Inspect multi-tenant turfs, court counts, and Dodo Payments subscription
          health across the platform.
        </p>
      </div>

      <nav
        aria-label="Super Admin navigation"
        className="flex flex-wrap items-center gap-2.5"
      >
        <Link
          href="/"
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-black text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Booking Home</span>
        </Link>

        {isAdmin && (
          <Link
            href="/admin"
            className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 text-xs font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
          >
            Turf Admin Panel
          </Link>
        )}

        {user && (
          <button
            type="button"
            onClick={() => void logout()}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-black text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        )}
      </nav>
    </header>
  );
}
