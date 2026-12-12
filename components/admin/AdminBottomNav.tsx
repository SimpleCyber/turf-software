"use client";

import { Home, Calendar, LayoutGrid, Settings, User } from "lucide-react";

export type AdminView = "home" | "calendar" | "courts" | "settings" | "profile";

type AdminBottomNavProps = {
  view: AdminView;
  setView: (view: AdminView) => void;
};

export default function AdminBottomNav({ view, setView }: AdminBottomNavProps) {
  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-[90%] sm:w-auto sm:min-w-[440px] z-40">
      <div className="bg-white dark:bg-zinc-900 rounded-[32px] p-2 flex justify-between items-center shadow-2xl border border-zinc-100 dark:border-zinc-800 backdrop-blur-md bg-opacity-90 dark:bg-opacity-90">
        <button
          onClick={() => setView("home")}
          title="Dashboard"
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
          title="Bookings Calendar"
          className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
            view === "calendar"
              ? "bg-[#1e293b] text-lime-400 shadow-lg scale-105"
              : "text-zinc-400"
          }`}
        >
          <Calendar className="w-6 h-6" />
        </button>
        <button
          onClick={() => setView("courts")}
          title="Manage Grounds & Courts"
          className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
            view === "courts"
              ? "bg-[#1e293b] text-lime-400 shadow-lg scale-105"
              : "text-zinc-400"
          }`}
        >
          <LayoutGrid className="w-6 h-6" />
        </button>
        <button
          onClick={() => setView("settings")}
          title="Settings"
          className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
            view === "settings"
              ? "bg-[#1e293b] text-lime-400 shadow-lg scale-105"
              : "text-zinc-400"
          }`}
        >
          <Settings className="w-6 h-6" />
        </button>
        <button
          onClick={() => setView("profile")}
          title="Profile"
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
