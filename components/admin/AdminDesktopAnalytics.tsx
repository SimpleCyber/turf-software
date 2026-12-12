"use client";

import { useMemo, useState } from "react";
import {
  TrendingUp,
  Users,
  Wallet,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Search,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { CollectionPeriodMode } from "./AdminCollectionStats";
import { formatTime } from "@/lib/whatsappUtils";

export interface AnalyticsBooking {
  id: string;
  userId?: string;
  userName?: string;
  userPhone?: string;
  sport?: string;
  status?: string;
  totalAmount?: number;
  amount?: number;
  reservationFee?: number;
  remainingAmount?: number;
  isRemainingPaid?: boolean;
  startTimeMs?: number;
  startTime?: number;
  endTime?: number;
  date?: string;
  courtId?: string;
}

export interface RegisteredUserSummary {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
}

interface AdminDesktopAnalyticsProps {
  bookings: AnalyticsBooking[];
  historyBookings?: AnalyticsBooking[];
  registeredUsers: RegisteredUserSummary[];
  availableSports: string[];
  periodMode: CollectionPeriodMode;
  setPeriodMode: (mode: CollectionPeriodMode) => void;
  anchorDate: Date;
  setAnchorDate: (date: Date) => void;
  statsLoading?: boolean;
  onBookingClick?: (booking: any) => void;
}

type ChartViewOption = "both" | "line" | "bar";

export default function AdminDesktopAnalytics({
  bookings,
  historyBookings,
  registeredUsers,
  availableSports,
  periodMode,
  setPeriodMode,
  anchorDate,
  setAnchorDate,
  statsLoading = false,
  onBookingClick,
}: AdminDesktopAnalyticsProps) {
  const [sportFilter, setSportFilter] = useState<string>("ALL");
  const [chartView, setChartView] = useState<ChartViewOption>("both");
  const [userSearch, setUserSearch] = useState("");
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

  const formatPeriodLabel = () => {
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
  };

  const filteredBookings = useMemo(() => {
    if (sportFilter === "ALL") return bookings;
    return bookings.filter(
      (b) => b.sport?.toUpperCase() === sportFilter.toUpperCase(),
    );
  }, [bookings, sportFilter]);

  const metrics = useMemo(() => {
    let totalRevenue = 0;
    let collectedPaid = 0;
    let remainingDue = 0;
    let pendingReview = 0;
    let fullyPaidCount = 0;
    let partialCount = 0;
    let pendingCount = 0;

    const bySport: Record<string, { revenue: number; count: number }> = {
      FOOTBALL: { revenue: 0, count: 0 },
      CRICKET: { revenue: 0, count: 0 },
      BADMINTON: { revenue: 0, count: 0 },
    };

    const uniqueVisitors = new Set<string>();

    filteredBookings.forEach((b) => {
      const total = Number(b.totalAmount || b.amount || 0);
      const advance = Number(b.reservationFee || 0);
      const remaining =
        b.remainingAmount !== undefined
          ? Number(b.remainingAmount)
          : Math.max(0, total - advance);

      totalRevenue += total;

      if (b.userId) uniqueVisitors.add(b.userId);
      else if (b.userPhone) uniqueVisitors.add(b.userPhone);

      const sp = b.sport?.toUpperCase() || "OTHER";
      if (!bySport[sp]) bySport[sp] = { revenue: 0, count: 0 };
      bySport[sp].revenue += total;
      bySport[sp].count += 1;

      if (b.status === "PAYMENT_SUBMITTED") {
        pendingReview += total;
        pendingCount += 1;
      } else if (b.status === "CONFIRMED") {
        if (b.isRemainingPaid) {
          collectedPaid += total;
          fullyPaidCount += 1;
        } else {
          collectedPaid += advance;
          remainingDue += remaining;
          partialCount += 1;
        }
      } else {
        collectedPaid += total;
      }
    });

    const daysInPeriod =
      periodMode === "daily"
        ? 1
        : periodMode === "monthly"
          ? new Date(
              anchorDate.getFullYear(),
              anchorDate.getMonth() + 1,
              0,
            ).getDate()
          : 365;

    const avgPerBooking =
      filteredBookings.length > 0
        ? Math.round(totalRevenue / filteredBookings.length)
        : 0;
    const avgDaily = Math.round(totalRevenue / daysInPeriod);

    return {
      totalRevenue,
      collectedPaid,
      remainingDue,
      pendingReview,
      fullyPaidCount,
      partialCount,
      pendingCount,
      bySport,
      uniqueVisitorsCount: uniqueVisitors.size,
      avgPerBooking,
      avgDaily,
      bookingCount: filteredBookings.length,
    };
  }, [filteredBookings, periodMode, anchorDate]);

  // Build time-series points for the Line Graph
  const timeSeries = useMemo(() => {
    if (periodMode === "daily") {
      const buckets = Array.from({ length: 24 }, (_, h) => ({
        label: `${h.toString().padStart(2, "0")}:00`,
        shortLabel: h % 4 === 0 ? `${h}h` : "",
        value: 0,
        count: 0,
      }));
      filteredBookings.forEach((b) => {
        if (!b.startTimeMs) return;
        const h = new Date(b.startTimeMs).getHours();
        if (buckets[h]) {
          buckets[h].value += Number(b.totalAmount || b.amount || 0);
          buckets[h].count += 1;
        }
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
        label: `${i + 1} ${anchorDate.toLocaleDateString("en-US", { month: "short" })}`,
        shortLabel: (i + 1) % 5 === 1 ? `${i + 1}` : "",
        value: 0,
        count: 0,
      }));
      filteredBookings.forEach((b) => {
        if (!b.startTimeMs) return;
        const d = new Date(b.startTimeMs).getDate() - 1;
        if (buckets[d]) {
          buckets[d].value += Number(b.totalAmount || b.amount || 0);
          buckets[d].count += 1;
        }
      });
      return buckets;
    }

    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const buckets = months.map((m) => ({
      label: `${m} ${anchorDate.getFullYear()}`,
      shortLabel: m,
      value: 0,
      count: 0,
    }));
    filteredBookings.forEach((b) => {
      if (!b.startTimeMs) return;
      const m = new Date(b.startTimeMs).getMonth();
      if (buckets[m]) {
        buckets[m].value += Number(b.totalAmount || b.amount || 0);
        buckets[m].count += 1;
      }
    });
    return buckets;
  }, [filteredBookings, periodMode, anchorDate]);

  // Visitor & User details table rows
  const visitorRows = useMemo(() => {
    const userMap = new Map<
      string,
      {
        key: string;
        name: string;
        contact: string;
        bookings: number;
        paid: number;
        remaining: number;
        isRegistered: boolean;
      }
    >();

    registeredUsers.forEach((u) => {
      if (u.role === "admin") return;
      userMap.set(u.id, {
        key: u.id,
        name: u.name || "User",
        contact: u.phone || u.email || "—",
        bookings: 0,
        paid: 0,
        remaining: 0,
        isRegistered: true,
      });
    });

    filteredBookings.forEach((b) => {
      const key = b.userId || b.userPhone || b.id;
      const existing = userMap.get(key) || {
        key,
        name: b.userName || "Walk-in / Guest",
        contact: b.userPhone || "—",
        bookings: 0,
        paid: 0,
        remaining: 0,
        isRegistered: false,
      };
      const total = Number(b.totalAmount || b.amount || 0);
      const advance = Number(b.reservationFee || 0);
      const rem =
        b.remainingAmount !== undefined
          ? Number(b.remainingAmount)
          : Math.max(0, total - advance);

      existing.bookings += 1;
      if (b.status === "CONFIRMED") {
        if (b.isRemainingPaid) {
          existing.paid += total;
        } else {
          existing.paid += advance;
          existing.remaining += rem;
        }
      } else if (b.status === "PAYMENT_SUBMITTED") {
        existing.remaining += total;
      }
      userMap.set(key, existing);
    });

    const q = userSearch.trim().toLowerCase();
    return Array.from(userMap.values())
      .filter((r) => {
        if (!q) return true;
        return (
          r.name.toLowerCase().includes(q) ||
          r.contact.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.paid - a.paid || b.bookings - a.bookings);
  }, [registeredUsers, filteredBookings, userSearch]);

  const maxLineValue = Math.max(1, ...timeSeries.map((p) => p.value));
  const sportEntries = (
    availableSports.length > 0
      ? availableSports
      : ["FOOTBALL", "CRICKET", "BADMINTON"]
  ).map((s) => {
    const upper = s.toUpperCase();
    return {
      sport: upper,
      revenue: metrics.bySport[upper]?.revenue || 0,
      count: metrics.bySport[upper]?.count || 0,
    };
  });
  const maxSportRevenue = Math.max(1, ...sportEntries.map((s) => s.revenue));

  // SVG dimensions for Line Graph
  const svgW = 640;
  const svgH = 210;
  const padX = 28;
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

  return (
    <div className="hidden lg:block px-8 pt-8 pb-12 space-y-6">
      {/* Top Bar: Title + Period + Calendar + Chart/Sport Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-lime-600 dark:text-lime-400">
            Overview & Analytics
          </p>
          <h2 className="text-3xl font-black text-zinc-900 dark:text-white">
            Revenue & Collection Dashboard
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Period Switcher */}
          <div className="flex gap-1 bg-white dark:bg-zinc-900 p-1 rounded-2xl border border-zinc-100 dark:border-zinc-800 shadow-sm">
            {(["daily", "monthly", "yearly"] as CollectionPeriodMode[]).map(
              (mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPeriodMode(mode)}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                    periodMode === mode
                      ? "bg-[#1e293b] text-lime-400 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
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

          {/* Calendar Navigator */}
          <div className="flex items-center gap-2 bg-white dark:bg-zinc-900 px-3 py-1.5 rounded-2xl border border-zinc-100 dark:border-zinc-800 shadow-sm">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              className="w-8 h-8 rounded-xl bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 px-2">
              <Calendar className="w-4 h-4 text-lime-600 dark:text-lime-400" />
              <span className="text-xs font-black text-zinc-900 dark:text-white whitespace-nowrap">
                {formatPeriodLabel()}
              </span>
              {!isCurrentPeriod && (
                <button
                  type="button"
                  onClick={() => setAnchorDate(new Date())}
                  className="px-2 py-0.5 rounded-lg bg-[#d9f99d] text-black text-[10px] font-black uppercase"
                >
                  Current
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              className="w-8 h-8 rounded-xl bg-zinc-50 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Chart View Options Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {["ALL", ...availableSports].map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSportFilter(sp)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider border transition-all ${
                sportFilter === sp
                  ? "bg-[#d9f99d] border-lime-400 text-black"
                  : "bg-white dark:bg-zinc-900 border-zinc-100 dark:border-zinc-800 text-zinc-500"
              }`}
            >
              {sp === "ALL" ? "All Sports" : sp}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 bg-white dark:bg-zinc-900 p-1 rounded-xl border border-zinc-100 dark:border-zinc-800">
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
              onClick={() => setChartView(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all ${
                chartView === opt.id
                  ? "bg-zinc-900 dark:bg-white text-white dark:text-black"
                  : "text-zinc-400 hover:text-zinc-700"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div
        className={`grid grid-cols-4 gap-4 transition-opacity ${statsLoading ? "opacity-50 animate-pulse" : ""}`}
      >
        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-100 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
              Total Revenue
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#d9f99d] flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-black" />
            </div>
          </div>
          <p className="text-3xl font-black text-zinc-900 dark:text-white">
            ₹{metrics.totalRevenue.toLocaleString("en-IN")}
          </p>
          <p className="text-xs font-bold text-zinc-400 mt-1">
            {metrics.bookingCount} active bookings
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-100 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
              Average & Daily Revenue
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
              <BarChart3 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <p className="text-3xl font-black text-zinc-900 dark:text-white">
            ₹{metrics.avgPerBooking.toLocaleString("en-IN")}
            <span className="text-xs font-bold text-zinc-400 ml-1">/booking</span>
          </p>
          <p className="text-xs font-bold text-zinc-400 mt-1">
            Daily Avg: ₹{metrics.avgDaily.toLocaleString("en-IN")}/day
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-100 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
              Payment Status
            </span>
            <div className="w-8 h-8 rounded-xl bg-lime-100 dark:bg-lime-900/30 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-lime-600 dark:text-lime-400" />
            </div>
          </div>
          <p className="text-3xl font-black text-lime-600 dark:text-lime-400">
            ₹{metrics.collectedPaid.toLocaleString("en-IN")}
            <span className="text-xs font-bold text-zinc-400 ml-1">paid</span>
          </p>
          <p className="text-xs font-bold text-amber-600 dark:text-amber-400 mt-1">
            ₹{(metrics.remainingDue + metrics.pendingReview).toLocaleString("en-IN")}{" "}
            remaining / pending
          </p>
        </div>

        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-100 dark:border-zinc-800 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
              Visitors & Users
            </span>
            <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
              <Users className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            </div>
          </div>
          <p className="text-3xl font-black text-zinc-900 dark:text-white">
            {metrics.uniqueVisitorsCount}
            <span className="text-xs font-bold text-zinc-400 ml-1">
              booking visitors
            </span>
          </p>
          <p className="text-xs font-bold text-zinc-400 mt-1">
            {registeredUsers.filter((u) => u.role !== "admin").length} total
            registered users
          </p>
        </div>
      </div>

      {/* Charts Grid: Line Graph & Bar Graph */}
      <div
        className={`grid gap-6 ${
          chartView === "both" ? "grid-cols-12" : "grid-cols-1"
        }`}
      >
        {(chartView === "both" || chartView === "line") && (
          <div
            className={`${
              chartView === "both" ? "col-span-7" : ""
            } bg-white dark:bg-zinc-900 rounded-3xl p-6 border border-zinc-100 dark:border-zinc-800 shadow-sm`}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-black text-zinc-900 dark:text-white">
                  Revenue Trend (Line Graph)
                </h3>
                <p className="text-[11px] font-bold text-zinc-400">
                  {periodMode === "daily"
                    ? "Hourly revenue breakdown"
                    : periodMode === "monthly"
                      ? "Day-by-day revenue collection"
                      : "Month-by-month revenue collection"}
                </p>
              </div>
              {hoveredIdx !== null && linePoints[hoveredIdx] && (
                <div className="px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black text-xs font-black">
                  {linePoints[hoveredIdx].label}: ₹
                  {linePoints[hoveredIdx].value.toLocaleString("en-IN")} (
                  {linePoints[hoveredIdx].count})
                </div>
              )}
            </div>

            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-56 overflow-visible"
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
                        className="fill-zinc-400 text-[9px] font-bold"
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
                    stroke="#84cc16"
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
                          ? "fill-zinc-900 dark:fill-white stroke-lime-400 stroke-2"
                          : "fill-lime-500"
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
                        className="fill-zinc-400 text-[9px] font-bold"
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
            } bg-white dark:bg-zinc-900 rounded-3xl p-6 border border-zinc-100 dark:border-zinc-800 shadow-sm flex flex-col justify-between`}
          >
            <div>
              <h3 className="text-base font-black text-zinc-900 dark:text-white">
                Collection by Sport (Bar Graph)
              </h3>
              <p className="text-[11px] font-bold text-zinc-400 mb-6">
                Revenue & bookings per sport
              </p>

              <div className="space-y-4">
                {sportEntries.map((item) => {
                  const pct = Math.round(
                    (item.revenue / maxSportRevenue) * 100,
                  );
                  return (
                    <div key={item.sport} className="space-y-1.5">
                      <div className="flex justify-between items-center text-xs font-black">
                        <span className="text-zinc-700 dark:text-zinc-200">
                          {item.sport} ({item.count})
                        </span>
                        <span className="text-zinc-900 dark:text-white">
                          ₹{item.revenue.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="h-4 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#d9f99d] to-lime-500 rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(item.revenue > 0 ? 6 : 0, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Payment Status Stacked Bar */}
            <div className="mt-6 pt-5 border-t border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                  Payment Status Breakdown
                </span>
                <span className="text-[11px] font-bold text-zinc-500">
                  {metrics.fullyPaidCount} Paid • {metrics.partialCount} Partial •{" "}
                  {metrics.pendingCount} Pending
                </span>
              </div>
              {(() => {
                const denom =
                  metrics.collectedPaid +
                    metrics.remainingDue +
                    metrics.pendingReview || 1;
                const paidPct = (metrics.collectedPaid / denom) * 100;
                const remPct = (metrics.remainingDue / denom) * 100;
                const pendPct = (metrics.pendingReview / denom) * 100;
                return (
                  <div className="h-3 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden flex">
                    <div
                      className="bg-lime-500 h-full"
                      style={{ width: `${paidPct}%` }}
                      title={`Collected: ₹${metrics.collectedPaid}`}
                    />
                    <div
                      className="bg-yellow-400 h-full"
                      style={{ width: `${remPct}%` }}
                      title={`Remaining Due: ₹${metrics.remainingDue}`}
                    />
                    <div
                      className="bg-orange-400 h-full"
                      style={{ width: `${pendPct}%` }}
                      title={`Pending Review: ₹${metrics.pendingReview}`}
                    />
                  </div>
                );
              })()}
              <div className="flex items-center justify-between mt-2.5 text-[11px] font-bold">
                <span className="flex items-center gap-1.5 text-lime-600 dark:text-lime-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Paid: ₹{metrics.collectedPaid.toLocaleString("en-IN")}
                </span>
                <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                  <Clock className="w-3.5 h-3.5" />
                  Remaining: ₹{metrics.remainingDue.toLocaleString("en-IN")}
                </span>
                <span className="text-orange-500">
                  Pending: ₹{metrics.pendingReview.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Visitors & Users Details Table */}
      <div className="bg-white dark:bg-zinc-900 rounded-3xl p-6 border border-zinc-100 dark:border-zinc-800 shadow-sm">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-black text-zinc-900 dark:text-white">
              Visitor & User Details ({visitorRows.length})
            </h3>
            <p className="text-[11px] font-bold text-zinc-400">
              All registered users & booking visitors with payment totals
            </p>
          </div>
          <div className="relative w-64">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search user or phone..."
              className="w-full bg-zinc-50 dark:bg-zinc-800 rounded-xl py-2 pl-9 pr-3 text-xs font-bold text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-lime-400"
            />
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto no-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-white dark:bg-zinc-900 border-b border-zinc-100 dark:border-zinc-800">
              <tr className="text-[10px] font-black uppercase tracking-widest text-zinc-400">
                <th className="py-2.5 px-3">User</th>
                <th className="py-2.5 px-3">Contact</th>
                <th className="py-2.5 px-3">Bookings</th>
                <th className="py-2.5 px-3">Paid</th>
                <th className="py-2.5 px-3">Remaining / Pending</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/60 text-xs">
              {visitorRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-zinc-400 font-bold"
                  >
                    No visitors or users found for this filter.
                  </td>
                </tr>
              ) : (
                visitorRows.map((row) => (
                  <tr
                    key={row.key}
                    className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="py-3 px-3 font-black text-zinc-900 dark:text-white">
                      {row.name}
                    </td>
                    <td className="py-3 px-3 font-mono text-zinc-500 dark:text-zinc-400">
                      {row.contact}
                    </td>
                    <td className="py-3 px-3 font-bold text-zinc-700 dark:text-zinc-300">
                      {row.bookings}
                    </td>
                    <td className="py-3 px-3 font-black text-lime-600 dark:text-lime-400">
                      ₹{row.paid.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-3 font-black text-amber-600 dark:text-amber-400">
                      ₹{row.remaining.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          row.bookings > 0
                            ? "bg-lime-100 dark:bg-lime-900/30 text-lime-700 dark:text-lime-400"
                            : "bg-zinc-100 dark:bg-zinc-800 text-zinc-500"
                        }`}
                      >
                        {row.bookings > 0 ? "Booked" : "Visited"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Date-wise Booking History */}
      {(() => {
        const source = historyBookings ?? bookings;
        const filtered =
          sportFilter === "ALL"
            ? source
            : source.filter(
                (b) => b.sport?.toUpperCase() === sportFilter.toUpperCase(),
              );
        const grouped = filtered.reduce(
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
        const sortedDates = Object.keys(grouped).sort((a, b) =>
          b.localeCompare(a),
        );

        return (
          <div className="bg-white dark:bg-zinc-900 rounded-3xl p-6 border border-zinc-100 dark:border-zinc-800 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-black text-zinc-900 dark:text-white">
                  Booking History (Date-wise) ({filtered.length})
                </h3>
                <p className="text-[11px] font-bold text-zinc-400">
                  Click any booking to view details or update payment
                </p>
              </div>
            </div>

            {sortedDates.length === 0 ? (
              <p className="py-8 text-center text-xs font-bold text-zinc-400">
                No bookings in this period.
              </p>
            ) : (
              <div className="space-y-5 max-h-96 overflow-y-auto no-scrollbar pr-1">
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
                            year: "numeric",
                          },
                        )
                      : dateStr;
                  return (
                    <div key={dateStr}>
                      <div className="flex items-center justify-between mb-2 sticky top-0 bg-white dark:bg-zinc-900 py-1 z-10">
                        <span className="text-[11px] font-black uppercase tracking-widest text-zinc-500">
                          {dateLabel}
                        </span>
                        <span className="text-[10px] font-bold text-zinc-400">
                          {dayList.length}{" "}
                          {dayList.length === 1 ? "booking" : "bookings"}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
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
                              className="text-left p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 hover:border-lime-400 transition-all flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-black text-zinc-900 dark:text-white truncate">
                                  {b.userName || "User"} • {b.sport}
                                </p>
                                <p className="text-[11px] font-bold text-zinc-400 mt-0.5">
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
                                  className={`inline-block mt-0.5 text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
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
                                        ? "Balance Due"
                                        : "Collected"}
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
        );
      })()}
    </div>
  );
}
