"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Loader2,
  MessageCircle,
  Phone,
  PlusCircle,
  ShieldAlert,
} from "lucide-react";
import type { Booking } from "@/app/types";
import ProfileView from "@/components/ProfileView";
import ReviewModal from "@/components/ReviewModal";
import AdminBottomNav, {
  AdminSidebar,
  type AdminView,
} from "@/components/admin/AdminBottomNav";
import AdminCalendarView from "@/components/admin/AdminCalendarView";
import type { CollectionPeriodMode } from "@/components/admin/AdminCollectionStats";
import AdminGroundsManager from "@/components/admin/AdminGroundsManager";
import AdminHomeView from "@/components/admin/AdminHomeView";
import AdminSettings from "@/components/admin/AdminSettings";
import BillingStatusBanner from "@/components/admin/BillingStatusBanner";
import SubAdminManager from "@/components/admin/SubAdminManager";
import BookingModal from "@/components/user/BookingModal";
import { useAuth } from "@/contexts/AuthContext";
import { useBookings } from "@/hooks/useBookings";
import { useCourts } from "@/hooks/useCourts";
import {
  getSubAdmins,
  getTurfAnalytics,
  type AnalyticsRange,
  type SerializedMember,
  type TurfAnalyticsResponse,
} from "@/services/adminService";
import { getBillingStatus } from "@/services/billingService";
import { createBooking } from "@/services/bookingService";
import { getCourtsForSport } from "@/services/courtService";
import {
  getTurfSettings,
  type SerializedTurf,
} from "@/services/settingsService";
import type {
  SportType,
  SubAdminPermissions,
  TenantRole,
} from "@/types/firebase";

const EMPTY_PERMISSIONS: SubAdminPermissions = {
  canViewBookings: false,
  canManageBookings: false,
  canManageCourts: false,
  canViewPayments: false,
  canManageQrUpi: false,
  canViewAnalytics: false,
  canManageSettings: false,
  canManageSubAdmins: false,
};

function formatTurfDate(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function buildDateOptions(timezone: string): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  const base = new Date();
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(base.getTime() + i * 24 * 60 * 60 * 1000);
    const value = formatTurfDate(d, timezone);
    const label =
      i === 0
        ? "Today"
        : i === 1
          ? "Tomorrow"
          : d.toLocaleDateString("en-US", {
              weekday: "short",
              day: "numeric",
              month: "short",
            });
    options.push({ value, label });
  }
  return options;
}

function periodModeToAnalyticsRange(mode: CollectionPeriodMode): AnalyticsRange {
  if (mode === "monthly") return "month";
  if (mode === "yearly") return "year";
  return "today";
}

function AdminDashboardContent() {
  const {
    user,
    userData,
    adminTurfs,
    loading: authLoading,
    refreshAuthData,
  } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlTurfId = searchParams.get("turfId")?.trim() || "";
  const isBillingReturn = searchParams.get("billing") === "return";

  const activeMemberships = useMemo(
    () => adminTurfs.filter((t) => t.isActive !== false),
    [adminTurfs],
  );

  // Resolve active turfId: prefer URL ?turfId=... if user is an active member, else first active turf.
  const activeMembership = useMemo(() => {
    if (activeMemberships.length === 0) return null;
    if (urlTurfId) {
      const matched = activeMemberships.find((t) => t.turfId === urlTurfId);
      if (matched) return matched;
    }
    return activeMemberships[0];
  }, [activeMemberships, urlTurfId]);

  const activeTurfId = activeMembership?.turfId || "";

  // Sync URL ?turfId=... when auto-selecting a turf.
  useEffect(() => {
    if (activeTurfId && urlTurfId !== activeTurfId) {
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.set("turfId", activeTurfId);
      router.replace(`/admin?${nextParams.toString()}`, { scroll: false });
    }
  }, [activeTurfId, urlTurfId, searchParams, router]);

  const urlTab = searchParams.get("tab") as AdminView | null;
  const [view, setViewState] = useState<AdminView>(() =>
    urlTab &&
    ["home", "calendar", "courts", "settings", "profile"].includes(urlTab)
      ? urlTab
      : "home",
  );

  const [settingsResetTrigger, setSettingsResetTrigger] = useState(0);
  const [courtsResetTrigger, setCourtsResetTrigger] = useState(0);

  const setView = useCallback(
    (nextView: AdminView) => {
      if (nextView === view) {
        if (nextView === "settings") {
          setSettingsResetTrigger((c) => c + 1);
        } else if (nextView === "courts") {
          setCourtsResetTrigger((c) => c + 1);
        }
      }
      setViewState(nextView);
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.set("tab", nextView);
      if (activeTurfId) {
        nextParams.set("turfId", activeTurfId);
      }
      router.replace(`/admin?${nextParams.toString()}`, { scroll: false });
    },
    [view, searchParams, activeTurfId, router],
  );
  const [selectedSport, setSelectedSport] = useState("Football");
  const [reviewingBooking, setReviewingBooking] = useState<Booking | null>(
    null,
  );

  const [turf, setTurf] = useState<SerializedTurf | null>(null);
  const [role, setRole] = useState<TenantRole>(
    activeMembership?.role ?? "sub_admin",
  );
  const [permissions, setPermissions] = useState<SubAdminPermissions>(
    activeMembership?.permissions ?? EMPTY_PERMISSIONS,
  );
  const [settingsLoading, setSettingsLoading] = useState<boolean>(
    Boolean(activeTurfId),
  );
  const [settingsError, setSettingsError] = useState<string | null>(null);

  // Billing return & pending reconciliation polling state
  const [isPollingBilling, setIsPollingBilling] = useState(false);
  const [billingNotice, setBillingNotice] = useState<string | null>(null);
  const pollingActiveRef = useRef(false);

  // Walk-in booking modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newBookingStart, setNewBookingStart] = useState("10:00");
  const [newBookingEnd, setNewBookingEnd] = useState("11:00");
  const [selectedCourtId, setSelectedCourtId] = useState("");
  const [actionAlert, setActionAlert] = useState<string | null>(null);

  // Analytics & date state
  const [periodMode, setPeriodMode] = useState<CollectionPeriodMode>("daily");
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [analytics, setAnalytics] = useState<TurfAnalyticsResponse | null>(
    null,
  );
  const [statsLoading, setStatsLoading] = useState(false);
  const [staffDirectory, setStaffDirectory] = useState<SerializedMember[]>([]);

  const handleSelectTurf = useCallback(
    (nextTurfId: string) => {
      const targetMembership = activeMemberships.find(
        (t) => t.turfId === nextTurfId,
      );
      setReviewingBooking(null);
      setIsModalOpen(false);
      setTurf(null);
      setAnalytics(null);
      setSettingsError(null);
      setBillingNotice(null);
      setActionAlert(null);
      setRole(targetMembership?.role ?? "sub_admin");
      setPermissions(targetMembership?.permissions ?? EMPTY_PERMISSIONS);
      setSettingsLoading(true);
      router.replace(`/admin?turfId=${encodeURIComponent(nextTurfId)}`, {
        scroll: false,
      });
    },
    [activeMemberships, router],
  );

  // Derived active-turf snapshot: prevents briefly flashing the previous turf's
  // BillingStatusBanner or permissions while `getTurfSettings(activeTurfId)` is loading.
  const isActiveTurfLoaded = Boolean(turf && turf.id === activeTurfId);
  const effectiveTurf = isActiveTurfLoaded ? turf : null;
  const effectiveRole = isActiveTurfLoaded
    ? role
    : (activeMembership?.role ?? "sub_admin");
  const effectivePermissions = isActiveTurfLoaded
    ? permissions
    : (activeMembership?.permissions ?? EMPTY_PERMISSIONS);
  const effectiveSettingsLoading =
    settingsLoading || (Boolean(activeTurfId) && !isActiveTurfLoaded);

  const timezone = effectiveTurf?.timezone || "Asia/Kolkata";
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    formatTurfDate(new Date(), "Asia/Kolkata"),
  );

  const loadTurfDetails = useCallback(async (silent = false) => {
    if (!activeTurfId) {
      setTurf(null);
      setSettingsLoading(false);
      return;
    }
    if (!silent) {
      setSettingsLoading(true);
    }
    setSettingsError(null);
    try {
      const data = await getTurfSettings(activeTurfId);
      setTurf(data.turf);
      setRole(data.role);
      setPermissions(data.permissions);
      setSelectedDate(
        formatTurfDate(new Date(), data.turf.timezone || "Asia/Kolkata"),
      );
      if (data.role === "sub_admin") {
        getSubAdmins(activeTurfId)
          .then((res) => setStaffDirectory(res.members ?? []))
          .catch(() => setStaffDirectory([]));
      } else {
        setStaffDirectory([]);
      }
    } catch (err) {
      setSettingsError(
        err instanceof Error ? err.message : "Failed to load turf settings.",
      );
    } finally {
      setSettingsLoading(false);
    }
  }, [activeTurfId]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          return loadTurfDetails();
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [loadTurfDetails]);

  // Poll Dodo billing status on ?billing=return or when subscription is pending (up to 6 attempts every 2s).
  useEffect(() => {
    if (!activeTurfId || !turf) return;
    const subStatus = turf.subscription?.status;
    const shouldPoll =
      isBillingReturn && (turf.status !== "published" || subStatus !== "active");
    const shouldPollPending = !isBillingReturn && subStatus === "pending";

    if (!shouldPoll && !shouldPollPending) {
      return;
    }
    if (pollingActiveRef.current) return;

    pollingActiveRef.current = true;
    let cancelled = false;
    setIsPollingBilling(true);

    const runPoll = async () => {
      for (let attempt = 1; attempt <= 6; attempt += 1) {
        if (cancelled) return;
        try {
          const status = await getBillingStatus(activeTurfId);
          if (
            status.turfStatus === "published" &&
            status.subscriptionStatus === "active"
          ) {
            if (cancelled) return;
            setBillingNotice(
              "Subscription active! Your turf is now published and accepting bookings.",
            );
            await Promise.all([refreshAuthData(), loadTurfDetails(true)]);
            if (isBillingReturn) {
              router.replace(`/admin?turfId=${encodeURIComponent(activeTurfId)}`, {
                scroll: false,
              });
            }
            return;
          }
          if (status.lastPaymentStatus === "failed") {
            setBillingNotice(
              "Recent subscription payment failed. Please retry checkout to publish your turf.",
            );
            return;
          }
        } catch {
          // Continue polling transiently; webhook may still be processing.
        }

        if (attempt < 6) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }

      if (!cancelled && isBillingReturn) {
        setBillingNotice(
          "Payment confirmation is still pending. Click Refresh in a moment if your turf is not published yet.",
        );
      }
    };

    void runPoll().finally(() => {
      pollingActiveRef.current = false;
      if (!cancelled) {
        setIsPollingBilling(false);
      }
    });

    return () => {
      cancelled = true;
      pollingActiveRef.current = false;
    };
  }, [
    activeTurfId,
    turf,
    isBillingReturn,
    refreshAuthData,
    loadTurfDetails,
    router,
  ]);

  const handleManualBillingRefresh = async () => {
    if (!activeTurfId) return;
    setIsPollingBilling(true);
    try {
      const status = await getBillingStatus(activeTurfId);
      if (
        status.turfStatus === "published" &&
        status.subscriptionStatus === "active"
      ) {
        setBillingNotice("Subscription active! Turf is published.");
      }
      await Promise.all([refreshAuthData(), loadTurfDetails(true)]);
    } catch (err) {
      setBillingNotice(
        err instanceof Error ? err.message : "Could not refresh billing status.",
      );
    } finally {
      setIsPollingBilling(false);
    }
  };

  // Compute RBAC-allowed views from the active turf's effective permissions
  const allowedViews = useMemo<AdminView[]>(() => {
    const list: AdminView[] = [];
    if (
      effectivePermissions.canViewBookings ||
      effectivePermissions.canViewAnalytics
    ) {
      list.push("home");
    }
    if (effectivePermissions.canViewBookings) {
      list.push("calendar");
    }
    if (effectivePermissions.canManageCourts) {
      list.push("courts");
    }
    if (
      effectiveRole === "turf_admin" &&
      (effectivePermissions.canManageSettings ||
        effectivePermissions.canManageQrUpi ||
        effectivePermissions.canManageSubAdmins)
    ) {
      list.push("settings");
    }
    list.push("profile");
    return list;
  }, [effectivePermissions, effectiveRole]);

  const effectiveView = allowedViews.includes(view)
    ? view
    : (allowedViews[0] ?? "profile");

  // Bounded turf-scoped courts & single-day bookings
  const {
    courts,
    loading: courtsLoading,
    refresh: refreshCourts,
  } = useCourts({
    turfId: activeTurfId || null,
    mode: "admin",
    enabled: Boolean(activeTurfId),
  });

  const {
    groundBookings,
    allBookings,
    loading: bookingsLoading,
    refresh: refreshBookings,
  } = useBookings({
    turfId: activeTurfId || null,
    date: selectedDate,
    mode: "admin",
    timezone,
    enabled: Boolean(
      activeTurfId && isActiveTurfLoaded && effectivePermissions.canViewBookings,
    ),
  });

  // Bounded pre-aggregated analytics (fetched only when canViewAnalytics)
  const loadAnalytics = useCallback(async (silent = false) => {
    if (
      !activeTurfId ||
      !isActiveTurfLoaded ||
      !effectivePermissions.canViewAnalytics
    ) {
      setAnalytics(null);
      return;
    }
    if (!silent) {
      setStatsLoading(true);
    }
    try {
      const range = periodModeToAnalyticsRange(periodMode);
      const anchorDateStr = formatTurfDate(anchorDate, timezone);
      const data = await getTurfAnalytics(activeTurfId, range, anchorDateStr);
      setAnalytics(data);
    } catch {
      setAnalytics(null);
    } finally {
      setStatsLoading(false);
    }
  }, [
    activeTurfId,
    isActiveTurfLoaded,
    effectivePermissions.canViewAnalytics,
    periodMode,
    anchorDate,
    timezone,
  ]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          return loadAnalytics();
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [loadAnalytics]);

  const availableSports = useMemo(() => {
    return Array.from(
      new Set(
        courts
          .filter((c) => c.isActive)
          .flatMap((c) => c.allowedSports || []),
      ),
    );
  }, [courts]);

  const effectiveSelectedSport = useMemo(() => {
    if (
      availableSports.length > 0 &&
      !availableSports.includes(selectedSport.toUpperCase() as SportType)
    ) {
      const first = availableSports[0];
      const upper = first.toUpperCase();
      return upper === "BADMINTON"
        ? "Badminton"
        : upper === "CRICKET"
          ? "Cricket"
          : upper === "FOOTBALL"
            ? "Football"
            : upper === "SWIMMING POOL"
              ? "Swimming Pool"
              : first.charAt(0) + first.slice(1).toLowerCase();
    }
    return selectedSport;
  }, [availableSports, selectedSport]);

  const sportCourts = useMemo(
    () => getCourtsForSport(courts, effectiveSelectedSport),
    [courts, effectiveSelectedSport],
  );

  const dateOptions = useMemo(() => buildDateOptions(timezone), [timezone]);

  const pendingCounts = useMemo(() => {
    const counts = { football: 0, cricket: 0, badminton: 0 };
    for (const b of allBookings) {
      if (b.status !== "PAYMENT_SUBMITTED") continue;
      const sp = String(b.sport || "").toUpperCase();
      if (sp === "FOOTBALL") counts.football += 1;
      else if (sp === "CRICKET") counts.cricket += 1;
      else if (sp === "BADMINTON") counts.badminton += 1;
    }
    // Keep groundBookings referenced cleanly for sport totals
    void groundBookings;
    return counts;
  }, [allBookings, groundBookings]);

  const openHour = effectiveTurf?.operatingHours?.openHour ?? 6;
  const closeHour = Math.min(
    24,
    effectiveTurf?.operatingHours?.closeHour ?? 24,
  );

  const handleSlotClick = (hour: number, courtId: string) => {
    if (!effectivePermissions.canManageBookings || !effectiveTurf) return;
    if (effectiveTurf.status !== "published") {
      setActionAlert(
        "Walk-in and online bookings are disabled until this turf's monthly subscription is active and published.",
      );
      return;
    }

    setActionAlert(null);
    const startStr = `${String(hour).padStart(2, "0")}:00`;
    const endHour = Math.min(closeHour, hour + 1);
    const endStr =
      endHour === 24 ? "00:00" : `${String(endHour).padStart(2, "0")}:00`;

    setNewBookingStart(startStr);
    setNewBookingEnd(endStr);
    setSelectedCourtId(courtId);
    setIsModalOpen(true);
  };

  const handleInitiateBooking = async () => {
    if (!user || !effectiveTurf || !effectivePermissions.canManageBookings) {
      return;
    }
    const specificCourtId = selectedCourtId || sportCourts[0]?.id;
    if (!specificCourtId) {
      throw new Error("No active court available for this sport.");
    }

    await createBooking(effectiveTurf.id, {
      courtId: specificCourtId,
      sport: effectiveSelectedSport.toUpperCase() as SportType,
      date: selectedDate,
      startTime: newBookingStart,
      endTime: newBookingEnd,
      userName: userData?.name || user.displayName || "Walk-in Customer",
      userPhone: userData?.phone || effectiveTurf.adminDetails?.phone || "",
      isAdminBooking: true,
    });

    setIsModalOpen(false);
    await Promise.all([refreshBookings(), loadAnalytics(true)]);
  };

  if (authLoading) {
    return (
      <div
        role="status"
        aria-label="Loading admin dashboard"
        className="min-h-screen flex items-center justify-center bg-[#f8fafc] dark:bg-zinc-950"
      >
        <Loader2 className="w-10 h-10 text-lime-600 animate-spin" aria-hidden="true" />
      </div>
    );
  }

  // Empty state when authenticated user has no admin turfs yet
  if (activeMemberships.length === 0) {
    return (
      <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 text-zinc-900 dark:text-white">
        <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <span className="text-base font-black text-zinc-900 dark:text-white">
              TurfFlow Admin
            </span>
            <nav aria-label="Empty state navigation" className="flex items-center gap-2">
              <Link
                href="/"
                className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-black text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Booking Home
              </Link>
            </nav>
          </div>
        </header>

        <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
          <section
            aria-labelledby="empty-admin-heading"
            className="bg-white dark:bg-zinc-900 rounded-[32px] p-8 sm:p-10 border border-zinc-200 dark:border-zinc-800 shadow-sm text-center space-y-5"
          >
            <div className="w-16 h-16 rounded-2xl bg-[#d9f99d] flex items-center justify-center mx-auto">
              <Building2 className="w-8 h-8 text-zinc-950" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h1
                id="empty-admin-heading"
                className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white"
              >
                No Turfs Linked to Your Account
              </h1>
              <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300 max-w-md mx-auto">
                Launch your multi-tenant turf booking page in minutes, or sign
                in with an email invited as a Sub-Admin.
              </p>
            </div>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Link
                href="/onboarding"
                className="min-h-[48px] px-6 py-3 rounded-2xl bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 text-sm font-black inline-flex items-center gap-2 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
              >
                <PlusCircle className="w-5 h-5" aria-hidden="true" />
                <span>List Your Turf</span>
              </Link>
              <Link
                href="/"
                className="min-h-[48px] px-6 py-3 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white text-sm font-black inline-flex items-center"
              >
                Browse Published Turfs
              </Link>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 text-zinc-900 dark:text-white pb-24 lg:pb-0 lg:flex">
      <AdminSidebar
        view={effectiveView}
        setView={setView}
        allowedViews={allowedViews}
        adminTurfs={activeMemberships}
        activeTurfId={activeTurfId}
        onSelectTurf={handleSelectTurf}
        activeTurfSlug={effectiveTurf?.slug}
        isActiveTurfPublished={effectiveTurf?.status === "published"}
      />

      <div className="flex-1 min-w-0 max-w-7xl mx-auto flex flex-col">
        <main className="flex-1 flex flex-col min-w-0">
          {/* Subscription & Publication Banner (rendered only for matched active turf) */}
          {effectiveTurf && (
            <div className="px-4 sm:px-6 pt-5">
              <BillingStatusBanner
                turf={effectiveTurf}
                role={effectiveRole}
                isPollingBilling={isPollingBilling}
                billingNotice={billingNotice}
                onRefreshStatus={handleManualBillingRefresh}
              />
            </div>
          )}

          {settingsError && (
            <div className="px-4 sm:px-6 pt-4">
              <div
                role="alert"
                className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center gap-2.5 text-xs font-bold text-red-800 dark:text-red-200"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{settingsError}</span>
              </div>
            </div>
          )}

          {actionAlert && (
            <div className="px-4 sm:px-6 pt-4">
              <div
                role="alert"
                className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 flex items-center gap-2.5 text-xs font-bold text-amber-900 dark:text-amber-200"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{actionAlert}</span>
              </div>
            </div>
          )}

          {effectiveView === "home" && (
            <AdminHomeView
              pendingCounts={pendingCounts}
              availableSports={availableSports}
              loading={
                effectiveSettingsLoading || courtsLoading || bookingsLoading
              }
              setSelectedSport={setSelectedSport}
              setView={setView}
              analytics={analytics}
              bookings={allBookings}
              canViewAnalytics={
                effectiveRole === "turf_admin" &&
                effectivePermissions.canViewAnalytics
              }
              canViewPayments={effectivePermissions.canViewPayments}
              canViewBookings={effectivePermissions.canViewBookings}
              periodMode={periodMode}
              setPeriodMode={setPeriodMode}
              anchorDate={anchorDate}
              setAnchorDate={setAnchorDate}
              statsLoading={statsLoading}
              adminTurfs={activeMemberships}
              activeTurfId={activeTurfId}
              onSelectTurf={handleSelectTurf}
              onBookingClick={(booking) => setReviewingBooking(booking)}
            />
          )}

          {effectiveView === "calendar" &&
            effectivePermissions.canViewBookings && (
              <AdminCalendarView
                selectedSport={effectiveSelectedSport}
                setSelectedSport={setSelectedSport}
                availableSports={availableSports}
                pendingCounts={pendingCounts}
                courts={sportCourts}
                allBookings={allBookings}
                selectedDate={selectedDate}
                dateOptions={dateOptions}
                onSelectDate={setSelectedDate}
                timezone={timezone}
                loading={
                  effectiveSettingsLoading || courtsLoading || bookingsLoading
                }
                openHour={openHour}
                closeHour={closeHour}
                canManageBookings={effectivePermissions.canManageBookings}
                setReviewingBooking={(booking) => setReviewingBooking(booking)}
                handleSlotClick={handleSlotClick}
              />
            )}

          {effectiveView === "courts" &&
            effectivePermissions.canManageCourts &&
            activeTurfId && (
              <AdminGroundsManager
                turfId={activeTurfId}
                turf={effectiveTurf}
                courts={courts}
                loading={effectiveSettingsLoading || courtsLoading}
                isSubAdmin={effectiveRole === "sub_admin"}
                canManageSettings={effectivePermissions.canManageSettings}
                canManageQrUpi={effectivePermissions.canManageQrUpi}
                resetTrigger={courtsResetTrigger}
                onTurfUpdated={(updatedTurf) => {
                  setTurf(updatedTurf);
                  void refreshAuthData();
                }}
                onRefresh={async () => {
                  await Promise.all([refreshCourts(), loadTurfDetails(true)]);
                }}
              />
            )}

          {effectiveView === "settings" &&
            effectiveRole === "turf_admin" &&
            effectiveTurf &&
            (effectivePermissions.canManageSettings ||
              effectivePermissions.canManageQrUpi ||
              effectivePermissions.canManageSubAdmins) && (
              <AdminSettings
                key={effectiveTurf.id}
                turf={effectiveTurf}
                canManageSettings={effectivePermissions.canManageSettings}
                canManageQrUpi={effectivePermissions.canManageQrUpi}
                canManageSubAdmins={effectivePermissions.canManageSubAdmins}
                resetTrigger={settingsResetTrigger}
                onSaved={(updatedTurf) => {
                  setTurf(updatedTurf);
                  void refreshAuthData();
                }}
              />
            )}

          {effectiveView === "profile" && (
            <div className="space-y-6 pb-20">
              {effectiveRole === "sub_admin" ? (
                <div className="px-4 sm:px-6 pt-6 max-w-2xl mx-auto space-y-6">
                  <ProfileView />
                  <div className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-6 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-4">
                    <h2 className="text-xl font-black text-zinc-900 dark:text-white">
                      Staff Profile
                    </h2>

                    <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {(() => {
                          const owner = staffDirectory.find(
                            (m) => m.role === "turf_admin",
                          );
                          const ownerName =
                            owner?.name ||
                            effectiveTurf?.name ||
                            activeMembership?.turfName ||
                            "Turf Admin";
                          return owner?.photoURL ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={owner.photoURL}
                              alt={ownerName}
                              className="w-10 h-10 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-zinc-200 dark:bg-zinc-700 flex items-center justify-center text-sm font-black text-zinc-800 dark:text-zinc-200 shrink-0 uppercase">
                              {ownerName.charAt(0)}
                            </div>
                          );
                        })()}
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400">
                            Turf Admin
                          </p>
                          <p className="font-black text-sm text-zinc-900 dark:text-white mt-0.5 truncate">
                            {staffDirectory.find((m) => m.role === "turf_admin")?.name ||
                              effectiveTurf?.name ||
                              activeMembership?.turfName ||
                              "Turf Admin"}
                          </p>
                          <p className="font-bold text-xs text-zinc-600 dark:text-zinc-300 mt-0.5">
                            {effectiveTurf?.adminDetails?.phone ||
                              staffDirectory.find((m) => m.role === "turf_admin")?.phone ||
                              "—"}
                          </p>
                        </div>
                      </div>
                      {(effectiveTurf?.adminDetails?.phone ||
                        staffDirectory.find((m) => m.role === "turf_admin")?.phone) && (() => {
                          const adminPhone =
                            effectiveTurf?.adminDetails?.phone ||
                            staffDirectory.find((m) => m.role === "turf_admin")?.phone ||
                            "";
                          const digits = adminPhone.replace(/\D/g, "");
                          return (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <a
                                href={`tel:${adminPhone}`}
                                aria-label="Call Turf Admin"
                                className="min-w-[40px] min-h-[40px] rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center"
                              >
                                <Phone className="w-4 h-4" aria-hidden="true" />
                              </a>
                              <a
                                href={`https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Chat on WhatsApp with Turf Admin"
                                className="min-w-[40px] min-h-[40px] rounded-xl bg-lime-100 dark:bg-lime-900/30 border border-lime-300 dark:border-lime-800 text-lime-900 dark:text-lime-300 hover:opacity-90 flex items-center justify-center"
                              >
                                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                              </a>
                            </div>
                          );
                        })()}
                    </div>

                    {staffDirectory.filter((m) => m.role === "sub_admin" && m.isActive).length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400">
                          Sub-Admins
                        </p>
                        <div className="space-y-2">
                          {staffDirectory
                            .filter((m) => m.role === "sub_admin" && m.isActive)
                            .map((member) => {
                              const digits = (member.phone || "").replace(/\D/g, "");
                              return (
                                <div
                                  key={member.uid}
                                  className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    {member.photoURL ? (
                                      /* eslint-disable-next-line @next/next/no-img-element */
                                      <img
                                        src={member.photoURL}
                                        alt={member.name}
                                        className="w-9 h-9 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                                      />
                                    ) : (
                                      <div className="w-9 h-9 rounded-xl bg-zinc-200 dark:bg-zinc-700 flex items-center justify-center text-xs font-black text-zinc-800 dark:text-zinc-200 shrink-0 uppercase">
                                        {(member.name || "S").charAt(0)}
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <p className="font-black text-sm text-zinc-900 dark:text-white truncate">
                                        {member.name}
                                      </p>
                                      <p className="font-bold text-xs text-zinc-600 dark:text-zinc-300">
                                        {member.phone || "No phone"}
                                      </p>
                                    </div>
                                  </div>
                                  {member.phone && (
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <a
                                        href={`tel:${member.phone}`}
                                        aria-label={`Call ${member.name}`}
                                        className="min-w-[40px] min-h-[40px] rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center"
                                      >
                                        <Phone className="w-4 h-4" aria-hidden="true" />
                                      </a>
                                      <a
                                        href={`https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`Chat on WhatsApp with ${member.name}`}
                                        className="min-w-[40px] min-h-[40px] rounded-xl bg-lime-100 dark:bg-lime-900/30 border border-lime-300 dark:border-lime-800 text-lime-900 dark:text-lime-300 hover:opacity-90 flex items-center justify-center"
                                      >
                                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                                      </a>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="px-4 sm:px-6 pt-6">
                  <ProfileView />
                </div>
              )}
            </div>
          )}
        </main>

        {reviewingBooking && effectiveTurf && (
          <ReviewModal
            booking={reviewingBooking}
            turfId={effectiveTurf.id}
            turfName={effectiveTurf.name}
            adminPhone={effectiveTurf.adminDetails?.phone || ""}
            courts={courts}
            isAdmin={true}
            canViewPayments={effectivePermissions.canViewPayments}
            canManageBookings={effectivePermissions.canManageBookings}
            onClose={() => setReviewingBooking(null)}
            onUpdate={() => {
              void Promise.all([refreshBookings(), loadAnalytics(true)]);
            }}
          />
        )}

        {isModalOpen &&
          effectiveTurf &&
          effectivePermissions.canManageBookings && (
            <BookingModal
              selectedSport={effectiveSelectedSport}
              setSelectedSport={setSelectedSport}
              courts={sportCourts}
              selectedCourtId={selectedCourtId || sportCourts[0]?.id || ""}
              setSelectedCourtId={setSelectedCourtId}
              newBookingStart={newBookingStart}
              setNewBookingStart={setNewBookingStart}
              newBookingEnd={newBookingEnd}
              setNewBookingEnd={setNewBookingEnd}
              onClose={() => setIsModalOpen(false)}
              onConfirm={handleInitiateBooking}
              existingBookings={allBookings.filter(
                (b) => b.date === selectedDate,
              )}
              reservationFee={effectiveTurf.paymentConfig.advancePaymentAmount}
              pricingDefaults={effectiveTurf.pricingDefaults}
              paymentConfig={effectiveTurf.paymentConfig}
              openHour={openHour}
              closeHour={closeHour}
              availableSports={availableSports}
              selectedDateStr={selectedDate}
              timezone={timezone}
              isAdmin={true}
            />
          )}

        <AdminBottomNav
          view={effectiveView}
          setView={setView}
          allowedViews={allowedViews}
        />
      </div>
    </div>
  );
}

/**
 * Multi-tenant Turf Admin & Sub-Admin Dashboard (`/admin`).
 * Wraps `useSearchParams()` inside `<Suspense>` to satisfy Next.js App Router rules.
 */
export default function AdminDashboard() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-label="Loading Turf Admin dashboard"
          className="min-h-screen flex items-center justify-center bg-[#f8fafc] dark:bg-zinc-950"
        >
          <Loader2 className="w-10 h-10 text-lime-600 animate-spin" aria-hidden="true" />
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
