"use client";

import { useMemo, useState } from "react";
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { Booking } from "@/app/types";
import { formatTime } from "@/lib/whatsappUtils";
import type { TurfAnalyticsResponse } from "@/services/adminService";
import type { CollectionPeriodMode } from "./AdminCollectionStats";

interface AdminDesktopAnalyticsProps {
  analytics: TurfAnalyticsResponse | null;
  bookings: Booking[];
  availableSports: string[];
  canViewAnalytics: boolean;
  canViewPayments: boolean;
  canViewBookings: boolean;
  periodMode: CollectionPeriodMode;
  setPeriodMode: (mode: CollectionPeriodMode) => void;
  anchorDate: Date;
  setAnchorDate: (date: Date) => void;
  statsLoading?: boolean;
  onBookingClick?: (booking: Booking) => void;
}

type ChartViewOption = "both" | "line" | "bar";

/**
 * Desktop analytics & daily bookings overview powered by bounded `dailyStats`
 * (`GET /api/turfs/[turfId]/analytics`) and bounded single-day bookings.
 * - Legacy `registeredUsers` table is completely removed.
 * - Strictly gates revenue, payment status breakdowns, and rupee totals behind
 *   `canViewPayments`, displaying an accessible notice when omitted.
 */
export default function AdminDesktopAnalytics({
  analytics,
  bookings,
  availableSports,
  canViewAnalytics,
  canViewPayments,
  canViewBookings,
  periodMode,
  setPeriodMode,
  anchorDate,
  setAnchorDate,
  statsLoading = false,
  onBookingClick,
}: AdminDesktopAnalyticsProps) {
  const [sportFilter, setSportFilter] = useState<string>("ALL");
  const [chartView, setChartView] = useState<ChartViewOption>("both");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const now = new Date();
  const isCurrentPeriod =
    periodMode === "daily"
      ? anchorDate.toDateString() === now.toDateString()
      : periodMode === "monthly"
        ? anchorDate.getFullYear() === now.getFullYear() &&
          anchorDate.getMonth() === now.getMonth()
        : anchorDate.getFullYear() === now.getFullYear();

  const shiftPeriod = (delta: number) => {
    const next = new Date(anchorDate);
    if (periodMode === "daily") next.setDate(next.getDate() + delta);
    else if (periodMode === "monthly") next.setMonth(next.getMonth() + delta);
    else next.setFullYear(next.getFullYear() + delta);
    setAnchorDate(next);
  };

  const periodLabel = useMemo(() => {
    if (periodMode === "daily") {
      return anchorDate.toLocaleDateString("en-US", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    }
    if (periodMode === "monthly") {
      return anchorDate.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });
    }
    return anchorDate.getFullYear().toString();
  }, [periodMode, anchorDate]);

  const timeSeries = useMemo(() => {
    const series = analytics?.dailySeries ?? [];
    if (series.length === 0) {
      return [
        {
          label: periodLabel,
          shortLabel: "",
          value: canViewPayments ? (analytics?.totalRevenue ?? 0) : (analytics?.bookingCount ?? 0),
          count: analytics?.bookingCount ?? 0,
        },
      ];
    }

    return series.map((pt, index) => {
      const value = canViewPayments
        ? (pt.totalRevenue ?? 0)
        : pt.bookingCount;
      const showTick =
        series.length <= 12 || index % Math.ceil(series.length / 8) === 0;
      return {
        label: pt.date,
        shortLabel: showTick ? pt.date.slice(5) : "",
        value,
        count: pt.bookingCount,
      };
    });
  }, [analytics, canViewPayments, periodLabel]);

  const sportEntries = useMemo(() => {
    const sports =
      availableSports.length > 0
        ? availableSports
        : ["FOOTBALL", "CRICKET", "BADMINTON"];

    return sports
      .filter((s) => sportFilter === "ALL" || s.toUpperCase() === sportFilter)
      .map((s) => {
        const upper = s.toUpperCase();
        const entry = analytics?.bySport?.[upper];
        return {
          sport: upper,
          revenue: canViewPayments ? (entry?.revenue ?? 0) : 0,
          count: entry?.count ?? 0,
        };
      });
  }, [availableSports, analytics, sportFilter, canViewPayments]);

  const maxLineValue = Math.max(1, ...timeSeries.map((p) => p.value));
  const maxSportMetric = Math.max(
    1,
    ...sportEntries.map((s) => (canViewPayments ? s.revenue : s.count)),
  );

  const svgW = 640;
  const svgH = 200;
  const padX = 36;
  const padY = 20;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;

  const linePoints = timeSeries.map((pt, idx) => {
    const x =
      timeSeries.length <= 1
        ? padX + plotW / 2
        : padX + (idx / (timeSeries.length - 1)) * plotW;
    const y = padY + plotH - (pt.value / maxLineValue) * plotH;
    return { x, y, ...pt };
  });

  const polylineStr = linePoints.map((p) => `${p.x},${p.y}`).join(" ");
  const areaStr =
    linePoints.length > 0
      ? `${linePoints[0].x},${padY + plotH} ${polylineStr} ${linePoints[linePoints.length - 1].x},${padY + plotH}`
      : "";

  const filteredBookings = useMemo(() => {
    if (sportFilter === "ALL") return bookings;
    return bookings.filter(
      (b) => String(b.sport || "").toUpperCase() === sportFilter.toUpperCase(),
    );
  }, [bookings, sportFilter]);

  const totalRevenue = analytics?.totalRevenue ?? 0;
  const collectedPaid = analytics?.collectedPaid ?? 0;
  const remainingDue = analytics?.remainingDue ?? 0;
  const pendingReview = analytics?.pendingReview ?? 0;
  const bookingCount = analytics?.bookingCount ?? 0;
  const avgPerBooking =
    bookingCount > 0 ? Math.round(totalRevenue / bookingCount) : 0;

  return (
    <div className="hidden lg:block px-6 xl:px-8 pt-6 pb-12 space-y-6">
      {/* Top Bar: Title + Period + Calendar Navigator */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-widest text-lime-700 dark:text-lime-400">
            Overview &amp; Analytics
          </p>
          <h2 className="text-2xl xl:text-3xl font-black text-zinc-900 dark:text-white">
            {canViewPayments
              ? "Revenue & Booking Dashboard"
              : "Booking Volume Dashboard"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Analytics time range"
            className="flex gap-1 bg-white dark:bg-zinc-900 p-1 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm"
          >
            {(["daily", "monthly", "yearly"] as CollectionPeriodMode[]).map(
              (mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={periodMode === mode}
                  onClick={() => setPeriodMode(mode)}
                  className={`min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                    periodMode === mode
                      ? "bg-zinc-900 dark:bg-[#d9f99d] text-lime-300 dark:text-zinc-950 shadow-sm"
                      : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  }`}
                >
                  {mode === "daily"
                    ? "Today"
                    : mode === "monthly"
                      ? "Monthly"
                      : "Yearly"}
                </button>
              ),
            )}
          </div>

          <div className="flex items-center gap-1.5 bg-white dark:bg-zinc-900 px-2.5 py-1 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              aria-label="Previous period"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 px-2">
              <Calendar
                className="w-4 h-4 text-lime-700 dark:text-lime-400"
                aria-hidden="true"
              />
              <span className="text-xs font-black text-zinc-900 dark:text-white whitespace-nowrap">
                {periodLabel}
              </span>
              {!isCurrentPeriod && (
                <button
                  type="button"
                  onClick={() => setAnchorDate(new Date())}
                  className="px-2.5 py-1 rounded-lg bg-[#d9f99d] text-zinc-950 text-[11px] font-black uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
                >
                  Current
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              aria-label="Next period"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {!canViewAnalytics ? (
        <div
          role="note"
          className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-3 text-sm font-bold text-zinc-700 dark:text-zinc-300"
        >
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" aria-hidden="true" />
          <span>
            Analytics charts require &apos;View Analytics&apos; permission.
          </span>
        </div>
      ) : (
        <>
          {!canViewPayments && (
            <div
              role="note"
              className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-3 text-xs font-bold text-amber-900 dark:text-amber-200"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Payment &amp; revenue details require View Payments permission.
                Showing booking counts only.
              </span>
            </div>
          )}

          {/* Filter & Chart View Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Filter analytics by sport"
              className="flex items-center gap-2"
            >
              {["ALL", ...availableSports].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  aria-pressed={sportFilter === sp}
                  onClick={() => setSportFilter(sp)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                    sportFilter === sp
                      ? "bg-[#d9f99d] border-lime-500 text-zinc-950"
                      : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  {sp === "ALL" ? "All Sports" : sp}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Chart display mode"
              className="flex items-center gap-1 bg-white dark:bg-zinc-900 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800"
            >
              {(
                [
                  { id: "both", label: "All Graphs" },
                  { id: "line", label: "Line Graph" },
                  { id: "bar", label: "Bar Graph" },
                ] as { id: ChartViewOption; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={chartView === opt.id}
                  onClick={() => setChartView(opt.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                    chartView === opt.id
                      ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950"
                      : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div
            className={`grid gap-4 transition-opacity ${
              canViewPayments ? "grid-cols-3" : "grid-cols-2"
            } ${statsLoading ? "opacity-50 animate-pulse" : ""}`}
          >
            {canViewPayments ? (
              <>
                <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-200 dark:border-zinc-800 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                      Total Revenue
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-[#d9f99d] flex items-center justify-center">
                      <TrendingUp className="w-4 h-4 text-zinc-950" aria-hidden="true" />
                    </div>
                  </div>
                  <p className="text-3xl font-black text-zinc-900 dark:text-white">
                    ₹{totalRevenue.toLocaleString("en-IN")}
                  </p>
                  <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 mt-1">
                    {bookingCount} active bookings
                  </p>
                </div>

                <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-200 dark:border-zinc-800 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                      Average Per Booking
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                      <BarChart3
                        className="w-4 h-4 text-blue-700 dark:text-blue-400"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <p className="text-3xl font-black text-zinc-900 dark:text-white">
                    ₹{avgPerBooking.toLocaleString("en-IN")}
                    <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 ml-1">
                      /booking
                    </span>
                  </p>
                  <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 mt-1">
                    {analytics?.startDate} → {analytics?.endDate}
                  </p>
                </div>

                <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-200 dark:border-zinc-800 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                      Payment Status
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-lime-100 dark:bg-lime-900/30 flex items-center justify-center">
                      <Wallet
                        className="w-4 h-4 text-lime-800 dark:text-lime-400"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <p className="text-3xl font-black text-lime-700 dark:text-lime-400">
                    ₹{collectedPaid.toLocaleString("en-IN")}
                    <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 ml-1">
                      paid
                    </span>
                  </p>
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-300 mt-1">
                    ₹{(remainingDue + pendingReview).toLocaleString("en-IN")}{" "}
                    remaining / pending
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-200 dark:border-zinc-800 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                      Total Bookings
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-[#d9f99d] flex items-center justify-center">
                      <TrendingUp className="w-4 h-4 text-zinc-950" aria-hidden="true" />
                    </div>
                  </div>
                  <p className="text-3xl font-black text-zinc-900 dark:text-white">
                    {bookingCount}
                  </p>
                  <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 mt-1">
                    {analytics?.startDate} → {analytics?.endDate}
                  </p>
                </div>

                <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-200 dark:border-zinc-800 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                      Active Sports
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                      <BarChart3
                        className="w-4 h-4 text-blue-700 dark:text-blue-400"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                  <p className="text-3xl font-black text-zinc-900 dark:text-white">
                    {sportEntries.filter((s) => s.count > 0).length}
                  </p>
                  <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 mt-1">
                    {sportEntries.map((s) => `${s.sport}: ${s.count}`).join(" • ")}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Charts Grid */}
          <div
            className={`grid gap-6 ${
              chartView === "both" ? "grid-cols-12" : "grid-cols-1"
            }`}
          >
            {(chartView === "both" || chartView === "line") && (
              <div
                className={`${
                  chartView === "both" ? "col-span-7" : ""
                } bg-white dark:bg-zinc-900 rounded-3xl p-6 border border-zinc-200 dark:border-zinc-800 shadow-sm`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base font-black text-zinc-900 dark:text-white">
                      {canViewPayments
                        ? "Revenue Trend (Line Graph)"
                        : "Booking Volume Trend (Line Graph)"}
                    </h3>
                    <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      Bounded daily stats series
                    </p>
                  </div>
                  {hoveredIdx !== null && linePoints[hoveredIdx] && (
                    <div className="px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-black">
                      {linePoints[hoveredIdx].label}:{" "}
                      {canViewPayments
                        ? `₹${linePoints[hoveredIdx].value.toLocaleString("en-IN")} (${linePoints[hoveredIdx].count})`
                        : `${linePoints[hoveredIdx].count} bookings`}
                    </div>
                  )}
                </div>

                <div className="w-full overflow-hidden">
                  <svg
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="w-full h-52 overflow-visible"
                    role="img"
                    aria-label={
                      canViewPayments
                        ? "Revenue trend line chart"
                        : "Booking volume trend line chart"
                    }
                  >
                    <defs>
                      <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#84cc16" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#84cc16" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>

                    {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                      const y = padY + plotH - ratio * plotH;
                      return (
                        <g key={ratio}>
                          <line
                            x1={padX}
                            y1={y}
                            x2={svgW - padX}
                            y2={y}
                            stroke="currentColor"
                            strokeDasharray="4 4"
                            className="text-zinc-200 dark:text-zinc-800"
                          />
                          <text
                            x={padX - 6}
                            y={y + 3}
                            textAnchor="end"
                            className="fill-zinc-600 dark:fill-zinc-300 text-[9px] font-bold"
                          >
                            {Math.round(maxLineValue * ratio)}
                          </text>
                        </g>
                      );
                    })}

                    {areaStr && <polygon points={areaStr} fill="url(#revAreaGrad)" />}
                    {polylineStr && (
                      <polyline
                        fill="none"
                        stroke="#65a30d"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={polylineStr}
                      />
                    )}

                    {linePoints.map((pt, idx) => (
                      <g key={idx}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={hoveredIdx === idx ? 6 : pt.value > 0 ? 3.5 : 2}
                          className={
                            hoveredIdx === idx
                              ? "fill-zinc-900 dark:fill-white stroke-lime-500 stroke-2"
                              : "fill-lime-600"
                          }
                        />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={12}
                          fill="transparent"
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredIdx(idx)}
                          onMouseLeave={() => setHoveredIdx(null)}
                        />
                        {pt.shortLabel && (
                          <text
                            x={pt.x}
                            y={svgH - 2}
                            textAnchor="middle"
                            className="fill-zinc-600 dark:fill-zinc-300 text-[9px] font-bold"
                          >
                            {pt.shortLabel}
                          </text>
                        )}
                      </g>
                    ))}
                  </svg>
                </div>
              </div>
            )}

            {(chartView === "both" || chartView === "bar") && (
              <div
                className={`${
                  chartView === "both" ? "col-span-5" : ""
                } bg-white dark:bg-zinc-900 rounded-3xl p-6 border border-zinc-200 dark:border-zinc-800 shadow-sm flex flex-col justify-between`}
              >
                <div>
                  <h3 className="text-base font-black text-zinc-900 dark:text-white">
                    {canViewPayments
                      ? "Collection by Sport"
                      : "Bookings by Sport"}
                  </h3>
                  <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300 mb-5">
                    {canViewPayments
                      ? "Revenue and booking count per sport"
                      : "Booking count per sport"}
                  </p>

                  <div className="space-y-4">
                    {sportEntries.map((item) => {
                      const metric = canViewPayments ? item.revenue : item.count;
                      const pct = Math.round((metric / maxSportMetric) * 100);
                      return (
                        <div key={item.sport} className="space-y-1.5">
                          <div className="flex justify-between items-center text-xs font-black">
                            <span className="text-zinc-800 dark:text-zinc-200">
                              {item.sport} ({item.count})
                            </span>
                            <span className="text-zinc-900 dark:text-white">
                              {canViewPayments
                                ? `₹${item.revenue.toLocaleString("en-IN")}`
                                : `${item.count} bookings`}
                            </span>
                          </div>
                          <div className="h-3.5 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#d9f99d] to-lime-600 rounded-full transition-all duration-500"
                              style={{ width: `${Math.max(metric > 0 ? 6 : 0, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {canViewPayments && (
                  <div className="mt-6 pt-5 border-t border-zinc-200 dark:border-zinc-800">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                        Payment Status Breakdown
                      </span>
                    </div>
                    {(() => {
                      const denom =
                        collectedPaid + remainingDue + pendingReview || 1;
                      const paidPct = (collectedPaid / denom) * 100;
                      const remPct = (remainingDue / denom) * 100;
                      const pendPct = (pendingReview / denom) * 100;
                      return (
                        <div className="h-3 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden flex">
                          <div
                            className="bg-lime-600 h-full"
                            style={{ width: `${paidPct}%` }}
                            title={`Collected: ₹${collectedPaid}`}
                          />
                          <div
                            className="bg-amber-400 h-full"
                            style={{ width: `${remPct}%` }}
                            title={`Remaining Due: ₹${remainingDue}`}
                          />
                          <div
                            className="bg-orange-500 h-full"
                            style={{ width: `${pendPct}%` }}
                            title={`Pending Review: ₹${pendingReview}`}
                          />
                        </div>
                      );
                    })()}
                    <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 text-xs font-bold">
                      <span className="flex items-center gap-1.5 text-lime-800 dark:text-lime-400">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Paid: ₹{collectedPaid.toLocaleString("en-IN")}
                      </span>
                      <span className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        Remaining: ₹{remainingDue.toLocaleString("en-IN")}
                      </span>
                      <span className="text-orange-800 dark:text-orange-300">
                        Pending: ₹{pendingReview.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Selected-Day Turf Bookings List */}
      {canViewBookings && (
        <section
          aria-labelledby="desktop-day-bookings-heading"
          className="bg-white dark:bg-zinc-900 rounded-3xl p-6 border border-zinc-200 dark:border-zinc-800 shadow-sm"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3
                id="desktop-day-bookings-heading"
                className="text-base font-black text-zinc-900 dark:text-white"
              >
                Bookings ({filteredBookings.length})
              </h3>
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Click any booking to inspect details or take action
              </p>
            </div>
          </div>

          {filteredBookings.length === 0 ? (
            <p className="py-8 text-center text-xs font-bold text-zinc-600 dark:text-zinc-300">
              No bookings found for the selected date.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 max-h-96 overflow-y-auto no-scrollbar pr-1">
              {filteredBookings.map((b) => {
                const isCancelled =
                  b.status === "CANCELLED" || b.status === "NO_SHOW";
                const isPending = b.status === "PAYMENT_SUBMITTED";
                const isDue = b.status === "CONFIRMED" && !b.isRemainingPaid;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onBookingClick?.(b)}
                    className="min-h-[60px] text-left p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800 hover:border-lime-500 transition-all flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-black text-zinc-900 dark:text-white truncate">
                        {b.userName || "Customer"} • {b.sport}
                      </p>
                      <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300 mt-0.5">
                        {b.date} • {formatTime(b.startTime)} –{" "}
                        {formatTime(b.endTime)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {canViewPayments && (
                        <p className="text-xs font-black text-zinc-900 dark:text-white">
                          ₹{Number(b.totalAmount || b.amount || 0)}
                        </p>
                      )}
                      <span
                        className={`inline-block mt-0.5 text-[11px] font-black uppercase px-2 py-0.5 rounded-full ${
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
                              ? "Balance Due"
                              : "Confirmed"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
