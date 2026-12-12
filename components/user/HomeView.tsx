"use client";

import { Search, ChevronRight } from "lucide-react";
import CategoryCard from "./CategoryCard";
import TurfCard from "./TurfCard";
import { Category, Turf } from "@/app/types";

type HomeViewProps = {
  categories: Category[];
  turfs: Turf[];
  availableSports?: string[];
  loading?: boolean;
  onOpenBooking: (sport: string) => void;
};

const SPORT_EMOJI: Record<string, { label: string; emoji: string }> = {
  FOOTBALL: { label: "Football", emoji: "⚽" },
  CRICKET: { label: "Cricket", emoji: "🏏" },
  BADMINTON: { label: "Badminton", emoji: "🏸" },
};

export default function HomeView({
  categories,
  turfs,
  availableSports = [],
  loading = false,
  onOpenBooking,
}: HomeViewProps) {
  return (
    <main className="max-w-md mx-auto px-5 pt-8 h-screen overflow-y-auto no-scrollbar pb-32">
      <h1 className="sr-only">
        Satav Turf & Mahi Turf - Best Football, Cricket, and Badminton Turf
        Booking in Wagholi, Pune
      </h1>

      <div className="flex gap-3 mb-8">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <div className="w-8 h-8 bg-[#d9f99d] rounded-full flex items-center justify-center">
              <Search className="w-4 h-4 text-black" />
            </div>
          </div>
          <input
            type="text"
            placeholder="Search turf"
            className="w-full bg-white dark:bg-zinc-900 rounded-full py-4 pl-16 pr-6 shadow-sm border-none focus:ring-2 focus:ring-[#d9f99d] outline-none text-sm"
          />
        </div>
        {loading ? (
          <>
            <div className="w-14 h-14 bg-zinc-200 dark:bg-zinc-800 rounded-2xl animate-pulse shrink-0" />
            <div className="w-14 h-14 bg-zinc-200 dark:bg-zinc-800 rounded-2xl animate-pulse shrink-0" />
          </>
        ) : (
          availableSports.map((s) => {
            const meta = SPORT_EMOJI[s.toUpperCase()];
            if (!meta) return null;
            return (
              <button
                key={s}
                onClick={() => onOpenBooking(meta.label)}
                title={meta.label}
                className="w-14 h-14 bg-white dark:bg-zinc-900 rounded-2xl flex items-center justify-center shadow-sm text-xl active:scale-95 transition-transform"
              >
                {meta.emoji}
              </button>
            );
          })
        )}
      </div>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-4 text-zinc-900 dark:text-zinc-100">
          Turf Categories
        </h2>
        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
          {loading ? (
            [1, 2, 3].map((i) => (
              <div
                key={i}
                className="w-28 h-28 rounded-3xl bg-zinc-200 dark:bg-zinc-800 animate-pulse shrink-0"
              />
            ))
          ) : categories.length === 0 ? (
            <p className="text-xs font-bold text-zinc-400 py-4">
              No active sports configured yet.
            </p>
          ) : (
            categories.map((cat, idx) => (
              <CategoryCard
                key={idx}
                cat={cat}
                onClick={() => onOpenBooking(cat.name)}
              />
            ))
          )}
        </div>
      </section>

      <section className="mb-8">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Book the slots now
          </h2>
          <button className="text-sm font-medium text-zinc-500 flex items-center gap-1">
            View All <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div className="flex gap-5 overflow-x-auto no-scrollbar pb-4">
          {loading ? (
            [1, 2].map((i) => (
              <div
                key={i}
                className="w-72 h-64 rounded-[32px] bg-zinc-200 dark:bg-zinc-800 animate-pulse shrink-0"
              />
            ))
          ) : turfs.length === 0 ? (
            <p className="text-xs font-bold text-zinc-400 py-4">
              No grounds or courts available right now.
            </p>
          ) : (
            turfs.map((turf) => (
              <TurfCard
                key={turf.id}
                turf={turf}
                onClick={() => onOpenBooking(turf.sport)}
              />
            ))
          )}
        </div>
      </section>
    </main>
  );
}
