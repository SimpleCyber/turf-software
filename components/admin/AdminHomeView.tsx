"use client";

import { useState } from "react";
import type { Booking } from "@/app/types";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminCollectionStats, {
  type CollectionPeriodMode,
} from "@/components/admin/AdminCollectionStats";
import AdminDesktopAnalytics from "@/components/admin/AdminDesktopAnalytics";
import AdminMobileAnalytics, {
  AdminMobileBookingHistory,
} from "@/components/admin/AdminMobileAnalytics";
import type { AdminView } from "@/components/admin/AdminBottomNav";
import type { AdminTurfAccess } from "@/contexts/AuthContext";
import type { TurfAnalyticsResponse } from "@/services/adminService";

interface AdminHomeViewProps {
  pendingCounts: { football: number; cricket: number; badminton: number };
  availableSports?: string[];
  loading?: boolean;
  setSelectedSport: (sport: string) => void;
  setView: (view: AdminView) => void;
  analytics: TurfAnalyticsResponse | null;
  bookings: Booking[];
  canViewAnalytics: boolean;
  canViewPayments: boolean;
  canViewBookings: boolean;
  periodMode: CollectionPeriodMode;
  setPeriodMode: (mode: CollectionPeriodMode) => void;
  anchorDate: Date;
  setAnchorDate: (date: Date) => void;
  statsLoading?: boolean;
  onBookingClick?: (booking: Booking) => void;
  adminTurfs?: AdminTurfAccess[];
  activeTurfId?: string;
  onSelectTurf?: (turfId: string) => void;
}

/**
 * Multi-tenant Admin Dashboard Home View.
 * Coordinates bounded analytics (`analytics`), bounded day bookings (`bookings`),
 * and granular RBAC flags (`canViewAnalytics`, `canViewPayments`, `canViewBookings`).
 */
export default function AdminHomeView({
  pendingCounts,
  availableSports = [],
  loading = false,
  setSelectedSport,
  setView,
  analytics,
  bookings,
  canViewAnalytics,
  canViewPayments,
  canViewBookings,
  periodMode,
  setPeriodMode,
  anchorDate,
  setAnchorDate,
  statsLoading,
  onBookingClick,
  adminTurfs = [],
  activeTurfId,
  onSelectTurf,
}: AdminHomeViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const q = searchQuery.trim().toLowerCase();

  const filteredMobileBookings = bookings.filter((b) => {
    if (!q) return true;
    return (
      (b.userName || "").toLowerCase().includes(q) ||
      (b.userPhone || "").toLowerCase().includes(q) ||
      String(b.sport || "")
        .toLowerCase()
        .includes(q)
    );
  });

  return (
    <div className="flex-1">
      <AdminHeader
        pendingCounts={pendingCounts}
        availableSports={availableSports}
        loading={loading}
        periodMode={periodMode}
        setPeriodMode={setPeriodMode}
        anchorDate={anchorDate}
        setAnchorDate={setAnchorDate}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        adminTurfs={adminTurfs}
        activeTurfId={activeTurfId}
        onSelectTurf={onSelectTurf}
        canViewBookings={canViewBookings}
        onSportSelect={(sport) => {
          setSelectedSport(sport);
          setView("calendar");
        }}
      />

      {loading ? (
        <div className="px-4 lg:px-8 space-y-6 mb-8" aria-busy="true">
          {/* Mobile Skeleton */}
          <div className="lg:hidden space-y-5">
            <div className="bg-white dark:bg-zinc-900 rounded-3xl p-5 border border-zinc-200 dark:border-zinc-800 space-y-3 animate-pulse">
              <div className="h-3 w-32 rounded bg-zinc-200 dark:bg-zinc-800" />
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-14 rounded-2xl bg-zinc-100 dark:bg-zinc-800"
                />
              ))}
            </div>
            <div className="bg-white dark:bg-zinc-900 rounded-[36px] p-6 border border-zinc-200 dark:border-zinc-800 flex flex-col items-center gap-5 animate-pulse">
              <div className="w-40 h-40 rounded-full border-[14px] border-zinc-200 dark:border-zinc-800" />
              <div className="w-full space-y-2.5">
                <div className="h-4 rounded bg-zinc-100 dark:bg-zinc-800" />
                <div className="h-4 rounded bg-zinc-100 dark:bg-zinc-800" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 animate-pulse">
              <div className="h-24 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" />
              <div className="h-24 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" />
            </div>
          </div>

          {/* Desktop Skeleton */}
          <div className="hidden lg:block space-y-6 animate-pulse">
            <div className="flex justify-between items-center">
              <div className="h-8 w-72 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-10 w-64 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
            </div>
            <div className="grid grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-32 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800"
                />
              ))}
            </div>
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-7 h-72 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" />
              <div className="col-span-5 h-72 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800" />
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="lg:hidden">
            {canViewBookings && (
              <AdminMobileBookingHistory
                bookings={filteredMobileBookings}
                canViewPayments={canViewPayments}
                onBookingClick={onBookingClick}
              />
            )}
            {canViewAnalytics && (
              <AdminCollectionStats
                analytics={analytics}
                canViewPayments={canViewPayments}
                availableSports={availableSports}
                periodMode={periodMode}
                anchorDate={anchorDate}
                statsLoading={statsLoading}
              />
            )}
            <AdminMobileAnalytics
              analytics={analytics}
              canViewPayments={canViewPayments}
              canViewAnalytics={canViewAnalytics}
              statsLoading={statsLoading}
            />
          </div>

          <AdminDesktopAnalytics
            analytics={analytics}
            bookings={bookings}
            availableSports={availableSports}
            canViewAnalytics={canViewAnalytics}
            canViewPayments={canViewPayments}
            canViewBookings={canViewBookings}
            periodMode={periodMode}
            setPeriodMode={setPeriodMode}
            anchorDate={anchorDate}
            setAnchorDate={setAnchorDate}
            statsLoading={statsLoading}
            onBookingClick={onBookingClick}
          />
        </>
      )}
    </div>
  );
}
