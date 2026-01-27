"use client";

import { useState, useEffect, useRef } from "react";
import { Booking, SportType } from "./types";
import { CATEGORIES, TURFS } from "./constants";
import BottomNav from "@/components/BottomNav";
import HomeView from "@/components/HomeView";
import BookingView from "@/components/BookingView";
import HistoryView from "@/components/HistoryView";
import ProfileView from "@/components/ProfileView";
import BookingModal from "@/components/BookingModal";
import PhoneModal from "@/components/PhoneModal";
import { useAuth } from "@/contexts/AuthContext";
import { createBooking } from "@/services/bookingService";
import LoginModal from "@/components/LoginModal";
import { useRouter } from "next/navigation";
import {
  collection,
  query,
  onSnapshot,
  orderBy,
  Timestamp,
  getDocs,
  where,
  documentId,
} from "firebase/firestore";
import PaymentModal from "@/components/PaymentModal";
import ReviewModal from "@/components/ReviewModal";

import { db } from "@/lib/firebase";
import { getGlobalSettings } from "@/services/settingsService";
import {
  generateWhatsAppLink,
  getAdminRequestMessage,
} from "@/lib/whatsappUtils";

export default function Home() {
  const { user, userData, isAdmin } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isAdmin) {
      router.push("/admin");
    }
  }, [isAdmin, router]);
  const [view, setView] = useState<"home" | "booking" | "history" | "profile">(
    "home",
  );
  const [selectedSport, setSelectedSport] = useState("Football");
  const [selectedCourt, setSelectedCourt] = useState<1 | 2>(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const getNextHourTimes = () => {
    const now = new Date();
    const nextHour = (now.getHours() + 1) % 24;
    const endHour = (nextHour + 1) % 24;
    return {
      start: `${nextHour.toString().padStart(2, "0")}:00`,
      end: `${endHour.toString().padStart(2, "0")}:00`,
    };
  };

  const [newBookingStart, setNewBookingStart] = useState("");
  const [newBookingEnd, setNewBookingEnd] = useState("");

  useEffect(() => {
    const { start, end } = getNextHourTimes();
    setNewBookingStart(start);
    setNewBookingEnd(end);
  }, []);
  const [groundBookings, setGroundBookings] = useState<Record<string, any[]>>(
    {},
  );
  const [userCache, setUserCache] = useState<Record<string, string>>({}); // userId -> photoURL
  const userCacheRef = useRef<Record<string, string>>({}); // Ref to access latest cache in listener

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [pendingBookingData, setPendingBookingData] = useState<{
    start: Date;
    end: Date;
    sport: SportType;
    courtId?: string;
  } | null>(null);
  const [advancePayment, setAdvancePayment] = useState(70);
  const [upiId, setUpiId] = useState("upiid@5enter");
  const [adminPhone, setAdminPhone] = useState("");
  const [priceCricket, setPriceCricket] = useState(400);
  const [priceFootball, setPriceFootball] = useState(400);
  const [priceBadminton, setPriceBadminton] = useState(300);
  const [reviewingBooking, setReviewingBooking] = useState<any | null>(null);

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

  useEffect(() => {
    const q = query(collection(db, "bookings"));
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const bookingsByGround: Record<string, any[]> = {};
      const missingUserIds = new Set<string>();
      const currentCache = { ...userCacheRef.current };

      const tempBookings: any[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data() as any;

        // Convert Firestore Timestamps to number (hours) for frontend
        let startHour = 0;
        let endHour = 0;

        if (data.startTime?.toDate) {
          const start = data.startTime.toDate();
          startHour = start.getHours() + start.getMinutes() / 60;
        } else if (typeof data.startTime === "number") {
          startHour = data.startTime;
        }

        if (data.endTime?.toDate) {
          const end = data.endTime.toDate();
          endHour = end.getHours() + end.getMinutes() / 60;
        } else if (typeof data.endTime === "number") {
          endHour = data.endTime;
        }

        // Convert courtId to court number for UI
        let courtNumber: 1 | 2 | undefined = undefined;
        if (data.courtId === "badminton_1" || data.courtId === "Court 1")
          courtNumber = 1;
        else if (data.courtId === "badminton_2" || data.courtId === "Court 2")
          courtNumber = 2;
        else if (data.court === 1 || data.court === 2) courtNumber = data.court; // Support legacy or direct number

        const booking = {
          id: doc.id,
          ...data,
          startTime: startHour,
          endTime: endHour,
          amount: data.totalAmount || data.amount,
          court: courtNumber,
        };

        if (
          !booking.userPhotoURL &&
          booking.userId &&
          !currentCache[booking.userId]
        ) {
          missingUserIds.add(booking.userId);
        }

        tempBookings.push(booking);
      });

      // Fetch missing users if any
      if (missingUserIds.size > 0) {
        const ids = Array.from(missingUserIds);
        // Chunk requests if needed (limit is 10 for 'in' query, but let's do chunks of 10)
        const chunks = [];
        for (let i = 0; i < ids.length; i += 10) {
          chunks.push(ids.slice(i, i + 10));
        }

        for (const chunk of chunks) {
          const usersQ = query(
            collection(db, "users"),
            where(documentId(), "in", chunk),
          );
          const usersSnap = await getDocs(usersQ);
          usersSnap.forEach((uDoc) => {
            const uData = uDoc.data();
            if (uData.photoURL) {
              currentCache[uDoc.id] = uData.photoURL;
            }
          });
        }
        userCacheRef.current = currentCache;
        setUserCache(currentCache);
      }

      // Distribute bookings with updated cache
      tempBookings.forEach((booking) => {
        if (
          !booking.userPhotoURL &&
          booking.userId &&
          currentCache[booking.userId]
        ) {
          booking.userPhotoURL = currentCache[booking.userId];
        }

        const sportUpper = booking.sport?.toUpperCase() || "";
        let groundKey = "";

        if (sportUpper === "FOOTBALL" || sportUpper === "CRICKET") {
          groundKey = "Football";
        } else if (sportUpper === "BADMINTON") {
          groundKey = "Badminton";
        } else {
          // Fallback based on name if sport is missing or different
          const sportName = String(booking.sport || "").toLowerCase();
          if (sportName.includes("foot") || sportName.includes("cric"))
            groundKey = "Football";
          else if (sportName.includes("badm")) groundKey = "Badminton";
          else groundKey = "Football"; // Default to Football
        }

        if (groundKey) {
          if (!bookingsByGround[groundKey]) bookingsByGround[groundKey] = [];
          bookingsByGround[groundKey].push(booking);
        }
      });

      setGroundBookings(bookingsByGround);
    });

    return () => unsubscribe();
  }, [user]);

  const getGroundKey = (s: string) =>
    s === "Cricket" || s === "Football" ? "Football" : "Badminton";

  const handleInitiateBooking = async () => {
    if (!user) {
      setView("profile");
      setIsModalOpen(false);
      return;
    }

    const startParts = newBookingStart.split(":");
    const endParts = newBookingEnd.split(":");

    const today = new Date();
    const startDate = new Date(today);
    startDate.setHours(parseInt(startParts[0]), parseInt(startParts[1]), 0, 0);

    const endDate = new Date(today);
    endDate.setHours(parseInt(endParts[0]), parseInt(endParts[1]), 0, 0);

    if (endDate <= startDate) {
      throw new Error("End time must be after start time");
    }

    const isBadminton = getGroundKey(selectedSport) === "Badminton";
    const specificCourtId = isBadminton
      ? selectedCourt === 1
        ? "badminton_1"
        : "badminton_2"
      : undefined;

    // Store booking data and open payment modal
    setPendingBookingData({
      start: startDate,
      end: endDate,
      sport: selectedSport.toUpperCase() as SportType,
      courtId: specificCourtId,
    });
    setIsModalOpen(false);
    setIsPaymentModalOpen(true);
  };

  const handleConfirmPayment = async (screenshotBase64: string) => {
    if (!user || !pendingBookingData) return;

    const { success, error } = await createBooking(
      user.uid,
      userData?.name || "User",
      userData?.phone || user.phoneNumber || "",
      pendingBookingData.sport,
      pendingBookingData.start,
      pendingBookingData.end,
      pendingBookingData.courtId,
      screenshotBase64,
      userData?.photoURL || user.photoURL || undefined,
    );

    if (success) {
      if (adminPhone) {
        // Construct a temporal booking object for the message
        const tempBooking = {
          sport: pendingBookingData.sport,
          startTime:
            pendingBookingData.start.getHours() +
            pendingBookingData.start.getMinutes() / 60,
          endTime:
            pendingBookingData.end.getHours() +
            pendingBookingData.end.getMinutes() / 60,
          userName: userData?.name || user?.displayName || "User",
          userPhone: userData?.phone || user?.phoneNumber || "",
          court: pendingBookingData.courtId?.includes("_1")
            ? 1
            : pendingBookingData.courtId?.includes("_2")
              ? 2
              : undefined,
        } as any;

        const message = getAdminRequestMessage(tempBooking);
        const link = generateWhatsAppLink(adminPhone, message);

        // Use window.location.href instead of window.open to avoid pop-up blockers
        // and ensure reliable redirect on mobile devices
        window.location.href = link;
      }
      setIsPaymentModalOpen(false);
      setPendingBookingData(null);
      // Stay on current view or the redirect will take over
    } else {
      throw new Error(error);
    }
  };

  const handleSlotClick = (hour: number, court?: 1 | 2) => {
    if (!user) {
      setView("profile");
      return;
    }

    const startStr = `${hour.toString().padStart(2, "0")}:00`;
    const endStr = `${((hour + 1) % 24).toString().padStart(2, "0")}:00`;

    setNewBookingStart(startStr);
    setNewBookingEnd(endStr);
    if (court) setSelectedCourt(court);
    setIsModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 font-sans overflow-hidden">
      {/* ... (background and views) */}
      {view === "home" && (
        <HomeView
          categories={CATEGORIES}
          turfs={TURFS.map((t) => ({
            ...t,
            price:
              t.sport === "Football"
                ? priceFootball
                : t.sport === "Badminton"
                  ? priceBadminton
                  : priceCricket,
          }))}
          onOpenBooking={(s) => {
            setSelectedSport(s);
            const { start, end } = getNextHourTimes();
            setNewBookingStart(start);
            setNewBookingEnd(end);
            setView("booking");
          }}
        />
      )}
      {view === "booking" && (
        <BookingView
          selectedSport={selectedSport}
          groundBookings={groundBookings}
          onBack={() => setView("home")}
          onOpenModal={() => {
            if (!user) {
              setView("profile");
            } else {
              const { start, end } = getNextHourTimes();
              setNewBookingStart(start);
              setNewBookingEnd(end);
              setIsModalOpen(true);
            }
          }}
          getGroundKey={getGroundKey}
          onBookingClick={(booking) => {
            if (booking.userId === user?.uid) {
              setReviewingBooking(booking);
            }
          }}
          onSlotClick={handleSlotClick}
        />
      )}
      {view === "history" && (
        <HistoryView
          groundBookings={groundBookings}
          userId={user?.uid}
          onBookingClick={(booking) => {
            if (booking.userId === user?.uid) {
              setReviewingBooking(booking);
            }
          }}
        />
      )}
      {/* Auto-open login modal if user is not logged in and tries to view history */}
      {view === "history" && !user && !isLoginModalOpen && (
        <div className="hidden">
          {(() => {
            setIsLoginModalOpen(true);
            return null;
          })()}
        </div>
      )}
      {view === "profile" && <ProfileView />}
      {reviewingBooking && (
        <ReviewModal
          booking={reviewingBooking}
          onClose={() => setReviewingBooking(null)}
          onUpdate={() => setReviewingBooking(null)}
        />
      )}

      <BottomNav view={view} setView={setView} />

      {isModalOpen && (
        <BookingModal
          selectedSport={selectedSport}
          setSelectedSport={setSelectedSport}
          isBadminton={getGroundKey(selectedSport) === "Badminton"}
          selectedCourt={selectedCourt}
          setSelectedCourt={setSelectedCourt}
          newBookingStart={newBookingStart}
          setNewBookingStart={setNewBookingStart}
          newBookingEnd={newBookingEnd}
          setNewBookingEnd={setNewBookingEnd}
          onClose={() => setIsModalOpen(false)}
          onConfirm={handleInitiateBooking}
          existingBookings={(
            groundBookings[getGroundKey(selectedSport)] || []
          ).filter((b) => b.date === new Date().toLocaleDateString("en-CA"))}
          reservationFee={advancePayment}
          calculateAmount={(s, e, sp) => {
            const hRate =
              sp === "Badminton"
                ? priceBadminton
                : sp === "Cricket"
                  ? priceCricket
                  : priceFootball;
            return Math.max(
              0,
              (parseInt(e.split(":")[0]) +
                parseInt(e.split(":")[1]) / 60 -
                (parseInt(s.split(":")[0]) + parseInt(s.split(":")[1]) / 60)) *
                hRate,
            );
          }}
        />
      )}

      {isPaymentModalOpen && pendingBookingData && (
        <PaymentModal
          amount={advancePayment}
          sport={pendingBookingData.sport}
          userPhone={userData?.phone || user?.phoneNumber || ""}
          upiId={upiId}
          onClose={() => setIsPaymentModalOpen(false)}
          onConfirm={handleConfirmPayment}
        />
      )}

      {/* Mandatory Phone Prompt */}
      {user && userData && !userData.phone && <PhoneModal />}

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => {
          setIsLoginModalOpen(false);
          if (!user) setView("home");
        }}
      />
    </div>
  );
}
