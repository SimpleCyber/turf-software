"use client";

import { Home as HomeIcon, Clock, User } from "lucide-react";

type BottomNavProps = {
  view: "home" | "history" | "profile";
  setView: (view: "home" | "history" | "profile") => void;
};

/**
 * Mobile bottom navigation for player home, booking history, and profile views.
 * Includes semantic `<nav>`, `aria-label`s, and `min-h-[44px]` touch targets.
 */
export default function BottomNav({ view, setView }: BottomNavProps) {
  const items: {
    id: "home" | "history" | "profile";
    label: string;
    icon: typeof HomeIcon;
  }[] = [
    { id: "home", label: "Home", icon: HomeIcon },
    { id: "history", label: "My Bookings", icon: Clock },
    { id: "profile", label: "Profile", icon: User },
  ];

  return (
    <nav
      aria-label="Mobile player navigation"
      className="md:hidden fixed bottom-5 left-1/2 -translate-x-1/2 w-[92%] max-w-sm z-40"
    >
      <div className="bg-white dark:bg-zinc-900 rounded-[28px] p-1.5 flex justify-between items-center shadow-2xl border border-zinc-200 dark:border-zinc-800">
        {items.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={`flex-1 min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-2 rounded-[22px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                active
                  ? "bg-[#1e293b] text-lime-400 shadow-md"
                  : "text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="text-[10px] font-black">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
