"use client";

import { useState, useEffect, useRef } from "react";
import BookingGrid from "@/components/BookingGrid";
import {
  collection,
  query,
  onSnapshot,
  where,
  Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  getGlobalSettings,
  updateGlobalSettings,
} from "@/services/settingsService";
import ProfileView from "@/components/ProfileView";
import AdminBottomNav, {
  AdminSidebar,
  AdminView,
} from "@/components/admin/AdminBottomNav";
import ReviewModal from "@/components/ReviewModal";
import AdminCalendarView from "@/components/admin/AdminCalendarView";
import AdminHomeView from "@/components/admin/AdminHomeView";
import { CollectionPeriodMode } from "@/components/admin/AdminCollectionStats";
import {
  AnalyticsBooking,
  RegisteredUserSummary,
} from "@/components/admin/AdminDesktopAnalytics";
import AdminGroundsManager from "@/components/admin/AdminGroundsManager";
import AdminSettings from "@/components/admin/AdminSettings";
import UpiConfirmModal from "@/components/admin/UpiConfirmModal";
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
  const [initialUpiId, setInitialUpiId] = useState("");
  const [isUpiConfirmOpen, setIsUpiConfirmOpen] = useState(false);
  const [adminPhone, setAdminPhone] = useState("");
  const [priceCricket, setPriceCricket] = useState(400);
  const [priceFootball, setPriceFootball] = useState(400);
  const [priceBadminton, setPriceBadminton] = useState(300);
  const [openHour, setOpenHour] = useState(0);
  const [closeHour, setCloseHour] = useState(24);
  const [qrImageUrl, setQrImageUrl] = useState("");
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [showSaveSuccess, setShowSaveSuccess] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newBookingStart, setNewBookingStart] = useState("");
  const [newBookingEnd, setNewBookingEnd] = useState("");
  const [selectedCourtId, setSelectedCourtId] = useState("");
  const [periodMode, setPeriodMode] = useState<CollectionPeriodMode>("daily");
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [periodStats, setPeriodStats] = useState({
    football: 0,
    cricket: 0,
    badminton: 0,
    total: 0,
  });
  const [periodBookings, setPeriodBookings] = useState<AnalyticsBooking[]>([]);
  const [historyBookings, setHistoryBookings] = useState<AnalyticsBooking[]>(
    [],
  );
  const [registeredUsers, setRegisteredUsers] = useState<
    RegisteredUserSummary[]
  >([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const { user, userData } = useAuth();

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, "users"), (snap) => {
      const list: RegisteredUserSummary[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          name: data.name || "",
          email: data.email || "",
          phone: data.phone || "",
          role: data.role || "user",
        };
      });
      setRegisteredUsers(list);
    });
    return () => unsubUsers();
  }, []);

  useEffect(() => {
    getGlobalSettings().then((settings) => {
      setAdvancePayment(settings.advancePaymentAmount);
      const loadedUpi = settings.upiId || "upiid@5enter";
      setUpiId(loadedUpi);
      setInitialUpiId(loadedUpi);
      setAdminPhone(settings.adminPhone || "9000000000");
      setPriceCricket(settings.priceCricket || 400);
      setPriceFootball(settings.priceFootball || 400);
      setPriceBadminton(settings.priceBadminton || 300);
      setOpenHour(settings.openHour ?? 0);
      setCloseHour(Math.min(24, settings.closeHour ?? 24));
      setQrImageUrl(settings.qrImageUrl || "");
      setSettingsLoading(false);
    });
  }, []);

  const { groundBookings, allBookings, loading: bookingsLoading } = useBookings(null);
  const { courts, loading: courtsLoading } = useCourts();
  const availableSports = Array.from(
    new Set(
      courts
        .filter((c) => c.isActive)
        .flatMap((c) => c.allowedSports || []),
    ),
  );

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, "users"), (snap) => {
      const list: RegisteredUserSummary[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          name: data.name || "",
          email: data.email || "",
          phone: data.phone || "",
          role: data.role || "user",
        };
      });
      setRegisteredUsers(list);
    });
    return () => unsubUsers();
  }, []);

  useEffect(() => {
    if (
      availableSports.length > 0 &&
      !availableSports.includes(selectedSport.toUpperCase() as any)
    ) {
      const first = availableSports[0];
      setSelectedSport(
        first === "BADMINTON"
          ? "Badminton"
          : first === "CRICKET"
            ? "Cricket"
            : "Football",
      );
    }
  }, [availableSports, selectedSport]);

  const sportCourts = getCourtsForSport(courts, selectedSport);

  const performSaveSettings = async () => {
    setIsUpdatingSettings(true);
    try {
      await updateGlobalSettings({
        advancePaymentAmount: advancePayment,
        upiId: upiId.trim(),
        adminPhone: adminPhone,
        priceCricket: priceCricket,
        priceFootball: priceFootball,
        priceBadminton: priceBadminton,
        openHour: openHour,
        closeHour: closeHour,
        qrImageUrl: qrImageUrl,
      });
      setInitialUpiId(upiId.trim());
      setIsUpiConfirmOpen(false);
      console.log(`[AdminSettings] Settings updated successfully`);
      setShowSaveSuccess(true);
      setTimeout(() => setShowSaveSuccess(false), 3000);
    } catch (error) {
      console.error("Failed to update settings:", error);
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const handleUpdateSettings = async () => {
    if (upiId.trim() && upiId.trim() !== initialUpiId.trim()) {
      setIsUpiConfirmOpen(true);
      return;
    }
    await performSaveSettings();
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

  // Calculate collection stats for selected period (daily / monthly / yearly)
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, "0")}-${now.getDate().toString().padStart(2, "0")}`;

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, "users"), (snap) => {
      const list: RegisteredUserSummary[] = snap.docs.map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          name: data.name || "",
          email: data.email || "",
          phone: data.phone || "",
          role: data.role || "user",
        };
      });
      setRegisteredUsers(list);
    });
    return () => unsubUsers();
  }, []);

  useEffect(() => {
    setStatsLoading(true);
    let start: Date;
    let end: Date;

    if (periodMode === "daily") {
      start = new Date(
        anchorDate.getFullYear(),
        anchorDate.getMonth(),
        anchorDate.getDate(),
        0,
        0,
        0,
        0,
      );
      end = new Date(
        anchorDate.getFullYear(),
        anchorDate.getMonth(),
        anchorDate.getDate() + 1,
        0,
        0,
        0,
        0,
      );
    } else if (periodMode === "monthly") {
      start = new Date(
        anchorDate.getFullYear(),
        anchorDate.getMonth(),
        1,
        0,
        0,
        0,
        0,
      );
      end = new Date(
        anchorDate.getFullYear(),
        anchorDate.getMonth() + 1,
        1,
        0,
        0,
        0,
        0,
      );
    } else {
      start = new Date(anchorDate.getFullYear(), 0, 1, 0, 0, 0, 0);
      end = new Date(anchorDate.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
    }

    const q = query(
      collection(db, "bookings"),
      where("startTime", ">=", Timestamp.fromDate(start)),
      where("startTime", "<", Timestamp.fromDate(end)),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const activeDocs: AnalyticsBooking[] = [];
        const allDocs: AnalyticsBooking[] = [];
        const nextStats = snapshot.docs.reduce(
          (acc, docSnap) => {
            const b = docSnap.data() as any;
            const startD = b.startTime?.toDate ? b.startTime.toDate() : null;
            const endD = b.endTime?.toDate ? b.endTime.toDate() : null;
            const startHour = startD
              ? startD.getHours() + startD.getMinutes() / 60
              : 0;
            let endHour = endD ? endD.getHours() + endD.getMinutes() / 60 : 0;
            if (endHour === 0 && startD && endD && endD > startD) endHour = 24;

            const item: AnalyticsBooking = {
              id: docSnap.id,
              userId: b.userId,
              userName: b.userName,
              userPhone: b.userPhone,
              sport: b.sport,
              status: b.status,
              totalAmount: b.totalAmount,
              amount: b.amount,
              reservationFee: b.reservationFee,
              remainingAmount: b.remainingAmount,
              isRemainingPaid: b.isRemainingPaid,
              courtId: b.courtId,
              date: b.date,
              startTime: startHour,
              endTime: endHour,
              startTimeMs: startD ? startD.getTime() : undefined,
            };
            allDocs.push(item);

            if (b.status === "CANCELLED" || b.status === "NO_SHOW") return acc;
            activeDocs.push(item);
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
        setPeriodBookings(activeDocs);
        setHistoryBookings(allDocs);
        setPeriodStats(nextStats);
        setStatsLoading(false);
      },
      (err) => {
        console.error("[AdminDashboard] Stats query error:", err);
        setStatsLoading(false);
      },
    );

    return () => unsubscribe();
  }, [periodMode, anchorDate]);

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
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 font-sans pb-32 lg:pb-0 lg:flex">
      <AdminSidebar view={view} setView={setView} />
      <div className="flex-1 min-w-0 max-w-7xl mx-auto h-full flex flex-col">
        {view === "home" && (
          <AdminHomeView
            pendingCounts={pendingCounts}
            availableSports={availableSports}
            loading={courtsLoading || bookingsLoading || settingsLoading}
            setSelectedSport={setSelectedSport}
            setView={setView}
            stats={periodStats}
            periodBookings={periodBookings}
            historyBookings={historyBookings}
            registeredUsers={registeredUsers}
            periodMode={periodMode}
            setPeriodMode={setPeriodMode}
            anchorDate={anchorDate}
            setAnchorDate={setAnchorDate}
            statsLoading={statsLoading}
            onBookingClick={(booking) => setReviewingBooking(booking)}
          />
        )}

        {view === "calendar" && (
          <AdminCalendarView
            selectedSport={selectedSport}
            setSelectedSport={setSelectedSport}
            availableSports={availableSports}
            pendingCounts={pendingCounts}
            courts={sportCourts}
            allBookings={allBookings}
            todayStr={todayStr}
            loading={courtsLoading || bookingsLoading}
            openHour={openHour}
            closeHour={closeHour}
            setReviewingBooking={setReviewingBooking}
            handleSlotClick={handleSlotClick}
          />
        )}

        {view === "courts" && (
          <AdminGroundsManager courts={courts} loading={courtsLoading} />
        )}

        {view === "settings" && (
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
            qrImageUrl={qrImageUrl}
            setQrImageUrl={setQrImageUrl}
            availableSports={availableSports}
            onUpdateSettings={handleUpdateSettings}
            isUpdatingSettings={isUpdatingSettings}
            showSaveSuccess={showSaveSuccess}
          />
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
            availableSports={availableSports}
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

        {isUpiConfirmOpen && (
          <UpiConfirmModal
            upiId={upiId}
            saving={isUpdatingSettings}
            onConfirmSave={performSaveSettings}
            onCancel={() => setIsUpiConfirmOpen(false)}
          />
        )}

        <AdminBottomNav view={view} setView={setView} />
      </div>
    </div>
  );
}
