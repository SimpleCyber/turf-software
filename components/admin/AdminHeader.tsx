"use client";

import { Calendar, ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { AdminTurfAccess } from "@/contexts/AuthContext";
import type { CollectionPeriodMode } from "./AdminCollectionStats";

const SPORT_META: Record<string, { label: string; emoji: string }> = {
  FOOTBALL: { label: "Football", emoji: "⚽" },
  CRICKET: { label: "Cricket", emoji: "🏏" },
  BADMINTON: { label: "Badminton", emoji: "🏸" },
};

interface AdminHeaderProps {
  onSportSelect: (sport: string) => void;
  availableSports?: string[];
  loading?: boolean;
  pendingCounts?: {
    football: number;
    cricket?: number;
    badminton: number;
  };
  periodMode: CollectionPeriodMode;
  setPeriodMode: (mode: CollectionPeriodMode) => void;
  anchorDate: Date;
  setAnchorDate: (date: Date) => void;
  searchQuery?: string;
  setSearchQuery?: (q: string) => void;
  adminTurfs?: AdminTurfAccess[];
  activeTurfId?: string;
  onSelectTurf?: (turfId: string) => void;
  canViewBookings?: boolean;
}

/**
 * Mobile & compact-viewport Admin header bar.
 * Includes multi-turf switcher (when managing >1 turf), search input,
 * sport calendar shortcuts, and period navigation (`Today`, `Monthly`, `Yearly`).
 */
export default function AdminHeader({
  onSportSelect,
  availableSports = [],
  loading = false,
  pendingCounts,
  periodMode,
  setPeriodMode,
  anchorDate,
  setAnchorDate,
  searchQuery = "",
  setSearchQuery,
  adminTurfs = [],
  activeTurfId,
  onSelectTurf,
  canViewBookings = true,
}: AdminHeaderProps) {
  const getPendingCount = (sportUpper: string) => {
    if (!pendingCounts) return 0;
    if (sportUpper === "FOOTBALL") return pendingCounts.football;
    if (sportUpper === "CRICKET") {
      return pendingCounts.cricket ?? pendingCounts.football;
    }
    if (sportUpper === "BADMINTON") return pendingCounts.badminton;
    return 0;
  };

  const now = new Date();
  const isCurrentPeriod =
    periodMode === "daily"
      ? anchorDate.toDateString() === now.toDateString()
      : periodMode === "monthly"
        ? anchorDate.getFullYear() === now.getFullYear() &&
          anchorDate.getMonth() === now.getMonth()
        : anchorDate.getFullYear() === now.getFullYear();

  const shiftPeriod = (delta: number) => {
    const next = new Date(anchorDate);
    if (periodMode === "daily") next.setDate(next.getDate() + delta);
    else if (periodMode === "monthly") next.setMonth(next.getMonth() + delta);
    else next.setFullYear(next.getFullYear() + delta);
    setAnchorDate(next);
  };

  const formatPeriodLabel = () => {
    if (periodMode === "daily") {
      if (anchorDate.toDateString() === now.toDateString()) {
        return `Today, ${anchorDate.toLocaleDateString("en-US", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}`;
      }
      return anchorDate.toLocaleDateString("en-US", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    }
    if (periodMode === "monthly") {
      return anchorDate.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });
    }
    return anchorDate.getFullYear().toString();
  };

  return (
    <div className="lg:hidden px-4 pt-5 mb-5 space-y-3">
      {adminTurfs.length > 1 && onSelectTurf && (
        <div>
          <label
            htmlFor="mobile-turf-switcher"
            className="block text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1"
          >
            Switch Turf
          </label>
          <select
            id="mobile-turf-switcher"
            value={activeTurfId || ""}
            onChange={(e) => onSelectTurf(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-black text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            {adminTurfs.map((t) => (
              <option key={t.turfId} value={t.turfId}>
                {t.turfName} ({t.role === "turf_admin" ? "Owner" : "Sub-Admin"})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Search bar + Sport icons */}
      <div className="flex gap-2.5 items-center">
        <div className="relative flex-1 min-w-0">
          <label htmlFor="admin-booking-search" className="sr-only">
            Search bookings by customer name, phone, or sport
          </label>
          <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
            <div className="w-8 h-8 bg-[#d9f99d] rounded-full flex items-center justify-center">
              <Search className="w-4 h-4 text-zinc-950" aria-hidden="true" />
            </div>
          </div>
          <input
            id="admin-booking-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery?.(e.target.value)}
            placeholder="Search bookings or customers"
            className="w-full min-h-[48px] bg-white dark:bg-zinc-900 rounded-full py-3 pl-13 pr-4 shadow-sm border border-zinc-200 dark:border-zinc-800 focus:ring-2 focus:ring-lime-600 outline-none text-xs sm:text-sm font-medium text-zinc-900 dark:text-white"
          />
        </div>

        {canViewBookings && (
          <div className="flex gap-2 shrink-0">
            {loading ? (
              <>
                <div className="w-11 h-11 bg-zinc-200 dark:bg-zinc-800 rounded-xl animate-pulse" />
                <div className="w-11 h-11 bg-zinc-200 dark:bg-zinc-800 rounded-xl animate-pulse" />
              </>
            ) : (
              availableSports.map((sport) => {
                const upper = sport.toUpperCase();
                const meta = SPORT_META[upper];
                if (!meta) return null;
                const pending = getPendingCount(upper);
                return (
                  <button
                    key={upper}
                    type="button"
                    onClick={() => onSportSelect(meta.label)}
                    aria-label={`Open ${meta.label} schedule${pending > 0 ? ` (${pending} pending)` : ""}`}
                    className="min-w-[44px] min-h-[44px] w-11 h-11 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl flex items-center justify-center shadow-sm text-lg active:scale-95 transition-transform relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                  >
                    <span aria-hidden="true">{meta.emoji}</span>
                    {pending > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-600 text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white dark:border-zinc-950">
                        {pending}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Today / Monthly / Yearly Switcher + Calendar Navigation */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-2 shadow-sm border border-zinc-200 dark:border-zinc-800 space-y-2">
        <div
          role="group"
          aria-label="Analytics time range"
          className="flex gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl"
        >
          {(["daily", "monthly", "yearly"] as CollectionPeriodMode[]).map(
            (mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={periodMode === mode}
                onClick={() => setPeriodMode(mode)}
                className={`flex-1 min-h-[40px] py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                  periodMode === mode
                    ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-sm"
                    : "text-zinc-600 dark:text-zinc-300"
                }`}
              >
                {mode === "daily"
                  ? "Today"
                  : mode === "monthly"
                    ? "Monthly"
                    : "Yearly"}
              </button>
            ),
          )}
        </div>

        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => shiftPeriod(-1)}
            aria-label="Previous period"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1.5">
            <Calendar
              className="w-4 h-4 text-lime-700 dark:text-lime-400"
              aria-hidden="true"
            />
            <span className="text-xs font-black text-zinc-900 dark:text-white">
              {formatPeriodLabel()}
            </span>
            {!isCurrentPeriod && (
              <button
                type="button"
                onClick={() => setAnchorDate(new Date())}
                className="ml-1 min-h-[32px] px-2.5 py-0.5 rounded-lg bg-[#d9f99d] text-zinc-950 text-[11px] font-black uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
              >
                Current
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => shiftPeriod(1)}
            aria-label="Next period"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
