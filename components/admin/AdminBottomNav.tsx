"use client";

import Link from "next/link";
import {
  Calendar,
  ExternalLink,
  Home,
  LayoutGrid,
  PlusCircle,
  Settings,
  User,
  Users,
} from "lucide-react";
import type { AdminTurfAccess } from "@/contexts/AuthContext";

export type AdminView =
  | "home"
  | "calendar"
  | "courts"
  | "settings"
  | "team"
  | "profile";

type NavItem = {
  id: AdminView;
  label: string;
  shortLabel: string;
  icon: typeof Home;
};

const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Dashboard", shortLabel: "Home", icon: Home },
  { id: "calendar", label: "Calendar", shortLabel: "Calendar", icon: Calendar },
  {
    id: "courts",
    label: "Grounds & Courts",
    shortLabel: "Courts",
    icon: LayoutGrid,
  },
  { id: "settings", label: "Settings", shortLabel: "Settings", icon: Settings },
  { id: "team", label: "Sub-Admins", shortLabel: "Team", icon: Users },
  { id: "profile", label: "Profile", shortLabel: "Profile", icon: User },
];

type AdminNavProps = {
  view: AdminView;
  setView: (view: AdminView) => void;
  allowedViews?: AdminView[];
  adminTurfs?: AdminTurfAccess[];
  activeTurfId?: string;
  onSelectTurf?: (turfId: string) => void;
  activeTurfSlug?: string;
  isActiveTurfPublished?: boolean;
};

/**
 * Desktop sidebar navigation for Turf Admin & Sub-Admins.
 * Filters visible tabs by active RBAC permissions and includes a Turf Switcher
 * when the user manages more than one turf.
 */
export function AdminSidebar({
  view,
  setView,
  allowedViews,
  adminTurfs = [],
  activeTurfId,
  onSelectTurf,
  activeTurfSlug,
  isActiveTurfPublished = false,
}: AdminNavProps) {
  const visibleItems = allowedViews
    ? NAV_ITEMS.filter((item) => allowedViews.includes(item.id))
    : NAV_ITEMS;

  return (
    <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 min-h-screen sticky top-0 p-5 gap-5">
      <div className="px-2 pt-2">
        <p className="text-[11px] font-black uppercase tracking-widest text-lime-700 dark:text-lime-400">
          TurfFlow SaaS
        </p>
        <p className="text-xl font-black text-zinc-900 dark:text-white mt-0.5">
          Turf Admin Panel
        </p>
      </div>

      {adminTurfs.length > 1 && onSelectTurf && (
        <div className="px-2">
          <label
            htmlFor="desktop-turf-switcher"
            className="block text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5"
          >
            Active Turf
          </label>
          <select
            id="desktop-turf-switcher"
            value={activeTurfId || ""}
            onChange={(e) => onSelectTurf(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-black text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            {adminTurfs.map((t) => (
              <option key={t.turfId} value={t.turfId}>
                {t.turfName} ({t.role === "turf_admin" ? "Owner" : "Sub-Admin"})
              </option>
            ))}
          </select>
        </div>
      )}

      <nav
        aria-label="Admin dashboard navigation"
        className="flex-1 space-y-1.5"
      >
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              aria-current={active ? "page" : undefined}
              className={`w-full min-h-[44px] flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-black transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                active
                  ? "bg-zinc-900 dark:bg-[#d9f99d] text-lime-300 dark:text-zinc-950 shadow-md"
                  : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70"
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
        {activeTurfSlug && isActiveTurfPublished && (
          <Link
            href={`/t/${activeTurfSlug}`}
            className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 rounded-xl bg-lime-50 dark:bg-lime-900/20 border border-lime-200 dark:border-lime-800 text-xs font-black text-lime-900 dark:text-lime-300 hover:bg-lime-100 dark:hover:bg-lime-900/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            <span>Public Page</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        )}

        <Link
          href="/onboarding"
          className="w-full min-h-[44px] flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-black text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
        >
          <PlusCircle className="w-4 h-4" aria-hidden="true" />
          <span>List Another Turf</span>
        </Link>

        <Link
          href="/"
          className="w-full min-h-[44px] flex items-center justify-center px-4 py-2 rounded-xl text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
        >
          Back to Player Home
        </Link>
      </div>
    </aside>
  );
}

/**
 * Mobile bottom navigation dock for Turf Admin & Sub-Admins.
 * Uses semantic `<nav>` and `>= 44px` tap targets with clear accessible labels.
 */
export default function AdminBottomNav({
  view,
  setView,
  allowedViews,
}: Pick<AdminNavProps, "view" | "setView" | "allowedViews">) {
  const visibleItems = allowedViews
    ? NAV_ITEMS.filter((item) => allowedViews.includes(item.id))
    : NAV_ITEMS;

  return (
    <nav
      aria-label="Mobile admin navigation"
      className="lg:hidden fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-md z-40"
    >
      <div className="bg-white/95 dark:bg-zinc-900/95 rounded-[28px] p-1.5 flex justify-between items-center gap-1 shadow-2xl border border-zinc-200 dark:border-zinc-800 backdrop-blur-md">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              title={item.label}
              aria-current={active ? "page" : undefined}
              className={`flex-1 min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-[22px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                active
                  ? "bg-zinc-900 dark:bg-[#d9f99d] text-lime-300 dark:text-zinc-950 shadow-md"
                  : "text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[10px] font-black leading-none truncate max-w-full">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
