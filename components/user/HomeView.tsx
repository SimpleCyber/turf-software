"use client";

import { Search, ChevronRight } from "lucide-react";
import CategoryCard from "./CategoryCard";
import TurfCard from "./TurfCard";
import { Category, Turf } from "@/app/types";

type HomeViewProps = {
  categories: Category[];
  turfs: Turf[];
  onOpenBooking: (sport: string) => void;
};

export default function HomeView({
  categories,
  turfs,
  onOpenBooking,
}: HomeViewProps) {
  return (
    <main className="max-w-md mx-auto px-5 pt-8 h-screen overflow-y-auto no-scrollbar pb-32">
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
        <button
          onClick={() => onOpenBooking("Football")}
          className="w-14 h-14 bg-white dark:bg-zinc-900 rounded-2xl flex items-center justify-center shadow-sm text-xl active:scale-95 transition-transform"
        >
          ⚽
        </button>
        <button
          onClick={() => onOpenBooking("Badminton")}
          className="w-14 h-14 bg-white dark:bg-zinc-900 rounded-2xl flex items-center justify-center shadow-sm text-xl active:scale-95 transition-transform"
        >
          🏸
        </button>
      </div>

      <section className="mb-8">
        <h2 className="text-xl font-bold mb-4 text-zinc-900 dark:text-zinc-100">
          Turf Categories
        </h2>
        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
          {categories.map((cat, idx) => (
            <CategoryCard
              key={idx}
              cat={cat}
              onClick={() => onOpenBooking(cat.name)}
            />
          ))}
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
          {turfs.map((turf) => (
            <TurfCard
              key={turf.id}
              turf={turf}
              onClick={() => onOpenBooking(turf.sport)}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
