"use client";

import { useMemo } from "react";
import { BarChart3, CheckCircle2, Clock, ShieldAlert, Wallet } from "lucide-react";
import type { Booking } from "@/app/types";
import { formatTime } from "@/lib/whatsappUtils";
import type { TurfAnalyticsResponse } from "@/services/adminService";

interface AdminMobileAnalyticsProps {
  analytics: TurfAnalyticsResponse | null;
  canViewPayments: boolean;
  canViewAnalytics: boolean;
  statsLoading?: boolean;
}

/**
 * Mobile booking list component for the selected day/search filter.
 * Hides rupee amounts whenever `!canViewPayments`.
 */
export function AdminMobileBookingHistory({
  bookings,
  canViewPayments,
  onBookingClick,
}: {
  bookings: Booking[];
  canViewPayments: boolean;
  onBookingClick?: (booking: Booking) => void;
}) {
  const grouped = bookings.reduce(
    (acc, b) => {
      const d = b.date || "Unknown";
      if (!acc[d]) acc[d] = [];
      acc[d].push(b);
      return acc;
    },
    {} as Record<string, Booking[]>,
  );
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  return (
    <section aria-labelledby="mobile-bookings-heading" className="px-4 mb-6">
      <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-200 dark:border-zinc-800 shadow-sm">
        <h3
          id="mobile-bookings-heading"
          className="text-xs font-black uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-3"
        >
          Day Bookings ({bookings.length})
        </h3>
        {sortedDates.length === 0 ? (
          <p className="text-xs text-zinc-600 dark:text-zinc-300 text-center py-4 font-bold">
            No bookings match this filter.
          </p>
        ) : (
          <div className="max-h-72 overflow-y-auto no-scrollbar space-y-4">
            {sortedDates.map((dateStr) => {
              const dayList = grouped[dateStr].sort(
                (a, b) => (b.startTime ?? 0) - (a.startTime ?? 0),
              );
              const dateLabel =
                dateStr !== "Unknown"
                  ? new Date(`${dateStr}T00:00:00`).toLocaleDateString(
                      "en-US",
                      {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      },
                    )
                  : dateStr;
              return (
                <div key={dateStr}>
                  <p className="text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-1.5">
                    {dateLabel} ({dayList.length})
                  </p>
                  <div className="space-y-2">
                    {dayList.map((b) => {
                      const isCancelled =
                        b.status === "CANCELLED" || b.status === "NO_SHOW";
                      const isPending = b.status === "PAYMENT_SUBMITTED";
                      const isDue =
                        b.status === "CONFIRMED" && !b.isRemainingPaid;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onBookingClick?.(b)}
                          className="w-full min-h-[56px] text-left p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-black text-zinc-900 dark:text-white truncate">
                              {b.userName || "Customer"} • {b.sport}
                            </p>
                            <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                              {formatTime(b.startTime)} – {formatTime(b.endTime)}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            {canViewPayments && (
                              <p className="text-xs font-black text-zinc-900 dark:text-white">
                                ₹{Number(b.totalAmount || b.amount || 0)}
                              </p>
                            )}
                            <span
                              className={`inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                                isCancelled
                                  ? "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300"
                                  : isPending
                                    ? "bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300"
                                    : isDue
                                      ? "bg-amber-100 dark:bg-amber-900/30 text-amber-900 dark:text-amber-300"
                                      : "bg-lime-100 dark:bg-lime-900/30 text-lime-900 dark:text-lime-300"
                              }`}
                            >
                              {isCancelled
                                ? b.status
                                : isPending
                                  ? "Pending"
                                  : isDue
                                    ? "Due"
                                    : "Confirmed"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Mobile analytics trend & payment summary cards.
 * Uses bounded `TurfAnalyticsResponse` and strictly gates revenue behind `canViewPayments`.
 */
export default function AdminMobileAnalytics({
  analytics,
  canViewPayments,
  canViewAnalytics,
  statsLoading = false,
}: AdminMobileAnalyticsProps) {
  const timeSeries = useMemo(() => {
    const series = analytics?.dailySeries ?? [];
    if (series.length === 0) return [];
    return series.map((pt, idx) => ({
      label:
        idx === 0 || idx === series.length - 1 ? pt.date.slice(5) : "",
      value: canViewPayments ? (pt.totalRevenue ?? 0) : pt.bookingCount,
    }));
  }, [analytics, canViewPayments]);

  if (!canViewAnalytics) {
    return (
      <div className="px-4 mb-6">
        <div
          role="note"
          className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-2.5 text-xs font-bold text-zinc-700 dark:text-zinc-300"
        >
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
          <span>Analytics require View Analytics permission.</span>
        </div>
      </div>
    );
  }

  const bookingCount = analytics?.bookingCount ?? 0;
  const totalRevenue = analytics?.totalRevenue ?? 0;
  const collectedPaid = analytics?.collectedPaid ?? 0;
  const remainingDue = analytics?.remainingDue ?? 0;
  const pendingReview = analytics?.pendingReview ?? 0;
  const avgPerBooking =
    bookingCount > 0 ? Math.round(totalRevenue / bookingCount) : 0;

  const maxVal = Math.max(1, ...timeSeries.map((p) => p.value));
  const w = 320;
  const h = 110;
  const px = 12;
  const py = 12;
  const pw = w - px * 2;
  const ph = h - py * 2;
  const pts = timeSeries.map((pt, i) => ({
    x:
      timeSeries.length <= 1
        ? px + pw / 2
        : px + (i / (timeSeries.length - 1)) * pw,
    y: py + ph - (pt.value / maxVal) * ph,
    label: pt.label,
  }));
  const poly = pts.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div
      className={`px-4 space-y-4 mb-8 transition-opacity ${statsLoading ? "opacity-50 animate-pulse" : ""}`}
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
              {canViewPayments ? "Avg / Booking" : "Bookings"}
            </span>
            <BarChart3 className="w-4 h-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
          </div>
          <p className="text-lg font-black text-zinc-900 dark:text-white">
            {canViewPayments ? `₹${avgPerBooking}` : bookingCount}
          </p>
          <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
            {bookingCount} total slots
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
              Range
            </span>
          </div>
          <p className="text-xs font-black text-zinc-900 dark:text-white">
            {analytics?.startDate || "—"}
          </p>
          <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
            to {analytics?.endDate || "—"}
          </p>
        </div>
      </div>

      {canViewPayments && (
        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
              Payment Status
            </span>
            <Wallet className="w-4 h-4 text-lime-700 dark:text-lime-400" aria-hidden="true" />
          </div>
          {(() => {
            const denom = collectedPaid + remainingDue + pendingReview || 1;
            return (
              <div className="h-2.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden flex mb-3">
                <div
                  className="bg-lime-600 h-full"
                  style={{ width: `${(collectedPaid / denom) * 100}%` }}
                />
                <div
                  className="bg-amber-400 h-full"
                  style={{ width: `${(remainingDue / denom) * 100}%` }}
                />
                <div
                  className="bg-orange-500 h-full"
                  style={{ width: `${(pendingReview / denom) * 100}%` }}
                />
              </div>
            );
          })()}
          <div className="flex flex-wrap justify-between gap-2 text-xs font-bold">
            <span className="flex items-center gap-1 text-lime-800 dark:text-lime-400">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> ₹{collectedPaid}
            </span>
            <span className="flex items-center gap-1 text-amber-800 dark:text-amber-300">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" /> Due ₹{remainingDue}
            </span>
            <span className="text-orange-800 dark:text-orange-300">
              Pend ₹{pendingReview}
            </span>
          </div>
        </div>
      )}

      {pts.length > 0 && (
        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <p className="text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-2">
            {canViewPayments ? "Revenue Trend" : "Booking Volume Trend"}
          </p>
          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="w-full h-28 overflow-visible"
            role="img"
            aria-label={canViewPayments ? "Mobile revenue trend" : "Mobile booking volume trend"}
          >
            {poly && (
              <polyline
                fill="none"
                stroke="#65a30d"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={poly}
              />
            )}
            {pts.map((p, i) => (
              <g key={i}>
                {p.label && (
                  <text
                    x={p.x}
                    y={h - 1}
                    textAnchor="middle"
                    className="fill-zinc-600 dark:fill-zinc-300 text-[9px] font-bold"
                  >
                    {p.label}
                  </text>
                )}
              </g>
            ))}
          </svg>
        </div>
      )}
    </div>
  );
}
