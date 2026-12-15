"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Home as HomeIcon,
  Loader2,
  MapPin,
  Phone,
  ShieldAlert,
} from "lucide-react";
import { DEFAULT_TURF_IMAGE, SPORT_DISPLAY_META } from "@/app/constants";
import type { Booking } from "@/app/types";
import LoginModal from "@/components/LoginModal";
import ReviewModal from "@/components/ReviewModal";
import BookingModal from "@/components/user/BookingModal";
import BookingView from "@/components/user/BookingView";
import BottomNav from "@/components/user/BottomNav";
import PaymentModal from "@/components/user/PaymentModal";
import PhoneModal from "@/components/user/PhoneModal";
import { useAuth } from "@/contexts/AuthContext";
import { useBookings } from "@/hooks/useBookings";
import { useCourts } from "@/hooks/useCourts";
import { useRecentTurfs } from "@/hooks/useRecentTurfs";
import {
  calculateBookingPrice,
  createBooking,
} from "@/services/bookingService";
import { getCourtsForSport } from "@/services/courtService";
import { getTurfBySlug } from "@/services/turfService";
import {
  generateWhatsAppLink,
  getAdminRequestMessage,
} from "@/lib/whatsappUtils";
import type {
  PublicTurfProjection,
  PublishedTurfProjection,
  SportType,
} from "@/types/firebase";

function getTurfDateString(date: Date, timezone: string): string {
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

function getNextHourInTimezone(timezone: string, closeHour: number) {
  const now = new Date();
  let curHour = now.getHours();
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour12: false,
      hour: "2-digit",
    }).formatToParts(now);
    const rawH = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
    curHour = rawH === 24 ? 0 : rawH;
  } catch {
    curHour = now.getHours();
  }

  const startHour = Math.min(Math.max(0, curHour + 1), Math.max(0, closeHour - 1));
  const endHour = Math.min(closeHour, startHour + 1);
  return {
    start: `${startHour.toString().padStart(2, "0")}:00`,
    end:
      endHour === 24
        ? "00:00"
        : `${endHour.toString().padStart(2, "0")}:00`,
  };
}

function buildDateOptions(timezone: string): { value: string; label: string }[] {
  const options: { value: string; label: string }[] = [];
  const base = new Date();
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(base.getTime() + i * 24 * 60 * 60 * 1000);
    const value = getTurfDateString(d, timezone);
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

/**
 * Multi-tenant slug-based turf booking experience (`/t/[slug]`).
 * - Loads turf projection from `GET /api/turfs/by-slug/[slug]`.
 * - Records visit via `recordVisit` ONLY when `turf.status === "published"`.
 * - Displays an accessible unavailable banner and blocks all booking actions
 *   when `turf.status !== "published"`.
 * - Enforces `PhoneModal` before booking if signed-in user has no saved phone number.
 */
export default function TurfBookingPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = typeof params?.slug === "string" ? params.slug : "";

  const { user, userData } = useAuth();
  const { recordVisit } = useRecentTurfs({ skipLoad: true });
  const recordedTurfIdRef = useRef<string | null>(null);

  const [turf, setTurf] = useState<PublicTurfProjection | null>(null);
  const [turfLoading, setTurfLoading] = useState(true);
  const [turfError, setTurfError] = useState<string | null>(null);

  const [selectedSport, setSelectedSportState] = useState<string>("Football");
  const [showCalendar, setShowCalendarState] = useState<boolean>(false);
  const [activePhotoIdx, setActivePhotoIdx] = useState<number>(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const sportParam = params.get("sport");
      const calParam = params.get("cal");
      const dateParam = params.get("date");
      if (sportParam) setSelectedSportState(sportParam);
      setShowCalendarState(calParam === "1");
      if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
        setSelectedDate(dateParam);
      }
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  const setSelectedSport = (nextSport: string) => {
    setSelectedSportState(nextSport);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("sport", nextSport);
      window.history.replaceState(window.history.state, "", url.toString());
    }
  };

  const setShowCalendar = (open: boolean) => {
    if (open === showCalendar) return;
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (open) {
        url.searchParams.set("cal", "1");
        window.history.pushState(
          { ...(window.history.state ?? {}), turfCal: true },
          "",
          url.toString(),
        );
        setShowCalendarState(true);
        return;
      }
      if ((window.history.state as { turfCal?: boolean } | null)?.turfCal) {
        window.history.back();
        return;
      }
      url.searchParams.delete("cal");
      window.history.replaceState(window.history.state, "", url.toString());
    }
    setShowCalendarState(open);
  };
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTurfDateString(new Date(), "Asia/Kolkata"),
  );
  const [selectedCourtId, setSelectedCourtId] = useState<string>("");

  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [showPhonePrompt, setShowPhonePrompt] = useState(false);
  const [bookingSuccessBanner, setBookingSuccessBanner] = useState<string | null>(
    null,
  );
  const [reviewingBooking, setReviewingBooking] = useState<Booking | null>(
    null,
  );

  const [newBookingStart, setNewBookingStart] = useState("10:00");
  const [newBookingEnd, setNewBookingEnd] = useState("11:00");
  const [pendingBooking, setPendingBooking] = useState<{
    courtId: string;
    sport: SportType;
    date: string;
    startTime: string;
    endTime: string;
    totalAmount: number;
    reservationFee: number;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!slug) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        setTurfError("Invalid turf link.");
        setTurfLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    getTurfBySlug(slug)
      .then((projection) => {
        if (cancelled) return;
        setTurf(projection);
        setTurfError(null);

        if (projection.status === "published") {
          const tz = projection.timezone || "Asia/Kolkata";
          setSelectedDate(getTurfDateString(new Date(), tz));

          const firstSport = projection.availableSports?.[0] || "FOOTBALL";
          setSelectedSport(
            firstSport.charAt(0) + firstSport.slice(1).toLowerCase(),
          );

          const nextWindow = getNextHourInTimezone(
            tz,
            projection.operatingHours?.closeHour ?? 24,
          );
          setNewBookingStart(nextWindow.start);
          setNewBookingEnd(nextWindow.end);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setTurf(null);
        setTurfError(
          err instanceof Error ? err.message : "Turf not found or unavailable.",
        );
      })
      .finally(() => {
        if (!cancelled) {
          setTurfLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const publishedTurf: PublishedTurfProjection | null =
    turf && turf.status === "published" ? turf : null;

  // Record visit ONLY when turf.status === "published"
  useEffect(() => {
    if (!publishedTurf) return;
    if (recordedTurfIdRef.current === publishedTurf.id) return;
    recordedTurfIdRef.current = publishedTurf.id;

    void recordVisit({
      turfId: publishedTurf.id,
      slug: publishedTurf.slug,
      name: publishedTurf.name,
      city: publishedTurf.location?.city || "",
      sports: publishedTurf.availableSports || [],
      coverImage: publishedTurf.images?.[0] || DEFAULT_TURF_IMAGE,
      minPrice: publishedTurf.minPrice ?? 0,
      status: "published",
    });
  }, [publishedTurf, recordVisit]);

  const { courts, loading: courtsLoading } = useCourts({
    mode: "public",
    initialCourts: publishedTurf?.courts,
    enabled: Boolean(publishedTurf),
  });

  const {
    allBookings,
    loading: bookingsLoading,
    refresh: refreshAvailability,
  } = useBookings({
    turfId: publishedTurf?.id ?? null,
    date: selectedDate,
    mode: "public",
    timezone: publishedTurf?.timezone || "Asia/Kolkata",
    pollIntervalMs: 10_000,
    enabled: Boolean(publishedTurf),
  });

  const sportCourts = useMemo(
    () => getCourtsForSport(courts, selectedSport),
    [courts, selectedSport],
  );

  const dateOptions = useMemo(
    () => buildDateOptions(publishedTurf?.timezone || "Asia/Kolkata"),
    [publishedTurf?.timezone],
  );

  const handleOpenNewBooking = () => {
    if (!publishedTurf) return;
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    if (!userData?.phone) {
      setShowPhonePrompt(true);
      return;
    }

    const nextWindow = getNextHourInTimezone(
      publishedTurf.timezone || "Asia/Kolkata",
      publishedTurf.operatingHours?.closeHour ?? 24,
    );
    setNewBookingStart(nextWindow.start);
    setNewBookingEnd(nextWindow.end);
    setSelectedCourtId(sportCourts[0]?.id || "");
    setIsBookingModalOpen(true);
  };

  const handleSlotClick = (hour: number, courtId: string) => {
    if (!publishedTurf) return;
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    if (!userData?.phone) {
      setShowPhonePrompt(true);
      return;
    }

    const closeHour = publishedTurf.operatingHours?.closeHour ?? 24;
    const startStr = `${hour.toString().padStart(2, "0")}:00`;
    const endHour = Math.min(closeHour, hour + 1);
    const endStr =
      endHour === 24
        ? "00:00"
        : `${endHour.toString().padStart(2, "0")}:00`;

    setNewBookingStart(startStr);
    setNewBookingEnd(endStr);
    setSelectedCourtId(courtId);
    setIsBookingModalOpen(true);
  };

  const handleInitiateBooking = async () => {
    if (!publishedTurf) return;
    if (!user) {
      setIsBookingModalOpen(false);
      setIsLoginModalOpen(true);
      return;
    }
    if (!userData?.phone) {
      setIsBookingModalOpen(false);
      setShowPhonePrompt(true);
      return;
    }

    const court =
      sportCourts.find((c) => c.id === selectedCourtId) || sportCourts[0];
    if (!court) {
      throw new Error("No active court available for this sport.");
    }

    const sportEnum = selectedSport.toUpperCase() as SportType;
    const base = new Date(`${selectedDate}T00:00:00Z`).getTime();
    const [sh, sm] = newBookingStart.split(":").map(Number);
    const [eh, em] = newBookingEnd.split(":").map(Number);
    const startMs = base + ((sh || 0) * 60 + (sm || 0)) * 60_000;
    const endMinutes =
      newBookingEnd === "00:00" && ((sh || 0) > 0 || (sm || 0) > 0)
        ? 24 * 60
        : (eh || 0) * 60 + (em || 0);
    const endMs = base + endMinutes * 60_000;

    const pricing = calculateBookingPrice({
      sport: sportEnum,
      startTime: startMs,
      endTime: endMs,
      turf: publishedTurf,
      court,
    });

    const bookingDraft = {
      courtId: court.id,
      sport: sportEnum,
      date: selectedDate,
      startTime: newBookingStart,
      endTime: newBookingEnd,
      totalAmount: pricing.totalAmount,
      reservationFee: pricing.reservationFee,
    };

    setIsBookingModalOpen(false);
    if (pricing.reservationFee <= 0) {
      await submitUserBooking(bookingDraft, "");
      return;
    }

    setPendingBooking(bookingDraft);
    setIsPaymentModalOpen(true);
  };

  const submitUserBooking = async (
    bookingDraft: NonNullable<typeof pendingBooking>,
    screenshotUrl: string,
  ) => {
    if (!publishedTurf || !user) return;

    const customerPhone = userData?.phone || user.phoneNumber || "";
    const customerName =
      userData?.name || user.displayName || "Turf Player";

    const { booking } = await createBooking(publishedTurf.id, {
      courtId: bookingDraft.courtId,
      sport: bookingDraft.sport,
      date: bookingDraft.date,
      startTime: bookingDraft.startTime,
      endTime: bookingDraft.endTime,
      userName: customerName,
      userPhone: customerPhone,
      ...(screenshotUrl ? { paymentScreenshotUrl: screenshotUrl } : {}),
    });

    setIsPaymentModalOpen(false);
    setPendingBooking(null);
    await refreshAvailability();
    setBookingSuccessBanner(
      "Booking request submitted! Opening WhatsApp confirmation...",
    );

    const adminPhone = publishedTurf.adminDetails?.phone;
    if (adminPhone) {
      const [sh, sm] = bookingDraft.startTime.split(":").map(Number);
      const [eh, em] = bookingDraft.endTime.split(":").map(Number);
      const startHour = (sh || 0) + (sm || 0) / 60;
      const rawEnd = (eh || 0) + (em || 0) / 60;
      const endHour =
        bookingDraft.endTime === "00:00" && startHour > 0 ? 24 : rawEnd;
      const courtName = courts.find((c) => c.id === booking.courtId)?.name;

      const message = getAdminRequestMessage(
        {
          id: booking.id,
          turfId: publishedTurf.id,
          turfName: publishedTurf.name,
          sport: bookingDraft.sport,
          startTime: startHour,
          endTime: endHour,
          date: bookingDraft.date,
          courtId: booking.courtId,
          userName: customerName,
          userPhone: customerPhone,
        },
        {
          turfName: publishedTurf.name,
          turfPhone: adminPhone,
          courtName,
        },
      );
      const waLink = generateWhatsAppLink(adminPhone, message);
      window.location.href = waLink;
    }
  };

  const handleConfirmPayment = async (screenshotUrl: string) => {
    if (!pendingBooking) return;
    await submitUserBooking(pendingBooking, screenshotUrl);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-zinc-950 text-zinc-900 dark:text-white">
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-20 space-y-6">
        {turfLoading ? (
          <div className="space-y-6 animate-pulse" aria-busy="true">
            <div className="bg-white dark:bg-zinc-900 rounded-[28px] p-4 border border-zinc-200 dark:border-zinc-800 space-y-4">
              <div className="h-44 sm:h-52 rounded-[22px] bg-zinc-200 dark:bg-zinc-800" />
              <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                <div className="space-y-2">
                  <div className="h-6 w-48 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
                  <div className="h-3.5 w-32 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                </div>
                <div className="flex gap-2">
                  <div className="h-9 w-24 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
                  <div className="h-9 w-24 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 border border-zinc-200 dark:border-zinc-800 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-12 h-3 rounded bg-zinc-200 dark:bg-zinc-800 shrink-0" />
                  <div className="flex-1 h-14 rounded-2xl bg-zinc-100 dark:bg-zinc-800" />
                </div>
              ))}
            </div>
          </div>
        ) : turfError || !turf ? (
          <div
            role="alert"
            className="bg-white dark:bg-zinc-900 rounded-[28px] p-8 border border-zinc-200 dark:border-zinc-800 text-center space-y-4"
          >
            <AlertTriangle
              className="w-12 h-12 text-amber-600 mx-auto"
              aria-hidden="true"
            />
            <h1 className="text-2xl font-black text-zinc-900 dark:text-white">
              Turf Not Found
            </h1>
            <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300 max-w-md mx-auto">
              {turfError ||
                "We couldn't find a turf at this link. It may have been moved or removed."}
            </p>
            <Link
              href="/"
              className="min-h-[48px] px-6 py-3 rounded-2xl bg-[#d9f99d] text-zinc-950 text-sm font-black inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
            >
              Browse Published Turfs
            </Link>
          </div>
        ) : !publishedTurf ? (
          <section
            aria-labelledby="turf-unavailable-heading"
            className="bg-white dark:bg-zinc-900 rounded-[28px] p-8 border border-amber-300 dark:border-amber-800 text-center space-y-4"
          >
            <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mx-auto">
              <ShieldAlert
                className="w-7 h-7 text-amber-700 dark:text-amber-400"
                aria-hidden="true"
              />
            </div>
            <h1
              id="turf-unavailable-heading"
              className="text-2xl font-black text-zinc-900 dark:text-white"
            >
              {turf.name}
            </h1>
            <p
              role="status"
              className="text-sm font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 rounded-2xl border border-amber-200 dark:border-amber-800 max-w-lg mx-auto"
            >
              This turf is currently unavailable for online bookings.
            </p>
            <div>
              <Link
                href="/"
                className="min-h-[48px] px-6 py-3 rounded-2xl bg-[#d9f99d] text-zinc-950 text-sm font-black inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
              >
                Explore Other Turfs
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* Compact Top Bar with Turf Name & Back/Home Navigation */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {showCalendar ? (
                  <button
                    type="button"
                    onClick={() => setShowCalendar(false)}
                    aria-label="Back to turf overview"
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-black text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back</span>
                  </button>
                ) : null}
                <Link
                  href="/"
                  aria-label="Go to Home"
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-black text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <HomeIcon className="w-4 h-4" aria-hidden="true" />
                  <span>Home</span>
                </Link>
              </div>
              <p className="text-sm sm:text-base font-black text-zinc-900 dark:text-white truncate">
                {publishedTurf.name}
              </p>
            </div>

            {bookingSuccessBanner && (
              <div
                role="status"
                className="p-4 rounded-2xl bg-lime-100 dark:bg-lime-900/30 border border-lime-300 dark:border-lime-800 text-sm font-bold text-lime-900 dark:text-lime-200"
              >
                {bookingSuccessBanner}
              </div>
            )}

            {(() => {
              const galleryImages = publishedTurf.images?.length
                ? publishedTurf.images
                : [DEFAULT_TURF_IMAGE];
              const safeIdx =
                ((activePhotoIdx % galleryImages.length) +
                  galleryImages.length) %
                galleryImages.length;

              const renderPhotoCarousel = (heightClass: string) => (
                <div
                  className={`${heightClass} relative bg-zinc-100 dark:bg-zinc-800 overflow-hidden`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={galleryImages[safeIdx]}
                    alt={`${publishedTurf.name} photo ${safeIdx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {galleryImages.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Previous photo"
                        onClick={() =>
                          setActivePhotoIdx(
                            (prev) =>
                              (prev - 1 + galleryImages.length) %
                              galleryImages.length,
                          )
                        }
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400"
                      >
                        <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next photo"
                        onClick={() =>
                          setActivePhotoIdx(
                            (prev) => (prev + 1) % galleryImages.length,
                          )
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400"
                      >
                        <ChevronRight className="w-5 h-5" aria-hidden="true" />
                      </button>
                      <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/65 text-white text-[11px] font-black tabular-nums">
                        {safeIdx + 1} / {galleryImages.length}
                      </span>
                    </>
                  )}
                </div>
              );

              return !showCalendar ? (
              <>
                {/* Venue Overview Card */}
                <section
                  aria-labelledby="venue-title"
                  className="bg-white dark:bg-zinc-900 rounded-[28px] border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden"
                >
                  <div className="grid md:grid-cols-12">
                    <div className="md:col-span-5">
                      {renderPhotoCarousel("h-56 md:h-full min-h-[224px]")}
                    </div>

                    <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <h1
                          id="venue-title"
                          className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white"
                        >
                          {publishedTurf.name}
                        </h1>

                        <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300 flex items-start gap-2">
                          <MapPin
                            className="w-4 h-4 mt-0.5 shrink-0 text-lime-700 dark:text-lime-400"
                            aria-hidden="true"
                          />
                          <span>
                            {[
                              publishedTurf.location.address,
                              publishedTurf.location.city,
                              publishedTurf.location.state,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
                        </p>

                        <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-zinc-700 dark:text-zinc-300 pt-1">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="w-4 h-4" aria-hidden="true" />
                            {String(publishedTurf.operatingHours.openHour).padStart(
                              2,
                              "0",
                            )}
                            :00 –{" "}
                            {publishedTurf.operatingHours.closeHour >= 24
                              ? "00:00"
                              : `${String(publishedTurf.operatingHours.closeHour).padStart(2, "0")}:00`}
                          </span>

                          {publishedTurf.adminDetails.phone && (
                            <a
                              href={`tel:${publishedTurf.adminDetails.phone}`}
                              className="inline-flex items-center gap-1.5 text-lime-800 dark:text-lime-300 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 rounded"
                            >
                              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                              {publishedTurf.adminDetails.phone}
                            </a>
                          )}
                        </div>
                      </div>

                      {publishedTurf.facilities.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                          {publishedTurf.facilities.map((facility) => (
                            <span
                              key={facility}
                              className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-[11px] font-bold"
                            >
                              {facility}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* Sport Selection Cards -> opens Calendar */}
                <section aria-label="Available sports" className="space-y-3">
                  <h2 className="text-sm font-black uppercase tracking-wider text-zinc-700 dark:text-zinc-300 px-1">
                    Select a Sport to Book
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {publishedTurf.availableSports.map((sport) => {
                      const upper = sport.toUpperCase();
                      const meta = SPORT_DISPLAY_META[upper];
                      const label =
                        meta?.label ||
                        upper.charAt(0) + upper.slice(1).toLowerCase();
                      const emoji = meta?.emoji || "🏅";
                      const matchingCourts = getCourtsForSport(courts, label);
                      return (
                        <button
                          key={sport}
                          type="button"
                          onClick={() => {
                            setSelectedSport(label);
                            setShowCalendar(true);
                          }}
                          className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-lime-500 rounded-[24px] p-5 flex items-center justify-between gap-3 text-left shadow-sm transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                        >
                          <div className="flex items-center gap-3.5">
                            <span
                              className="w-12 h-12 rounded-2xl bg-[#d9f99d] flex items-center justify-center text-2xl shrink-0"
                              aria-hidden="true"
                            >
                              {emoji}
                            </span>
                            <div>
                              <p className="text-base font-black text-zinc-900 dark:text-white">
                                {label}
                              </p>
                              <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
                                {matchingCourts.length}{" "}
                                {upper === "BADMINTON"
                                  ? matchingCourts.length === 1
                                    ? "Court"
                                    : "Courts"
                                  : matchingCourts.length === 1
                                    ? "Ground"
                                    : "Grounds"}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-black uppercase tracking-wider text-lime-700 dark:text-lime-400">
                            Book →
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </>
            ) : (
              /* Real-time Slot Schedule + Photo Carousel */
              <div className="space-y-4">
                {renderPhotoCarousel("h-40 sm:h-48 rounded-[24px] border border-zinc-200 dark:border-zinc-800 shadow-sm")}
                <BookingView
                  turfName={publishedTurf.name}
                  selectedSport={selectedSport}
                  availableSports={publishedTurf.availableSports}
                  onSelectSport={setSelectedSport}
                  selectedDate={selectedDate}
                  dateOptions={dateOptions}
                  onSelectDate={setSelectedDate}
                  courts={sportCourts}
                  allBookings={allBookings}
                  loading={courtsLoading || bookingsLoading}
                  currentUserId={user?.uid}
                  currentUserPhotoUrl={
                    userData?.photoURL || user?.photoURL || undefined
                  }
                  openHour={publishedTurf.operatingHours.openHour}
                  closeHour={publishedTurf.operatingHours.closeHour}
                  timezone={publishedTurf.timezone}
                  onBack={() => setShowCalendar(false)}
                  onOpenModal={handleOpenNewBooking}
                  onBookingClick={(booking) => {
                    setReviewingBooking(booking);
                  }}
                  onSlotClick={handleSlotClick}
                />
              </div>
            );
            })()}
          </>
        )}
      </main>

      {isBookingModalOpen && publishedTurf && (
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
          onClose={() => setIsBookingModalOpen(false)}
          onConfirm={handleInitiateBooking}
          existingBookings={allBookings}
          reservationFee={publishedTurf.paymentConfig.advancePaymentAmount}
          pricingDefaults={publishedTurf.pricingDefaults}
          paymentConfig={publishedTurf.paymentConfig}
          openHour={publishedTurf.operatingHours.openHour}
          closeHour={publishedTurf.operatingHours.closeHour}
          availableSports={publishedTurf.availableSports}
          selectedDateStr={selectedDate}
          timezone={publishedTurf.timezone}
        />
      )}

      {isPaymentModalOpen && publishedTurf && pendingBooking && (
        <PaymentModal
          amount={pendingBooking.reservationFee}
          turfName={publishedTurf.name}
          sport={pendingBooking.sport}
          userPhone={userData?.phone || user?.phoneNumber || ""}
          upiId={publishedTurf.paymentConfig.upiId}
          qrImageUrl={publishedTurf.paymentConfig.qrImageUrl}
          onClose={() => {
            setIsPaymentModalOpen(false);
            setPendingBooking(null);
          }}
          onConfirm={handleConfirmPayment}
        />
      )}

      {reviewingBooking && publishedTurf && (
        <ReviewModal
          booking={reviewingBooking}
          turfId={publishedTurf.id}
          turfName={publishedTurf.name}
          adminPhone={publishedTurf.adminDetails.phone}
          courts={courts}
          isAdmin={false}
          onClose={() => setReviewingBooking(null)}
          onUpdate={() => setReviewingBooking(null)}
        />
      )}

      {(showPhonePrompt || (user && userData && !userData.phone)) && (
        <PhoneModal
          onSuccess={() => {
            setShowPhonePrompt(false);
          }}
        />
      )}

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />

      {!publishedTurf && !turfLoading && (
        <div className="sr-only">
          <Loader2 className="w-4 h-4" />
        </div>
      )}

      <BottomNav
        view="home"
        setView={(nextView) => {
          router.push(nextView === "home" ? "/" : `/?view=${nextView}`);
        }}
      />
    </div>
  );
}
