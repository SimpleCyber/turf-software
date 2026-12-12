import AdminHeader from "@/components/admin/AdminHeader";
import AdminCollectionStats from "@/components/admin/AdminCollectionStats";
import AdminSettings from "@/components/admin/AdminSettings";
import { AdminView } from "@/components/admin/AdminBottomNav";

interface AdminHomeViewProps {
  pendingCounts: { football: number; badminton: number };
  setSelectedSport: (sport: string) => void;
  setView: (view: AdminView) => void;
  stats: any;
  advancePayment: number;
  setAdvancePayment: (val: number) => void;
  upiId: string;
  setUpiId: (val: string) => void;
  adminPhone: string;
  setAdminPhone: (val: string) => void;
  priceCricket: number;
  setPriceCricket: (val: number) => void;
  priceFootball: number;
  setPriceFootball: (val: number) => void;
  priceBadminton: number;
  setPriceBadminton: (val: number) => void;
  openHour: number;
  setOpenHour: (val: number) => void;
  closeHour: number;
  setCloseHour: (val: number) => void;
  handleUpdateSettings: () => Promise<void>;
  isUpdatingSettings: boolean;
  showSaveSuccess: boolean;
}

export default function AdminHomeView({
  pendingCounts,
  setSelectedSport,
  setView,
  stats,
  advancePayment,
  setAdvancePayment,
  upiId,
  setUpiId,
  adminPhone,
  setAdminPhone,
  priceCricket,
  setPriceCricket,
  priceFootball,
  setPriceFootball,
  priceBadminton,
  setPriceBadminton,
  openHour,
  setOpenHour,
  closeHour,
  setCloseHour,
  handleUpdateSettings,
  isUpdatingSettings,
  showSaveSuccess,
}: AdminHomeViewProps) {
  return (
    <main className="flex-1 overflow-y-auto no-scrollbar">
      <AdminHeader
        pendingCounts={pendingCounts}
        onSportSelect={(sport) => {
          setSelectedSport(sport);
          setView("calendar");
        }}
      />

      <AdminCollectionStats stats={stats} />

      <AdminSettings
        advancePayment={advancePayment}
        setAdvancePayment={setAdvancePayment}
        upiId={upiId}
        setUpiId={setUpiId}
        adminPhone={adminPhone}
        setAdminPhone={setAdminPhone}
        priceCricket={priceCricket}
        setPriceCricket={setPriceCricket}
        priceFootball={priceFootball}
        setPriceFootball={setPriceFootball}
        priceBadminton={priceBadminton}
        setPriceBadminton={setPriceBadminton}
        openHour={openHour}
        setOpenHour={setOpenHour}
        closeHour={closeHour}
        setCloseHour={setCloseHour}
        onUpdateSettings={handleUpdateSettings}
        isUpdatingSettings={isUpdatingSettings}
        showSaveSuccess={showSaveSuccess}
      />
    </main>
  );
}
