"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  ShieldAlert,
} from "lucide-react";
import AdminTable from "@/components/super-admin/AdminTable";
import SuperAdminHeader from "@/components/super-admin/SuperAdminHeader";
import {
  getSuperAdminSummary,
  getSuperAdminTurfs,
  type SuperAdminSummaryResponse,
} from "@/services/superAdminService";
import type { SuperAdminTurfSummary, TurfStatus } from "@/types/firebase";

type StatusFilter = "all" | TurfStatus;

const FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "unpublished", label: "Unpublished" },
  { value: "suspended", label: "Suspended" },
];

/**
 * Strictly read-only Super Admin Platform Inspector (`/super-admin`).
 * Uses server-bounded `.count()` summary (`getSuperAdminSummary`) and cursor-paginated
 * turf directory (`getSuperAdminTurfs`, limit 25). Zero manual admin creation,
 * block/unblock, payment overrides, or global settings forms exist here (`SPEC.md §3.2`).
 */
export default function SuperAdminDashboard() {
  const [summary, setSummary] = useState<SuperAdminSummaryResponse | null>(null);
  const [turfs, setTurfs] = useState<SuperAdminTurfSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInspectorData = useCallback(
    async (filter: StatusFilter, silent = false) => {
      if (!silent) {
        setLoading(true);
      }
      setError(null);
    try {
      const [summaryRes, turfsRes] = await Promise.all([
        getSuperAdminSummary(),
        getSuperAdminTurfs({
          limit: 25,
          status: filter === "all" ? undefined : filter,
        }),
      ]);
      setSummary(summaryRes);
      setTurfs(turfsRes.turfs ?? []);
      setNextCursor(turfsRes.nextCursor ?? null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load platform inspection data.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          return loadInspectorData(statusFilter);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [statusFilter, loadInspectorData]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await getSuperAdminTurfs({
        limit: 25,
        cursor: nextCursor,
        status: statusFilter === "all" ? undefined : statusFilter,
      });
      setTurfs((prev) => [...prev, ...(page.turfs ?? [])]);
      setNextCursor(page.nextCursor ?? null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load additional turfs.",
      );
    } finally {
      setLoadingMore(false);
    }
  };

  const kpiCards = [
    {
      label: "Total Turfs",
      value: summary?.totalTurfs ?? 0,
      icon: Building2,
      tone: "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white",
    },
    {
      label: "Published",
      value: summary?.publishedTurfs ?? 0,
      icon: CheckCircle2,
      tone: "bg-lime-100 dark:bg-lime-900/30 text-lime-900 dark:text-lime-300",
    },
    {
      label: "Unpublished",
      value: summary?.unpublishedTurfs ?? 0,
      icon: Clock,
      tone: "bg-amber-100 dark:bg-amber-900/30 text-amber-900 dark:text-amber-300",
    },
    {
      label: "Suspended",
      value: summary?.suspendedTurfs ?? 0,
      icon: ShieldAlert,
      tone: "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300",
    },
    {
      label: "Active Subscriptions",
      value: summary?.activeSubscriptions ?? 0,
      icon: CreditCard,
      tone: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-900 dark:text-emerald-300",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 text-zinc-900 dark:text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
        <SuperAdminHeader />

        <main className="space-y-6">
          {error && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center gap-3 text-sm font-bold text-red-800 dark:text-red-200"
            >
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Summary KPI Cards */}
          <section aria-labelledby="platform-summary-heading">
            <h2 id="platform-summary-heading" className="sr-only">
              Platform summary metrics
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              {kpiCards.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className="bg-white dark:bg-zinc-900 rounded-2xl p-4 sm:p-5 border border-zinc-200 dark:border-zinc-800 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                        {card.label}
                      </span>
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${card.tone}`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white">
                      {loading && !summary ? "—" : card.value.toLocaleString("en-IN")}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Status Filter Bar */}
          <section aria-label="Filter turfs by publication status">
            <div
              role="group"
              aria-label="Turf status filter"
              className="inline-flex flex-wrap gap-1.5 bg-white dark:bg-zinc-900 p-1.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm"
            >
              {FILTER_OPTIONS.map((opt) => {
                const active = statusFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(opt.value)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                      active
                        ? "bg-zinc-900 dark:bg-white text-white dark:text-zinc-950"
                        : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Paginated Read-Only Turf Table */}
          <AdminTable
            turfs={turfs}
            loading={loading}
            loadingMore={loadingMore}
            hasMore={Boolean(nextCursor)}
            onLoadMore={() => void handleLoadMore()}
          />
        </main>
      </div>
    </div>
  );
}
