"use client";

import { TrendingUp } from "lucide-react";

export type CollectionPeriodMode = "daily" | "monthly" | "yearly";

interface Stats {
  football: number;
  cricket: number;
  badminton: number;
  total: number;
}

interface AdminCollectionStatsProps {
  stats: Stats;
  availableSports?: string[];
  periodMode: CollectionPeriodMode;
  anchorDate: Date;
  statsLoading?: boolean;
}

export default function AdminCollectionStats({
  stats,
  availableSports = ["FOOTBALL", "CRICKET", "BADMINTON"],
  periodMode,
  anchorDate,
  statsLoading = false,
}: AdminCollectionStatsProps) {
  const showFootball = availableSports.includes("FOOTBALL");
  const showCricket = availableSports.includes("CRICKET");
  const showBadminton = availableSports.includes("BADMINTON");

  const now = new Date();
  const isCurrentPeriod =
    periodMode === "daily"
      ? anchorDate.toDateString() === now.toDateString()
      : periodMode === "monthly"
        ? anchorDate.getFullYear() === now.getFullYear() &&
          anchorDate.getMonth() === now.getMonth()
        : anchorDate.getFullYear() === now.getFullYear();

  const titleText =
    periodMode === "daily"
      ? isCurrentPeriod
        ? "Today's Collection"
        : "Daily Collection"
      : periodMode === "monthly"
        ? "Monthly Collection"
        : "Yearly Collection";

  return (
    <section className="mb-8 px-5">
      <div className="bg-white dark:bg-zinc-900 rounded-[40px] p-6 sm:p-8 shadow-sm border border-zinc-100 dark:border-zinc-800">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-8 h-8 bg-[#d9f99d] rounded-xl flex items-center justify-center">
            <TrendingUp className="w-4 h-4 text-black" />
          </div>
          <h2 className="text-xl font-black text-zinc-900 dark:text-white">
            {titleText}
          </h2>
        </div>

        <div
          className={`grid lg:grid-cols-2 gap-8 items-center transition-opacity ${
            statsLoading ? "opacity-50 animate-pulse" : ""
          }`}
        >
          {/* Pie Chart */}
          <div className="relative w-48 h-48 sm:w-56 sm:h-56 mx-auto">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              {/* Background Circle */}
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="transparent"
                stroke="currentColor"
                strokeWidth="12"
                className="text-zinc-50 dark:text-zinc-800"
              />

              {/* Segment Calculation Helpers */}
              {(() => {
                const total = stats.total || 1;
                const fPerc = (stats.football / total) * 100;
                const cPerc = (stats.cricket / total) * 100;
                const bPerc = (stats.badminton / total) * 100;

                return (
                  <>
                    {/* Football */}
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="transparent"
                      stroke="#d9f99d"
                      strokeWidth="12"
                      strokeDasharray={`${fPerc} ${Math.max(0, 100 - fPerc)}`}
                      strokeDashoffset="0"
                      pathLength="100"
                      strokeLinecap="round"
                    />
                    {/* Cricket */}
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="transparent"
                      stroke="#bef264"
                      strokeWidth="12"
                      strokeDasharray={`${cPerc} ${Math.max(0, 100 - cPerc)}`}
                      strokeDashoffset={`-${fPerc}`}
                      pathLength="100"
                      strokeLinecap="round"
                    />
                    {/* Badminton */}
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="transparent"
                      stroke="#84cc16"
                      strokeWidth="12"
                      strokeDasharray={`${bPerc} ${Math.max(0, 100 - bPerc)}`}
                      strokeDashoffset={`-${fPerc + cPerc}`}
                      pathLength="100"
                      strokeLinecap="round"
                    />
                  </>
                );
              })()}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">
                Total REVENUE
              </p>
              <p className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white">
                ₹{stats.total}
              </p>
            </div>
          </div>

          {/* Breakdown List */}
          <div className="space-y-4">
            {showFootball && (
              <BreakdownItem
                label="Football"
                amount={stats.football}
                color="bg-[#d9f99d]"
              />
            )}
            {showCricket && (
              <BreakdownItem
                label="Cricket"
                amount={stats.cricket}
                color="bg-[#bef264]"
              />
            )}
            {showBadminton && (
              <BreakdownItem
                label="Badminton"
                amount={stats.badminton}
                color="bg-[#84cc16]"
              />
            )}
            <div className="pt-4 mt-4 border-t border-zinc-100 dark:border-zinc-800 flex justify-between items-center">
              <p className="text-xs font-black text-zinc-900 dark:text-white uppercase tracking-widest">
                Grand Total
              </p>
              <p className="text-xl font-black text-zinc-900 dark:text-white">
                ₹{stats.total}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function BreakdownItem({
  label,
  amount,
  color,
}: {
  label: string;
  amount: number;
  color: string;
}) {
  return (
    <div className="flex justify-between items-center transition-all hover:translate-x-1">
      <div className="flex items-center gap-3">
        <div className={`w-3 h-3 rounded-full ${color} shadow-sm`} />
        <span className="text-sm font-bold text-zinc-500 dark:text-zinc-400">
          {label}
        </span>
      </div>
      <span className="text-sm font-black text-zinc-900 dark:text-white">
        ₹{amount}
      </span>
    </div>
  );
}
