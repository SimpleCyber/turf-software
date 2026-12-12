"use client";

import { Search, ChevronLeft, ChevronRight, Calendar } from "lucide-react";
import { CollectionPeriodMode } from "./AdminCollectionStats";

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
}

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
}: AdminHeaderProps) {
  const getPendingCount = (sportUpper: string) => {
    if (!pendingCounts) return 0;
    if (sportUpper === "FOOTBALL") return pendingCounts.football;
    if (sportUpper === "CRICKET")
      return pendingCounts.cricket ?? pendingCounts.football;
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
    <div className="lg:hidden px-5 pt-8 mb-6 space-y-3">
      {/* Search bar + Sport icons */}
      <div className="flex gap-3 items-center">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <div className="w-8 h-8 bg-[#d9f99d] rounded-full flex items-center justify-center">
              <Search className="w-4 h-4 text-black" />
            </div>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery?.(e.target.value)}
            placeholder="Search bookings or users"
            className="w-full bg-white dark:bg-zinc-900 rounded-full py-4 pl-14 sm:pl-16 pr-4 sm:pr-6 shadow-sm border-none focus:ring-2 focus:ring-[#d9f99d] outline-none text-xs sm:text-sm"
          />
        </div>
        <div className="flex gap-2 sm:gap-3 shrink-0">
          {loading ? (
            <>
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-zinc-200 dark:bg-zinc-800 rounded-xl sm:rounded-2xl animate-pulse" />
              <div className="w-12 h-12 sm:w-14 sm:h-14 bg-zinc-200 dark:bg-zinc-800 rounded-xl sm:rounded-2xl animate-pulse" />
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
                  onClick={() => onSportSelect(meta.label)}
                  title={meta.label}
                  className="w-12 h-12 sm:w-14 sm:h-14 bg-white dark:bg-zinc-900 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-sm text-lg sm:text-xl active:scale-95 transition-transform relative"
                >
                  {meta.emoji}
                  {pending > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 w-5 h-5 sm:w-6 sm:h-6 bg-red-500 text-white text-[10px] sm:text-xs font-black rounded-full flex items-center justify-center border-2 border-white dark:border-zinc-950 animate-pulse">
                      {pending}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Today / Monthly / Yearly Switcher + Calendar Navigation */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl p-2 shadow-sm border border-zinc-100 dark:border-zinc-800 space-y-2">
        <div className="flex gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl">
          {(["daily", "monthly", "yearly"] as CollectionPeriodMode[]).map(
            (mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPeriodMode(mode)}
                className={`flex-1 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all ${
                  periodMode === mode
                    ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-sm"
                    : "text-zinc-400"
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
            title="Previous"
            className="w-8 h-8 rounded-xl bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 active:scale-95 transition-transform"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400" />
            <span className="text-xs font-black text-zinc-900 dark:text-white">
              {formatPeriodLabel()}
            </span>
            {!isCurrentPeriod && (
              <button
                type="button"
                onClick={() => setAnchorDate(new Date())}
                className="ml-1 px-2 py-0.5 rounded-lg bg-[#d9f99d] text-black text-[10px] font-black uppercase"
              >
                Current
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => shiftPeriod(1)}
            title="Next"
            className="w-8 h-8 rounded-xl bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 active:scale-95 transition-transform"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
