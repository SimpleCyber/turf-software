"use client";

import { Home as HomeIcon, Clock, User } from "lucide-react";

type BottomNavProps = {
  view: string;
  setView: (view: "home" | "history" | "profile") => void;
};

export default function BottomNav({ view, setView }: BottomNavProps) {
  const isActive = (tab: string) =>
    view === tab || (tab === "home" && view === "booking");

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-[90%] max-w-sm z-40">
      <div className="bg-white dark:bg-zinc-900 rounded-[32px] p-2 flex justify-between items-center shadow-2xl border border-zinc-100 dark:border-zinc-800">
        <button
          onClick={() => setView("home")}
          className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
            isActive("home")
              ? "bg-[#1e293b] text-lime-400 shadow-lg scale-105"
              : "text-zinc-400"
          }`}
        >
          <HomeIcon className="w-6 h-6" />
        </button>
        <button
          onClick={() => setView("history")}
          className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
            isActive("history")
              ? "bg-[#1e293b] text-lime-400 shadow-lg scale-105"
              : "text-zinc-400"
          }`}
        >
          <Clock className="w-6 h-6" />
        </button>
        <button
          onClick={() => setView("profile")}
          className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
            isActive("profile")
              ? "bg-[#1e293b] text-lime-400 shadow-lg scale-105"
              : "text-zinc-400"
          }`}
        >
          <User className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
}
