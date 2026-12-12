import { useState } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminCollectionStats, {
  CollectionPeriodMode,
} from "@/components/admin/AdminCollectionStats";
import AdminDesktopAnalytics, {
  AnalyticsBooking,
  RegisteredUserSummary,
} from "@/components/admin/AdminDesktopAnalytics";
import AdminMobileAnalytics, {
  AdminMobileBookingHistory,
} from "@/components/admin/AdminMobileAnalytics";
import { AdminView } from "@/components/admin/AdminBottomNav";

interface AdminHomeViewProps {
  pendingCounts: { football: number; badminton: number };
  availableSports?: string[];
  loading?: boolean;
  setSelectedSport: (sport: string) => void;
  setView: (view: AdminView) => void;
  stats: any;
  periodBookings: AnalyticsBooking[];
  historyBookings?: AnalyticsBooking[];
  registeredUsers: RegisteredUserSummary[];
  periodMode: CollectionPeriodMode;
  setPeriodMode: (mode: CollectionPeriodMode) => void;
  anchorDate: Date;
  setAnchorDate: (date: Date) => void;
  statsLoading?: boolean;
  onBookingClick?: (booking: any) => void;
}

export default function AdminHomeView({
  pendingCounts,
  availableSports = [],
  loading = false,
  setSelectedSport,
  setView,
  stats,
  periodBookings,
  historyBookings,
  registeredUsers,
  periodMode,
  setPeriodMode,
  anchorDate,
  setAnchorDate,
  statsLoading,
  onBookingClick,
}: AdminHomeViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const q = searchQuery.trim().toLowerCase();
  const filteredMobileHistory = (historyBookings ?? periodBookings).filter(
    (b) => {
      if (!q) return true;
      return (
        (b.userName || "").toLowerCase().includes(q) ||
        (b.userPhone || "").toLowerCase().includes(q) ||
        (b.sport || "").toLowerCase().includes(q)
      );
    },
  );

  return (
    <main className="flex-1 overflow-y-auto no-scrollbar">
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
        onSportSelect={(sport) => {
          setSelectedSport(sport);
          setView("calendar");
        }}
      />

      {loading ? (
        <div className="px-5 space-y-6 mb-8">
          <div className="h-72 rounded-[40px] bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
        </div>
      ) : (
        <>
          <div className="lg:hidden">
            <AdminMobileBookingHistory
              historyBookings={filteredMobileHistory}
              onBookingClick={onBookingClick}
            />
            <AdminCollectionStats
              stats={stats}
              availableSports={availableSports}
              periodMode={periodMode}
              anchorDate={anchorDate}
              statsLoading={statsLoading}
            />
            <AdminMobileAnalytics
              bookings={periodBookings}
              registeredUsers={registeredUsers}
              periodMode={periodMode}
              anchorDate={anchorDate}
              statsLoading={statsLoading}
            />
          </div>

          <AdminDesktopAnalytics
            bookings={periodBookings}
            historyBookings={historyBookings}
            registeredUsers={registeredUsers}
            availableSports={availableSports}
            periodMode={periodMode}
            setPeriodMode={setPeriodMode}
            anchorDate={anchorDate}
            setAnchorDate={setAnchorDate}
            statsLoading={statsLoading}
            onBookingClick={onBookingClick}
          />
        </>
      )}
    </main>
  );
}
