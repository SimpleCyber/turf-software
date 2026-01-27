"use client";

import { useState, useEffect, useRef } from "react";
import BookingGrid from "@/components/BookingGrid";
import {
  collection,
  query,
  onSnapshot,
  where,
  documentId,
  getDocs,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  getGlobalSettings,
  updateGlobalSettings,
} from "@/services/settingsService";
import ProfileView from "@/components/ProfileView";
import AdminBottomNav from "@/components/admin/AdminBottomNav";
import ReviewModal from "@/components/ReviewModal";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminCollectionStats from "@/components/admin/AdminCollectionStats";
import AdminSettings from "@/components/admin/AdminSettings";
import { useBookings } from "@/hooks/useBookings";

export default function AdminDashboard() {
  const [view, setView] = useState<"home" | "calendar" | "profile">("home");
  const [selectedSport, setSelectedSport] = useState("Football");
  const [reviewingBooking, setReviewingBooking] = useState<any | null>(null);
  const [advancePayment, setAdvancePayment] = useState(70);
  const [upiId, setUpiId] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [priceCricket, setPriceCricket] = useState(400);
  const [priceFootball, setPriceFootball] = useState(400);
  const [priceBadminton, setPriceBadminton] = useState(300);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);

  useEffect(() => {
    getGlobalSettings().then((settings) => {
      setAdvancePayment(settings.advancePaymentAmount);
      setUpiId(settings.upiId || "upiid@5enter");
      setAdminPhone(settings.adminPhone || "9000000000");
      setPriceCricket(settings.priceCricket || 400);
      setPriceFootball(settings.priceFootball || 400);
      setPriceBadminton(settings.priceBadminton || 300);
    });
  }, []);

  const { groundBookings } = useBookings(null);

  const handleUpdateSettings = async () => {
    setIsUpdatingSettings(true);
    try {
      await updateGlobalSettings({
        advancePaymentAmount: advancePayment,
        upiId: upiId,
        adminPhone: adminPhone,
        priceCricket: priceCricket,
        priceFootball: priceFootball,
        priceBadminton: priceBadminton,
      });
      console.log(`[AdminSettings] Settings updated successfully`);
      setShowSaveSuccess(true);
      setTimeout(() => setShowSaveSuccess(false), 3000);
    } catch (error) {
      console.error("Failed to update settings:", error);
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const getGroundKey = (s: string) =>
    s === "Cricket" || s === "Football" ? "Football" : "Badminton";

  // Calculate collection stats
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, "0")}-${now.getDate().toString().padStart(2, "0")}`;

  console.log(`[AdminDashboard] Calculating stats for date: ${todayStr}`);
  const allBookingsToday = Object.values(groundBookings)
    .flat()
    .filter((b) => b.date === todayStr);
  const stats = allBookingsToday.reduce(
    (acc, b) => {
      const sport = b.sport?.toUpperCase();
      const amount = Number(b.totalAmount || b.amount || 0);
      if (sport === "FOOTBALL") acc.football += amount;
      else if (sport === "CRICKET") acc.cricket += amount;
      else if (sport === "BADMINTON") acc.badminton += amount;
      acc.total += amount;
      return acc;
    },
    { football: 0, cricket: 0, badminton: 0, total: 0 },
  );

  // Calculate pending counts for notification bubbles (today's pending only)
  const pendingCounts = Object.entries(groundBookings).reduce(
    (acc, [ground, bookings]) => {
      const pendingCount = bookings.filter(
        (b) => b.status === "PAYMENT_SUBMITTED" && b.date === todayStr,
      ).length;
      if (ground === "Football") acc.football = pendingCount;
      if (ground === "Badminton") acc.badminton = pendingCount;
      return acc;
    },
    { football: 0, badminton: 0 },
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 font-sans pb-32">
      <div className="max-w-7xl mx-auto h-full flex flex-col">
        {view === "home" && (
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
              onUpdateSettings={handleUpdateSettings}
              isUpdatingSettings={isUpdatingSettings}
              showSaveSuccess={showSaveSuccess}
            />
          </main>
        )}

        {view === "calendar" && (
          <main className="flex-1 flex flex-col h-screen overflow-hidden">
            <div className="px-5 pt-12 pb-4 flex justify-between items-center bg-white dark:bg-zinc-950">
              <div>
                <h2 className="text-3xl font-black text-zinc-900 dark:text-white leading-tight">
                  {new Date().toLocaleDateString("en-US", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                  })}
                </h2>
                <p className="text-[10px] uppercase font-bold text-zinc-400 tracking-widest">
                  Real-time Bookings
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setSelectedSport("Football")}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm text-lg relative ${selectedSport === "Football" ? "bg-[#d9f99d]" : "bg-zinc-100 dark:bg-zinc-900"}`}
                >
                  ⚽
                  {pendingCounts.football > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white dark:border-zinc-950 animate-pulse">
                      {pendingCounts.football}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setSelectedSport("Badminton")}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm text-lg relative ${selectedSport === "Badminton" ? "bg-[#d9f99d]" : "bg-zinc-100 dark:bg-zinc-900"}`}
                >
                  🏸
                  {pendingCounts.badminton > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white dark:border-zinc-950 animate-pulse">
                      {pendingCounts.badminton}
                    </span>
                  )}
                </button>
              </div>
            </div>
            <div className="flex-1">
              <BookingGrid
                hours={Array.from({ length: 24 }, (_, i) => i)}
                isBadminton={getGroundKey(selectedSport) === "Badminton"}
                currentBookings={(
                  groundBookings[getGroundKey(selectedSport)] || []
                ).filter((b) => b.date === todayStr)}
                onBookingClick={(booking) => {
                  if (
                    booking.status === "PAYMENT_SUBMITTED" ||
                    booking.status === "CONFIRMED"
                  ) {
                    setReviewingBooking(booking);
                  }
                }}
              />
            </div>
          </main>
        )}

        {view === "profile" && <ProfileView />}

        {reviewingBooking && (
          <ReviewModal
            booking={reviewingBooking}
            onClose={() => setReviewingBooking(null)}
            onUpdate={() => {
              // The onSnapshot listener will handle the data refresh
              setReviewingBooking(null);
            }}
          />
        )}

        <AdminBottomNav view={view} setView={setView} />
      </div>
    </div>
  );
}
