"use client";

import { Search } from "lucide-react";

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
}

export default function AdminHeader({
  onSportSelect,
  availableSports = [],
  loading = false,
  pendingCounts,
}: AdminHeaderProps) {
  const getPendingCount = (sportUpper: string) => {
    if (!pendingCounts) return 0;
    if (sportUpper === "FOOTBALL") return pendingCounts.football;
    if (sportUpper === "CRICKET")
      return pendingCounts.cricket ?? pendingCounts.football;
    if (sportUpper === "BADMINTON") return pendingCounts.badminton;
    return 0;
  };

  return (
    <div className="flex lg:hidden gap-3 mb-8 items-center px-5 pt-8">
      <div className="relative flex-1">
        <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
          <div className="w-8 h-8 bg-[#d9f99d] rounded-full flex items-center justify-center">
            <Search className="w-4 h-4 text-black" />
          </div>
        </div>
        <input
          type="text"
          placeholder="Search turf"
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
  );
}
