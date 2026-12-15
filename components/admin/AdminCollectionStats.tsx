"use client";

import { ShieldAlert, TrendingUp } from "lucide-react";
import type { TurfAnalyticsResponse } from "@/services/adminService";

export type CollectionPeriodMode = "daily" | "monthly" | "yearly";

interface AdminCollectionStatsProps {
  analytics: TurfAnalyticsResponse | null;
  canViewPayments: boolean;
  availableSports?: string[];
  periodMode: CollectionPeriodMode;
  anchorDate: Date;
  statsLoading?: boolean;
}

/**
 * Mobile summary card for collection & booking volume.
 * Strictly hides revenue totals when `!canViewPayments` and displays a clear
 * accessible permission notice while preserving booking counts.
 */
export default function AdminCollectionStats({
  analytics,
  canViewPayments,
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
        ? canViewPayments
          ? "Today's Collection"
          : "Today's Bookings"
        : canViewPayments
          ? "Daily Collection"
          : "Daily Bookings"
      : periodMode === "monthly"
        ? canViewPayments
          ? "Monthly Collection"
          : "Monthly Bookings"
        : canViewPayments
          ? "Yearly Collection"
          : "Yearly Bookings";

  const footballStat = analytics?.bySport?.FOOTBALL ?? { count: 0, revenue: 0 };
  const cricketStat = analytics?.bySport?.CRICKET ?? { count: 0, revenue: 0 };
  const badmintonStat = analytics?.bySport?.BADMINTON ?? {
    count: 0,
    revenue: 0,
  };
  const totalRevenue = analytics?.totalRevenue ?? 0;
  const totalBookings = analytics?.bookingCount ?? 0;

  return (
    <section className="mb-6 px-4" aria-labelledby="mobile-collection-title">
      <div className="bg-white dark:bg-zinc-900 rounded-[32px] p-5 sm:p-6 shadow-sm border border-zinc-200 dark:border-zinc-800 space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-[#d9f99d] rounded-xl flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4 text-zinc-950" aria-hidden="true" />
          </div>
          <h2
            id="mobile-collection-title"
            className="text-lg font-black text-zinc-900 dark:text-white"
          >
            {titleText}
          </h2>
        </div>

        {!canViewPayments && (
          <div
            role="note"
            className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs font-bold text-amber-900 dark:text-amber-200"
          >
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Payment &amp; revenue details require View Payments permission
            </span>
          </div>
        )}

        <div
          className={`grid gap-6 items-center transition-opacity ${
            statsLoading ? "opacity-50 animate-pulse" : ""
          }`}
        >
          {canViewPayments && (
            <div className="relative w-44 h-44 mx-auto">
              <svg
                viewBox="0 0 100 100"
                className="w-full h-full -rotate-90"
                role="img"
                aria-label={`Revenue breakdown chart totaling ₹${totalRevenue}`}
              >
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="transparent"
                  stroke="currentColor"
                  strokeWidth="12"
                  className="text-zinc-100 dark:text-zinc-800"
                />
                {(() => {
                  const denom = totalRevenue || 1;
                  const fPerc = ((footballStat.revenue ?? 0) / denom) * 100;
                  const cPerc = ((cricketStat.revenue ?? 0) / denom) * 100;
                  const bPerc = ((badmintonStat.revenue ?? 0) / denom) * 100;

                  return (
                    <>
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        fill="transparent"
                        stroke="#a3e635"
                        strokeWidth="12"
                        strokeDasharray={`${fPerc} ${Math.max(0, 100 - fPerc)}`}
                        strokeDashoffset="0"
                        pathLength="100"
                        strokeLinecap="round"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        fill="transparent"
                        stroke="#65a30d"
                        strokeWidth="12"
                        strokeDasharray={`${cPerc} ${Math.max(0, 100 - cPerc)}`}
                        strokeDashoffset={`-${fPerc}`}
                        pathLength="100"
                        strokeLinecap="round"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        fill="transparent"
                        stroke="#3f6212"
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
                <p className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                  Total Revenue
                </p>
                <p className="text-2xl font-black text-zinc-900 dark:text-white">
                  ₹{totalRevenue.toLocaleString("en-IN")}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {showFootball && (
              <BreakdownItem
                label={`Football (${footballStat.count})`}
                value={
                  canViewPayments
                    ? `₹${(footballStat.revenue ?? 0).toLocaleString("en-IN")}`
                    : `${footballStat.count} bookings`
                }
                color="bg-lime-400"
              />
            )}
            {showCricket && (
              <BreakdownItem
                label={`Cricket (${cricketStat.count})`}
                value={
                  canViewPayments
                    ? `₹${(cricketStat.revenue ?? 0).toLocaleString("en-IN")}`
                    : `${cricketStat.count} bookings`
                }
                color="bg-lime-600"
              />
            )}
            {showBadminton && (
              <BreakdownItem
                label={`Badminton (${badmintonStat.count})`}
                value={
                  canViewPayments
                    ? `₹${(badmintonStat.revenue ?? 0).toLocaleString("en-IN")}`
                    : `${badmintonStat.count} bookings`
                }
                color="bg-lime-800"
              />
            )}
            <div className="pt-3 mt-3 border-t border-zinc-200 dark:border-zinc-800 flex justify-between items-center">
              <p className="text-xs font-black text-zinc-900 dark:text-white uppercase tracking-wider">
                {canViewPayments ? "Grand Total" : "Total Bookings"}
              </p>
              <p className="text-lg font-black text-zinc-900 dark:text-white">
                {canViewPayments
                  ? `₹${totalRevenue.toLocaleString("en-IN")}`
                  : totalBookings}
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
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="flex justify-between items-center">
      <div className="flex items-center gap-2.5">
        <div className={`w-3 h-3 rounded-full ${color}`} aria-hidden="true" />
        <span className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
          {label}
        </span>
      </div>
      <span className="text-sm font-black text-zinc-900 dark:text-white">
        {value}
      </span>
    </div>
  );
}
