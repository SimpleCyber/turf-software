"use client";

import { useMemo, useState } from "react";
import { Users, Wallet, BarChart3, Search, CheckCircle2, Clock } from "lucide-react";
import { CollectionPeriodMode } from "./AdminCollectionStats";
import {
  AnalyticsBooking,
  RegisteredUserSummary,
} from "./AdminDesktopAnalytics";
import { formatTime } from "@/lib/whatsappUtils";

interface AdminMobileAnalyticsProps {
  bookings: AnalyticsBooking[];
  historyBookings?: AnalyticsBooking[];
  registeredUsers: RegisteredUserSummary[];
  periodMode: CollectionPeriodMode;
  anchorDate: Date;
  statsLoading?: boolean;
  onBookingClick?: (booking: any) => void;
}

export function AdminMobileBookingHistory({
  historyBookings,
  onBookingClick,
}: {
  historyBookings: AnalyticsBooking[];
  onBookingClick?: (booking: any) => void;
}) {
  const grouped = historyBookings.reduce(
    (acc, b) => {
      const d =
        b.date ||
        (b.startTimeMs
          ? new Date(b.startTimeMs).toISOString().slice(0, 10)
          : "Unknown");
      if (!acc[d]) acc[d] = [];
      acc[d].push(b);
      return acc;
    },
    {} as Record<string, AnalyticsBooking[]>,
  );
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  return (
    <div className="px-5 mb-6">
      <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-100 dark:border-zinc-800 shadow-sm">
        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-3">
          Booking History ({historyBookings.length})
        </p>
        {sortedDates.length === 0 ? (
          <p className="text-xs text-zinc-400 text-center py-4 font-bold">
            No bookings in this period.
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
                  <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-1.5">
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
                          className="w-full text-left p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2 active:scale-[0.98] transition-transform"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-black text-zinc-900 dark:text-white truncate">
                              {b.userName || "User"} • {b.sport}
                            </p>
                            <p className="text-[10px] font-bold text-zinc-400">
                              {b.startTime !== undefined &&
                              b.endTime !== undefined
                                ? `${formatTime(b.startTime)} – ${formatTime(b.endTime)}`
                                : "—"}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-xs font-black text-zinc-900 dark:text-white">
                              ₹{Number(b.totalAmount || b.amount || 0)}
                            </p>
                            <span
                              className={`inline-block text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full ${
                                isCancelled
                                  ? "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400"
                                  : isPending
                                    ? "bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400"
                                    : isDue
                                      ? "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400"
                                      : "bg-lime-100 dark:bg-lime-900/30 text-lime-700 dark:text-lime-400"
                              }`}
                            >
                              {isCancelled
                                ? b.status
                                : isPending
                                  ? "Pending"
                                  : isDue
                                    ? "Due"
                                    : "Paid"}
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
    </div>
  );
}

export default function AdminMobileAnalytics({
  bookings,
  registeredUsers,
  periodMode,
  anchorDate,
  statsLoading = false,
}: AdminMobileAnalyticsProps) {
  const [search, setSearch] = useState("");

  const metrics = useMemo(() => {
    let totalRevenue = 0;
    let collectedPaid = 0;
    let remainingDue = 0;
    let pendingReview = 0;
    const uniqueVisitors = new Set<string>();

    bookings.forEach((b) => {
      const total = Number(b.totalAmount || b.amount || 0);
      const advance = Number(b.reservationFee || 0);
      const remaining =
        b.remainingAmount !== undefined
          ? Number(b.remainingAmount)
          : Math.max(0, total - advance);

      totalRevenue += total;
      if (b.userId) uniqueVisitors.add(b.userId);
      else if (b.userPhone) uniqueVisitors.add(b.userPhone);

      if (b.status === "PAYMENT_SUBMITTED") {
        pendingReview += total;
      } else if (b.status === "CONFIRMED") {
        if (b.isRemainingPaid) collectedPaid += total;
        else {
          collectedPaid += advance;
          remainingDue += remaining;
        }
      } else {
        collectedPaid += total;
      }
    });

    const days =
      periodMode === "daily"
        ? 1
        : periodMode === "monthly"
          ? new Date(
              anchorDate.getFullYear(),
              anchorDate.getMonth() + 1,
              0,
            ).getDate()
          : 365;

    return {
      avgPerBooking:
        bookings.length > 0 ? Math.round(totalRevenue / bookings.length) : 0,
      avgDaily: Math.round(totalRevenue / days),
      collectedPaid,
      remainingDue,
      pendingReview,
      uniqueVisitorsCount: uniqueVisitors.size,
      totalRegisteredUsers: registeredUsers.filter((u) => u.role !== "admin")
        .length,
    };
  }, [bookings, registeredUsers, periodMode, anchorDate]);

  const timeSeries = useMemo(() => {
    if (periodMode === "daily") {
      const buckets = Array.from({ length: 24 }, (_, h) => ({
        label: h % 6 === 0 ? `${h}h` : "",
        value: 0,
      }));
      bookings.forEach((b) => {
        if (!b.startTimeMs) return;
        const h = new Date(b.startTimeMs).getHours();
        if (buckets[h]) buckets[h].value += Number(b.totalAmount || b.amount || 0);
      });
      return buckets;
    }
    if (periodMode === "monthly") {
      const days = new Date(
        anchorDate.getFullYear(),
        anchorDate.getMonth() + 1,
        0,
      ).getDate();
      const buckets = Array.from({ length: days }, (_, i) => ({
        label: (i + 1) % 7 === 1 ? `${i + 1}` : "",
        value: 0,
      }));
      bookings.forEach((b) => {
        if (!b.startTimeMs) return;
        const d = new Date(b.startTimeMs).getDate() - 1;
        if (buckets[d]) buckets[d].value += Number(b.totalAmount || b.amount || 0);
      });
      return buckets;
    }
    const months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
    const buckets = months.map((m) => ({ label: m, value: 0 }));
    bookings.forEach((b) => {
      if (!b.startTimeMs) return;
      const m = new Date(b.startTimeMs).getMonth();
      if (buckets[m]) buckets[m].value += Number(b.totalAmount || b.amount || 0);
    });
    return buckets;
  }, [bookings, periodMode, anchorDate]);

  const visitorRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        contact: string;
        bookings: number;
        paid: number;
        remaining: number;
      }
    >();

    registeredUsers.forEach((u) => {
      if (u.role === "admin") return;
      map.set(u.id, {
        key: u.id,
        name: u.name || "User",
        contact: u.phone || u.email || "—",
        bookings: 0,
        paid: 0,
        remaining: 0,
      });
    });

    bookings.forEach((b) => {
      const key = b.userId || b.userPhone || b.id;
      const row = map.get(key) || {
        key,
        name: b.userName || "Guest",
        contact: b.userPhone || "—",
        bookings: 0,
        paid: 0,
        remaining: 0,
      };
      const total = Number(b.totalAmount || b.amount || 0);
      const advance = Number(b.reservationFee || 0);
      const rem =
        b.remainingAmount !== undefined
          ? Number(b.remainingAmount)
          : Math.max(0, total - advance);

      row.bookings += 1;
      if (b.status === "CONFIRMED") {
        if (b.isRemainingPaid) row.paid += total;
        else {
          row.paid += advance;
          row.remaining += rem;
        }
      } else if (b.status === "PAYMENT_SUBMITTED") {
        row.remaining += total;
      }
      map.set(key, row);
    });

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          r.contact.toLowerCase().includes(q),
      )
      .sort((a, b) => b.paid - a.paid || b.bookings - a.bookings);
  }, [registeredUsers, bookings, search]);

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
      className={`px-5 space-y-4 mb-8 transition-opacity ${statsLoading ? "opacity-50 animate-pulse" : ""}`}
    >
      {/* 2x2 Compact Metrics */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border border-zinc-100 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">
              Avg Revenue
            </span>
            <BarChart3 className="w-3.5 h-3.5 text-blue-500" />
          </div>
          <p className="text-lg font-black text-zinc-900 dark:text-white">
            ₹{metrics.avgPerBooking}
            <span className="text-[10px] font-bold text-zinc-400 ml-1">/slot</span>
          </p>
          <p className="text-[10px] font-bold text-zinc-400">
            Daily: ₹{metrics.avgDaily}/day
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border border-zinc-100 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[9px] font-black uppercase tracking-widest text-zinc-400">
              Visitors & Users
            </span>
            <Users className="w-3.5 h-3.5 text-purple-500" />
          </div>
          <p className="text-lg font-black text-zinc-900 dark:text-white">
            {metrics.uniqueVisitorsCount}
            <span className="text-[10px] font-bold text-zinc-400 ml-1">
              active
            </span>
          </p>
          <p className="text-[10px] font-bold text-zinc-400">
            {metrics.totalRegisteredUsers} total users
          </p>
        </div>
      </div>

      {/* Payment Status Card */}
      <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-100 dark:border-zinc-800 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
            Payment Status
          </span>
          <Wallet className="w-4 h-4 text-lime-500" />
        </div>
        {(() => {
          const denom =
            metrics.collectedPaid +
              metrics.remainingDue +
              metrics.pendingReview || 1;
          return (
            <div className="h-2.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden flex mb-3">
              <div
                className="bg-lime-500 h-full"
                style={{ width: `${(metrics.collectedPaid / denom) * 100}%` }}
              />
              <div
                className="bg-yellow-400 h-full"
                style={{ width: `${(metrics.remainingDue / denom) * 100}%` }}
              />
              <div
                className="bg-orange-400 h-full"
                style={{ width: `${(metrics.pendingReview / denom) * 100}%` }}
              />
            </div>
          );
        })()}
        <div className="flex justify-between text-[11px] font-bold">
          <span className="flex items-center gap-1 text-lime-600 dark:text-lime-400">
            <CheckCircle2 className="w-3 h-3" /> ₹{metrics.collectedPaid}
          </span>
          <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
            <Clock className="w-3 h-3" /> Due ₹{metrics.remainingDue}
          </span>
          <span className="text-orange-500">Pend ₹{metrics.pendingReview}</span>
        </div>
      </div>

      {/* Mini Revenue Line Graph */}
      <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-100 dark:border-zinc-800 shadow-sm">
        <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mb-2">
          Revenue Trend
        </p>
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-28 overflow-visible">
          {poly && (
            <polyline
              fill="none"
              stroke="#84cc16"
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
                  className="fill-zinc-400 text-[8px] font-bold"
                >
                  {p.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>

      {/* Visitors & Users List */}
      <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-100 dark:border-zinc-800 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
            Visitors & Users ({visitorRows.length})
          </p>
        </div>
        <div className="relative mb-3">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user or phone..."
            className="w-full bg-zinc-50 dark:bg-zinc-800 rounded-xl py-2 pl-8 pr-3 text-xs font-bold text-zinc-900 dark:text-white outline-none"
          />
        </div>
        <div className="max-h-56 overflow-y-auto no-scrollbar divide-y divide-zinc-100 dark:divide-zinc-800">
          {visitorRows.length === 0 ? (
            <p className="text-xs text-zinc-400 text-center py-4 font-bold">
              No users found.
            </p>
          ) : (
            visitorRows.map((r) => (
              <div
                key={r.key}
                className="py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-black text-zinc-900 dark:text-white truncate">
                    {r.name}
                  </p>
                  <p className="text-[10px] font-mono text-zinc-400 truncate">
                    {r.contact} • {r.bookings} bookings
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-black text-lime-600 dark:text-lime-400">
                    ₹{r.paid}
                  </p>
                  {r.remaining > 0 && (
                    <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                      Due ₹{r.remaining}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
