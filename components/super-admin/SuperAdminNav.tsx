"use client";

import {
  Building2,
  Clock,
  LayoutDashboard,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";

export type SuperAdminTab =
  | "overview"
  | "turfs"
  | "trials"
  | "users"
  | "profile";

interface SuperAdminNavProps {
  activeTab: SuperAdminTab;
  onChangeTab: (tab: SuperAdminTab) => void;
}

const NAV_ITEMS: {
  id: SuperAdminTab;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "turfs", label: "Turfs", icon: Building2 },
  { id: "trials", label: "Trials", icon: Clock },
  { id: "users", label: "Users", icon: Users },
  { id: "profile", label: "Profile", icon: User },
];

/**
 * Responsive navigation for Super Admin matching the Admin & User app shells:
 * - Desktop (`lg+`): Fixed left sidebar.
 * - Mobile (`< lg`): Floating bottom navigation bar.
 */
export default function SuperAdminNav({
  activeTab,
  onChangeTab,
}: SuperAdminNavProps) {
  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        aria-label="Super Admin Navigation"
        className="hidden lg:flex w-64 shrink-0 flex-col bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 p-5 justify-between min-h-screen sticky top-0"
      >
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <div className="w-10 h-10 rounded-2xl bg-[#d9f99d] flex items-center justify-center shrink-0">
              <ShieldCheck
                className="w-5 h-5 text-zinc-950"
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-zinc-900 dark:text-white truncate">
                Super Admin
              </p>
              <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 truncate">
                Platform Inspector
              </p>
            </div>
          </div>

          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`w-full px-3.5 py-3 rounded-2xl flex items-center gap-3 text-sm font-black transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                    active
                      ? "bg-[#d9f99d] text-zinc-950 shadow-sm"
                      : "text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="px-3 py-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
          Read-only Inspector Mode
        </div>
      </aside>

      {/* Mobile Floating Bottom Bar */}
      <nav
        aria-label="Super Admin Mobile Navigation"
        className="lg:hidden fixed bottom-4 left-3 right-3 z-40 max-w-md mx-auto bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200 dark:border-zinc-800 rounded-[26px] p-1.5 shadow-xl grid grid-cols-5 gap-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              aria-current={active ? "page" : undefined}
              className={`min-h-[48px] rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                active
                  ? "bg-zinc-900 dark:bg-zinc-800 text-lime-400"
                  : "text-zinc-500 dark:text-zinc-400"
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
