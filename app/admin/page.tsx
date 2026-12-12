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
import AdminBottomNav, { AdminView } from "@/components/admin/AdminBottomNav";
import ReviewModal from "@/components/ReviewModal";
import AdminCalendarView from "@/components/admin/AdminCalendarView";
import AdminHomeView from "@/components/admin/AdminHomeView";
import AdminGroundsManager from "@/components/admin/AdminGroundsManager";
import { useBookings } from "@/hooks/useBookings";
import { useCourts } from "@/hooks/useCourts";
import { getCourtHourlyRate, getCourtsForSport } from "@/services/courtService";
import BookingModal from "@/components/user/BookingModal";
import { createBooking } from "@/services/bookingService";
import { useAuth } from "@/contexts/AuthContext";
import { SPORT_TO_COURT_MAP } from "@/types/firebase";
import { SportType } from "@/app/types";

export default function AdminDashboard() {
  const [view, setView] = useState<AdminView>("home");
  const [selectedSport, setSelectedSport] = useState("Football");
  const [reviewingBooking, setReviewingBooking] = useState<any | null>(null);
  const [advancePayment, setAdvancePayment] = useState(70);
  const [upiId, setUpiId] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [priceCricket, setPriceCricket] = useState(400);
  const [priceFootball, setPriceFootball] = useState(400);
  const [priceBadminton, setPriceBadminton] = useState(300);
  const [openHour, setOpenHour] = useState(0);
  const [closeHour, setCloseHour] = useState(24);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newBookingStart, setNewBookingStart] = useState("");
  const [newBookingEnd, setNewBookingEnd] = useState("");
  const [selectedCourtId, setSelectedCourtId] = useState("");
  const { user, userData } = useAuth();

  useEffect(() => {
    getGlobalSettings().then((settings) => {
      setAdvancePayment(settings.advancePaymentAmount);
      setUpiId(settings.upiId || "upiid@5enter");
      setAdminPhone(settings.adminPhone || "9000000000");
      setPriceCricket(settings.priceCricket || 400);
      setPriceFootball(settings.priceFootball || 400);
      setPriceBadminton(settings.priceBadminton || 300);
      setOpenHour(settings.openHour ?? 0);
      setCloseHour(settings.closeHour ?? 24);
    });
  }, []);

  const { groundBookings, allBookings } = useBookings(null);
  const { courts } = useCourts();
  const sportCourts = getCourtsForSport(courts, selectedSport);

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
        openHour: openHour,
        closeHour: closeHour,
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

  const handleSlotClick = (hour: number, courtId: string) => {
    const now = new Date();
    let startMinute = 0;
    if (hour === now.getHours() && now.getMinutes() > 0) {
      startMinute = Math.min(45, Math.ceil(now.getMinutes() / 15) * 15);
    }

    const startStr = `${hour.toString().padStart(2, "0")}:${startMinute.toString().padStart(2, "0")}`;
    const endHour = Math.min(closeHour, hour + 1);
    const endMinute = endHour === closeHour ? 0 : startMinute;
    const endStr = `${endHour.toString().padStart(2, "0")}:${endMinute.toString().padStart(2, "0")}`;

    setNewBookingStart(startStr);
    setNewBookingEnd(endStr);
    setSelectedCourtId(courtId);
    setIsModalOpen(true);
  };

  const handleInitiateBooking = async () => {
    if (!user) return;

    const startParts = newBookingStart.split(":");
    const endParts = newBookingEnd.split(":");

    const today = new Date();
    const startDate = new Date(today);
    startDate.setHours(parseInt(startParts[0]), parseInt(startParts[1]), 0, 0);

    const endHourVal = parseInt(endParts[0]);
    const endMinVal = parseInt(endParts[1]);
    const endDate = new Date(today);
    if (
      endHourVal === 0 &&
      endMinVal === 0 &&
      (startDate.getHours() > 0 || startDate.getMinutes() > 0)
    ) {
      endDate.setHours(24, 0, 0, 0);
    } else {
      endDate.setHours(endHourVal, endMinVal, 0, 0);
    }

    const specificCourtId = selectedCourtId || sportCourts[0]?.id;

    const { success, error } = await createBooking(
      user.uid,
      userData?.name || "Admin",
      userData?.phone || user.phoneNumber || "",
      selectedSport.toUpperCase() as SportType,
      startDate,
      endDate,
      specificCourtId,
      undefined, // no screenshot
      true, // isAdmin
    );

    if (success) {
      setIsModalOpen(false);
    } else {
      throw new Error(error);
    }
  };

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
          <AdminHomeView
            pendingCounts={pendingCounts}
            setSelectedSport={setSelectedSport}
            setView={setView}
            stats={stats}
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
            handleUpdateSettings={handleUpdateSettings}
            isUpdatingSettings={isUpdatingSettings}
            showSaveSuccess={showSaveSuccess}
          />
        )}

        {view === "calendar" && (
          <AdminCalendarView
            selectedSport={selectedSport}
            setSelectedSport={setSelectedSport}
            pendingCounts={pendingCounts}
            courts={sportCourts}
            allBookings={allBookings}
            todayStr={todayStr}
            openHour={openHour}
            closeHour={closeHour}
            setReviewingBooking={setReviewingBooking}
            handleSlotClick={handleSlotClick}
          />
        )}

        {view === "courts" && <AdminGroundsManager courts={courts} />}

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

        {isModalOpen && (
          <BookingModal
            selectedSport={selectedSport}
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
            existingBookings={allBookings.filter((b) => {
              if (b.startTimestamp && b.endTimestamp) {
                const gStart = new Date();
                gStart.setHours(openHour, 0, 0, 0);
                const gEnd = new Date();
                gEnd.setHours(closeHour, 0, 0, 0);
                return (
                  b.endTimestamp > gStart.getTime() &&
                  b.startTimestamp < gEnd.getTime()
                );
              }
              return b.date === todayStr;
            })}
            reservationFee={advancePayment}
            openHour={openHour}
            closeHour={closeHour}
            isAdmin={true}
            calculateAmount={(s, e, sp, court) => {
              const hRate = getCourtHourlyRate(court, sp, {
                cricket: priceCricket,
                football: priceFootball,
                badminton: priceBadminton,
              });
              const startH =
                parseInt(s.split(":")[0]) + parseInt(s.split(":")[1]) / 60;
              const rawEndH =
                parseInt(e.split(":")[0]) + parseInt(e.split(":")[1]) / 60;
              const endH = e === "00:00" && startH > 0 ? 24 : rawEndH;
              return Math.max(0, (endH - startH) * hRate);
            }}
          />
        )}

        <AdminBottomNav view={view} setView={setView} />
      </div>
    </div>
  );
}
