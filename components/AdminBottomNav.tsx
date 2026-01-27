"use client";

import { Home, Calendar, User } from "lucide-react";

type AdminBottomNavProps = {
  view: "home" | "calendar" | "profile";
  setView: (view: "home" | "calendar" | "profile") => void;
};

export default function AdminBottomNav({ view, setView }: AdminBottomNavProps) {
  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-[90%] sm:w-auto sm:min-w-[400px] z-40">
      <div className="bg-white dark:bg-zinc-900 rounded-[32px] p-2 flex justify-between items-center shadow-2xl border border-zinc-100 dark:border-zinc-800 backdrop-blur-md bg-opacity-90 dark:bg-opacity-90">
        <button
          onClick={() => setView("home")}
          className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
            view === "home"
              ? "bg-[#1e293b] text-lime-400 shadow-lg scale-105"
              : "text-zinc-400"
          }`}
        >
          <Home className="w-6 h-6" />
        </button>
        <button
          onClick={() => setView("calendar")}
          className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
            view === "calendar"
              ? "bg-[#1e293b] text-lime-400 shadow-lg scale-105"
              : "text-zinc-400"
          }`}
        >
          <Calendar className="w-6 h-6" />
        </button>
        <button
          onClick={() => setView("profile")}
          className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
            view === "profile"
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
