"use client";

import { Home, Calendar, LayoutGrid, Settings, User } from "lucide-react";

export type AdminView = "home" | "calendar" | "courts" | "settings" | "profile";

type AdminBottomNavProps = {
  view: AdminView;
  setView: (view: AdminView) => void;
};

const NAV_ITEMS: { id: AdminView; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Dashboard", icon: Home },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "courts", label: "Grounds & Courts", icon: LayoutGrid },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "profile", label: "Profile", icon: User },
];

export function AdminSidebar({ view, setView }: AdminBottomNavProps) {
  return (
    <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col bg-white dark:bg-zinc-900 border-r border-zinc-100 dark:border-zinc-800 h-screen sticky top-0 p-5">
      <div className="px-3 py-4 mb-6">
        <p className="text-[10px] font-black uppercase tracking-widest text-lime-600 dark:text-lime-400">
          Turf Software
        </p>
        <h1 className="text-xl font-black text-zinc-900 dark:text-white mt-0.5">
          Admin Panel
        </h1>
      </div>

      <nav className="flex-1 space-y-1.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-sm font-black transition-all ${
                active
                  ? "bg-[#1e293b] text-lime-400 shadow-lg"
                  : "text-zinc-500 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-white"
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

export default function AdminBottomNav({ view, setView }: AdminBottomNavProps) {
  return (
    <div className="lg:hidden fixed bottom-8 left-1/2 -translate-x-1/2 w-[90%] sm:w-auto sm:min-w-[440px] z-40">
      <div className="bg-white dark:bg-zinc-900 rounded-[32px] p-2 flex justify-between items-center shadow-2xl border border-zinc-100 dark:border-zinc-800 backdrop-blur-md bg-opacity-90 dark:bg-opacity-90">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              title={item.label}
              className={`flex-1 flex justify-center py-4 rounded-[24px] transition-all ${
                view === item.id
                  ? "bg-[#1e293b] text-lime-400 shadow-lg scale-105"
                  : "text-zinc-400"
              }`}
            >
              <Icon className="w-6 h-6" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
