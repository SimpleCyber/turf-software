"use client";

import { useState, useEffect, useRef } from "react";
import { SportType } from "./types";
import { CATEGORIES, TURFS } from "./constants";
import BottomNav from "@/components/user/BottomNav";
import HomeView from "@/components/user/HomeView";
import BookingView from "@/components/user/BookingView";
import HistoryView from "@/components/user/HistoryView";
import ProfileView from "@/components/ProfileView";
import BookingModal from "@/components/user/BookingModal";
import PhoneModal from "@/components/user/PhoneModal";
import { useAuth } from "@/contexts/AuthContext";
import { createBooking } from "@/services/bookingService";
import LoginModal from "@/components/LoginModal";
import { useRouter } from "next/navigation";
import { getGlobalSettings } from "@/services/settingsService";
import {
  generateWhatsAppLink,
  getAdminRequestMessage,
} from "@/lib/whatsappUtils";
import { useBookings } from "@/hooks/useBookings";
import { useCourts } from "@/hooks/useCourts";
import { getCourtHourlyRate, getCourtsForSport } from "@/services/courtService";
import PaymentModal from "@/components/user/PaymentModal";
import ReviewModal from "@/components/ReviewModal";

export default function Home() {
  const { user, userData, isAdmin, isSuperAdmin } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isSuperAdmin) {
      router.push("/super-admin");
    } else if (isAdmin) {
      router.push("/admin");
    }
  }, [isAdmin, isSuperAdmin, router]);
  const [view, setView] = useState<"home" | "booking" | "history" | "profile">(
    "home",
  );
  const [selectedSport, setSelectedSport] = useState("Football");
  const [selectedCourtId, setSelectedCourtId] = useState("");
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

  const { groundBookings, allBookings, loading: bookingsLoading } = useBookings(user);
  const { courts, loading: courtsLoading } = useCourts();
  const sportCourts = getCourtsForSport(courts, selectedSport);
  const availableSports = Array.from(
    new Set(
      courts
        .filter((c) => c.isActive)
        .flatMap((c) => c.allowedSports || []),
    ),
  );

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
  const [openHour, setOpenHour] = useState(0);
  const [closeHour, setCloseHour] = useState(24);
  const [qrImageUrl, setQrImageUrl] = useState("");
  const [reviewingBooking, setReviewingBooking] = useState<any | null>(null);

  useEffect(() => {
    getGlobalSettings().then((settings) => {
      setAdvancePayment(settings.advancePaymentAmount);
      setUpiId(settings.upiId || "upiid@5enter");
      setAdminPhone(settings.adminPhone || "9000000000");
      setPriceCricket(settings.priceCricket || 400);
      setPriceFootball(settings.priceFootball || 400);
      setPriceBadminton(settings.priceBadminton || 300);
      setOpenHour(settings.openHour ?? 0);
      setCloseHour(Math.min(24, settings.closeHour ?? 24));
      setQrImageUrl(settings.qrImageUrl || "");
    });
  }, []);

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

    console.log(
      `[handleInitiateBooking] Initiating for ${selectedSport}: ${startDate.toLocaleString()} to ${endDate.toLocaleString()}`,
    );

    if (endDate <= startDate) {
      throw new Error("End time must be after start time");
    }

    const specificCourtId = selectedCourtId || sportCourts[0]?.id;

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

    let imageUrl = screenshotBase64;

    // Upload to Cloudinary if it's a base64 string
    if (screenshotBase64.startsWith("data:image/")) {
      try {
        const uploadRes = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: screenshotBase64 }),
        });
        const uploadData = await uploadRes.json();
        if (uploadData.url) {
          imageUrl = uploadData.url;
        } else {
          console.error("Cloudinary upload failed:", uploadData.error);
        }
      } catch (err) {
        console.error("Failed to upload to Cloudinary:", err);
      }
    }

    const { success, error } = await createBooking(
      user.uid,
      userData?.name || "User",
      userData?.phone || user.phoneNumber || "",
      pendingBookingData.sport,
      pendingBookingData.start,
      pendingBookingData.end,
      pendingBookingData.courtId,
      imageUrl,
    );

    console.log(`[handleConfirmPayment] Result:`, { success, error });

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

  const handleSlotClick = (hour: number, courtId: string) => {
    if (!user) {
      setView("profile");
      return;
    }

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

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 font-sans overflow-hidden">
      {/* ... (background and views) */}
      {view === "home" && (
        <HomeView
          categories={CATEGORIES.filter((c) =>
            availableSports.includes(c.name.toUpperCase() as SportType),
          )}
          turfs={TURFS.filter((t) =>
            availableSports.includes(t.sport.toUpperCase() as SportType),
          ).map((t) => {
            const matchingCourt = getCourtsForSport(courts, t.sport)[0];
            return {
              ...t,
              price: getCourtHourlyRate(matchingCourt, t.sport, {
                cricket: priceCricket,
                football: priceFootball,
                badminton: priceBadminton,
              }),
            };
          })}
          availableSports={availableSports}
          loading={courtsLoading}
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
          courts={sportCourts}
          allBookings={allBookings}
          loading={courtsLoading || bookingsLoading}
          currentUserId={user?.uid}
          openHour={openHour}
          closeHour={closeHour}
          onBack={() => setView("home")}
          onOpenModal={() => {
            if (!user) {
              setView("profile");
            } else {
              const { start, end } = getNextHourTimes();
              setNewBookingStart(start);
              setNewBookingEnd(end);
              setSelectedCourtId(sportCourts[0]?.id || "");
              setIsModalOpen(true);
            }
          }}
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
          adminPhone={adminPhone}
          onClose={() => setReviewingBooking(null)}
          onUpdate={() => setReviewingBooking(null)}
        />
      )}

      <BottomNav view={view} setView={setView} />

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
            const now = new Date();
            const todayISO = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, "0")}-${now.getDate().toString().padStart(2, "0")}`;
            return b.date === todayISO;
          })}
          reservationFee={advancePayment}
          openHour={openHour}
          closeHour={closeHour}
          availableSports={availableSports}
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

      {isPaymentModalOpen && pendingBookingData && (
        <PaymentModal
          amount={advancePayment}
          sport={pendingBookingData.sport}
          userPhone={userData?.phone || user?.phoneNumber || ""}
          upiId={upiId}
          qrImageUrl={qrImageUrl}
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
