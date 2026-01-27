"use client";

import { Search } from "lucide-react";

interface AdminHeaderProps {
  onSportSelect: (sport: "Football" | "Badminton") => void;
}

export default function AdminHeader({ onSportSelect }: AdminHeaderProps) {
  return (
    <div className="flex gap-3 mb-8 items-center px-5 pt-8">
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
        <button
          onClick={() => onSportSelect("Football")}
          className="w-12 h-12 sm:w-14 sm:h-14 bg-white dark:bg-zinc-900 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-sm text-lg sm:text-xl active:scale-95 transition-transform"
        >
          ⚽
        </button>
        <button
          onClick={() => onSportSelect("Badminton")}
          className="w-12 h-12 sm:w-14 sm:h-14 bg-white dark:bg-zinc-900 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-sm text-lg sm:text-xl active:scale-95 transition-transform"
        >
          🏸
        </button>
      </div>
    </div>
  );
}
