"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Loader2,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import ProfileView from "@/components/ProfileView";
import AdminTable from "@/components/super-admin/AdminTable";
import SuperAdminNav, {
  type SuperAdminTab,
} from "@/components/super-admin/SuperAdminNav";
import TurfInspectorModal from "@/components/super-admin/TurfInspectorModal";
import {
  getSuperAdminSummary,
  getSuperAdminTurfs,
  getSuperAdminUsers,
  type SuperAdminSummaryResponse,
} from "@/services/superAdminService";
import type {
  SuperAdminTurfSummary,
  SuperAdminUserSummary,
  TurfStatus,
} from "@/types/firebase";

type StatusFilter = "all" | TurfStatus;
type TrialFilter = "all" | "active_trial" | "paid" | "expired";

const FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "unpublished", label: "Unpublished" },
  { value: "suspended", label: "Suspended" },
];

const TRIAL_FILTER_OPTIONS: { value: TrialFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active_trial", label: "Free Trial Active" },
  { value: "paid", label: "Paid Active" },
  { value: "expired", label: "Ended / Inactive" },
];

function formatDate(ms: number | null | undefined): string {
  if (!ms) return "—";
  try {
    return new Date(ms).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

/**
 * Strictly read-only Super Admin Platform Inspector (`/super-admin`).
 * Tabbed layout matching Admin & Player navigation (desktop sidebar + mobile bottom bar),
 * exposing private owner/trial/billing/user details visible only to Super Admin.
 */
export default function SuperAdminDashboard() {
  const [activeTab, setActiveTab] = useState<SuperAdminTab>("overview");

  const [summary, setSummary] = useState<SuperAdminSummaryResponse | null>(null);
  const [turfs, setTurfs] = useState<SuperAdminTurfSummary[]>([]);
  const [nextTurfsCursor, setNextTurfsCursor] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [turfSearch, setTurfSearch] = useState("");
  const [trialFilter, setTrialFilter] = useState<TrialFilter>("all");

  const [users, setUsers] = useState<SuperAdminUserSummary[]>([]);
  const [nextUsersCursor, setNextUsersCursor] = useState<string | null>(null);
  const [usersLoading, setUsersLoading] = useState(false);
  const [loadingMoreUsers, setLoadingMoreUsers] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [usersLoadedOnce, setUsersLoadedOnce] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMoreTurfs, setLoadingMoreTurfs] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTurf, setSelectedTurf] =
    useState<SuperAdminTurfSummary | null>(null);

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
        setNextTurfsCursor(turfsRes.nextCursor ?? null);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load platform inspection data.",
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const loadUsers = useCallback(async (cursor?: string | null, append = false) => {
    if (append) {
      setLoadingMoreUsers(true);
    } else {
      setUsersLoading(true);
    }
    setError(null);
    try {
      const res = await getSuperAdminUsers({ limit: 25, cursor: cursor ?? null });
      setUsers((prev) => (append ? [...prev, ...(res.users ?? [])] : res.users ?? []));
      setNextUsersCursor(res.nextCursor ?? null);
      setUsersLoadedOnce(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load registered users.",
      );
    } finally {
      setUsersLoading(false);
      setLoadingMoreUsers(false);
    }
  }, []);

  useEffect(() => {
    void loadInspectorData(statusFilter);
  }, [statusFilter, loadInspectorData]);

  useEffect(() => {
    if (activeTab === "users" && !usersLoadedOnce) {
      void loadUsers(null, false);
    }
  }, [activeTab, usersLoadedOnce, loadUsers]);

  const handleLoadMoreTurfs = async () => {
    if (!nextTurfsCursor || loadingMoreTurfs) return;
    setLoadingMoreTurfs(true);
    try {
      const page = await getSuperAdminTurfs({
        limit: 25,
        cursor: nextTurfsCursor,
        status: statusFilter === "all" ? undefined : statusFilter,
      });
      setTurfs((prev) => [...prev, ...(page.turfs ?? [])]);
      setNextTurfsCursor(page.nextCursor ?? null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load additional turfs.",
      );
    } finally {
      setLoadingMoreTurfs(false);
    }
  };

  const filteredTurfs = useMemo(() => {
    const q = turfSearch.trim().toLowerCase();
    if (!q) return turfs;
    return turfs.filter((t) =>
      [t.name, t.slug, t.city, t.ownerEmail, t.ownerPhone, t.upiId]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q)),
    );
  }, [turfs, turfSearch]);

  const trialEntries = useMemo(() => {
    const nowMs = Date.now();
    return turfs.filter((t) => {
      const isPaid = t.subscriptionStatus === "active";
      const isTrialActive = !isPaid && Boolean(t.trialEndsAt && t.trialEndsAt > nowMs);
      if (trialFilter === "active_trial") return isTrialActive;
      if (trialFilter === "paid") return isPaid;
      if (trialFilter === "expired") return !isPaid && !isTrialActive;
      return true;
    });
  }, [turfs, trialFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.name, u.email, u.phone, u.role]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q)),
    );
  }, [users, userSearch]);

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
      label: "Active Free Trials",
      value: summary?.activeTrials ?? 0,
      icon: Sparkles,
      tone: "bg-sky-100 dark:bg-sky-900/30 text-sky-900 dark:text-sky-300",
    },
    {
      label: "Paid Subscriptions",
      value: summary?.activeSubscriptions ?? 0,
      icon: CreditCard,
      tone: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-900 dark:text-emerald-300",
    },
    {
      label: "Registered Users",
      value: summary?.totalUsers ?? 0,
      icon: Users,
      tone: "bg-violet-100 dark:bg-violet-900/30 text-violet-900 dark:text-violet-300",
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
  ];

  const nowMs = Date.now();

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 text-zinc-900 dark:text-white flex">
      <SuperAdminNav activeTab={activeTab} onChangeTab={setActiveTab} />

      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 pt-6 pb-28 lg:pb-10 max-w-6xl mx-auto w-full space-y-6">
        {activeTab !== "profile" && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white tracking-tight">
                {activeTab === "overview"
                  ? "Platform Overview"
                  : activeTab === "turfs"
                    ? "Registered Turfs"
                    : activeTab === "trials"
                      ? "Trials & Billing"
                      : "Registered Users"}
              </h1>
              <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400 mt-0.5">
                Private Super Admin inspector (read-only)
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                void loadInspectorData(statusFilter, true);
                if (activeTab === "users") {
                  void loadUsers(null, false);
                }
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-black text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center gap-3 text-xs font-bold text-red-800 dark:text-red-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <section aria-labelledby="platform-summary-heading">
              <h2 id="platform-summary-heading" className="sr-only">
                Platform summary metrics
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                {kpiCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      className="bg-white dark:bg-zinc-900 rounded-3xl p-4 sm:p-5 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          {card.label}
                        </span>
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${card.tone}`}
                        >
                          <Icon className="w-4 h-4" aria-hidden="true" />
                        </div>
                      </div>
                      <p className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white">
                        {loading && !summary ? "—" : card.value}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Quick Navigation Cards */}
            <div className="grid sm:grid-cols-3 gap-3">
              {[
                {
                  tab: "turfs" as const,
                  title: "Inspect All Turfs",
                  desc: "View owner contacts, UPI IDs, courts & status",
                },
                {
                  tab: "trials" as const,
                  title: "Free Trials & Billing",
                  desc: "Track 30-day free trials & Dodo subscriptions",
                },
                {
                  tab: "users" as const,
                  title: "User Directory",
                  desc: "Browse registered players, admins & sub-admins",
                },
              ].map((item) => (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => setActiveTab(item.tab)}
                  className="text-left p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-lime-500 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-black text-zinc-900 dark:text-white">
                      {item.title}
                    </p>
                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                  <ChevronRight
                    className="w-4 h-4 text-zinc-400 shrink-0"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: TURFS */}
        {activeTab === "turfs" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={turfSearch}
                  onChange={(e) => setTurfSearch(e.target.value)}
                  placeholder="Search turf, slug, city, owner email or phone..."
                  className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {FILTER_OPTIONS.map((opt) => {
                  const active = statusFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setStatusFilter(opt.value)}
                      aria-pressed={active}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-black border transition-all ${
                        active
                          ? "bg-[#d9f99d] border-lime-500 text-zinc-950"
                          : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <AdminTable
              turfs={filteredTurfs}
              loading={loading}
              loadingMore={loadingMoreTurfs}
              hasMore={Boolean(nextTurfsCursor) && !turfSearch.trim()}
              onLoadMore={() => void handleLoadMoreTurfs()}
              onSelectTurf={setSelectedTurf}
            />
          </div>
        )}

        {/* TAB 3: TRIALS & BILLING */}
        {activeTab === "trials" && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {TRIAL_FILTER_OPTIONS.map((opt) => {
                const active = trialFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTrialFilter(opt.value)}
                    aria-pressed={active}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-black border transition-all ${
                      active
                        ? "bg-[#d9f99d] border-lime-500 text-zinc-950"
                        : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {loading ? (
              <div className="space-y-3" aria-busy="true">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-24 rounded-2xl bg-zinc-200 dark:bg-zinc-800 animate-pulse"
                  />
                ))}
              </div>
            ) : trialEntries.length === 0 ? (
              <div className="p-8 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center text-xs font-bold text-zinc-500 dark:text-zinc-400">
                No turfs match this trial/subscription filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {trialEntries.map((turf) => {
                  const isPaid = turf.subscriptionStatus === "active";
                  const daysLeft =
                    turf.trialEndsAt && turf.trialEndsAt > nowMs
                      ? Math.ceil(
                          (turf.trialEndsAt - nowMs) / (1000 * 60 * 60 * 24),
                        )
                      : 0;
                  const cleanPhone = (turf.ownerPhone ?? "").replace(/\D/g, "");
                  return (
                    <div
                      key={turf.id}
                      className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-black text-zinc-900 dark:text-white truncate">
                            {turf.name}
                          </p>
                          <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 truncate">
                            {turf.ownerEmail || "—"}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase shrink-0 ${
                            isPaid
                              ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-300"
                              : daysLeft > 0
                                ? "bg-sky-100 dark:bg-sky-900/30 text-sky-800 dark:text-sky-300"
                                : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                          }`}
                        >
                          {isPaid
                            ? "Paid Active"
                            : daysLeft > 0
                              ? `${daysLeft}d Trial Left`
                              : "Trial Ended"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400 block">
                            Trial Ends
                          </span>
                          <span className="font-bold text-zinc-900 dark:text-white">
                            {formatDate(turf.trialEndsAt)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400 block">
                            UPI / Advance
                          </span>
                          <span className="font-bold text-zinc-900 dark:text-white truncate block">
                            {turf.upiId || "Not set"} • ₹
                            {turf.advancePaymentAmount ?? 0}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                        <div className="flex items-center gap-1.5">
                          {cleanPhone && (
                            <>
                              <a
                                href={`tel:${cleanPhone}`}
                                aria-label={`Call ${turf.name} owner`}
                                className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 flex items-center justify-center"
                              >
                                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                              </a>
                              <a
                                href={`https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`WhatsApp ${turf.name} owner`}
                                className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 flex items-center justify-center"
                              >
                                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              </a>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedTurf(turf)}
                          className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-black text-zinc-900 dark:text-white"
                        >
                          Full Details
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: USERS */}
        {activeTab === "users" && (
          <div className="space-y-4">
            <div className="relative max-w-md">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search user name, email, phone, or role..."
                className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              />
            </div>

            {usersLoading ? (
              <div className="space-y-3" aria-busy="true">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-20 rounded-2xl bg-zinc-200 dark:bg-zinc-800 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-8 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center text-xs font-bold text-zinc-500 dark:text-zinc-400">
                No registered users found.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredUsers.map((u) => {
                  const cleanPhone = (u.phone ?? "").replace(/\D/g, "");
                  return (
                    <div
                      key={u.uid}
                      className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {u.photoURL ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={u.photoURL}
                            alt={u.name || u.email}
                            className="w-10 h-10 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-xs font-black uppercase text-zinc-700 dark:text-zinc-200 shrink-0">
                            {(u.name || u.email || "U").charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-black text-zinc-900 dark:text-white truncate">
                              {u.name || "Unnamed User"}
                            </p>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                              {u.role}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                            {u.email || "—"}
                          </p>
                          <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                            {u.phone || "No phone"} • Joined{" "}
                            {formatDate(u.createdAt)}
                          </p>
                        </div>
                      </div>

                      {cleanPhone && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={`tel:${cleanPhone}`}
                            aria-label={`Call ${u.name || u.email}`}
                            className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 flex items-center justify-center"
                          >
                            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                          <a
                            href={`https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`WhatsApp ${u.name || u.email}`}
                            className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 flex items-center justify-center"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {nextUsersCursor && !userSearch.trim() && (
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMoreUsers}
                  onClick={() => void loadUsers(nextUsersCursor, true)}
                  className="min-h-[44px] px-6 py-2.5 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {loadingMoreUsers ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Loading More...</span>
                    </>
                  ) : (
                    <span>Load More Users</span>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: PROFILE */}
        {activeTab === "profile" && <ProfileView />}
      </main>

      {selectedTurf && (
        <TurfInspectorModal
          turf={selectedTurf}
          onClose={() => setSelectedTurf(null)}
        />
      )}
    </div>
  );
}
