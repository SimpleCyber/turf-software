import AdminHeader from "@/components/admin/AdminHeader";
import AdminCollectionStats, {
  CollectionPeriodMode,
} from "@/components/admin/AdminCollectionStats";
import { AdminView } from "@/components/admin/AdminBottomNav";

interface AdminHomeViewProps {
  pendingCounts: { football: number; badminton: number };
  availableSports?: string[];
  loading?: boolean;
  setSelectedSport: (sport: string) => void;
  setView: (view: AdminView) => void;
  stats: any;
  periodMode: CollectionPeriodMode;
  setPeriodMode: (mode: CollectionPeriodMode) => void;
  anchorDate: Date;
  setAnchorDate: (date: Date) => void;
  statsLoading?: boolean;
}

export default function AdminHomeView({
  pendingCounts,
  availableSports = [],
  loading = false,
  setSelectedSport,
  setView,
  stats,
  periodMode,
  setPeriodMode,
  anchorDate,
  setAnchorDate,
  statsLoading,
}: AdminHomeViewProps) {
  return (
    <main className="flex-1 overflow-y-auto no-scrollbar">
      <AdminHeader
        pendingCounts={pendingCounts}
        availableSports={availableSports}
        loading={loading}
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
        <AdminCollectionStats
          stats={stats}
          availableSports={availableSports}
          periodMode={periodMode}
          setPeriodMode={setPeriodMode}
          anchorDate={anchorDate}
          setAnchorDate={setAnchorDate}
          statsLoading={statsLoading}
        />
      )}
    </main>
  );
}
