"use client";

import { X, Calendar, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import TimeSelect from "./TimeSelect";
import type { Booking } from "@/app/types";
import type { HookCourt } from "@/hooks/useCourts";
import { calculateBookingPrice } from "@/services/bookingService";
import type {
  SportType,
  TurfPaymentConfig,
  TurfPricingDefaults,
} from "@/types/firebase";

type BookingModalProps = {
  selectedSport: string;
  setSelectedSport: (sport: string) => void;
  courts: HookCourt[];
  selectedCourtId: string;
  setSelectedCourtId: (courtId: string) => void;
  newBookingStart: string;
  setNewBookingStart: (time: string) => void;
  newBookingEnd: string;
  setNewBookingEnd: (time: string) => void;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  existingBookings: Booking[];
  reservationFee: number;
  pricingDefaults: TurfPricingDefaults;
  paymentConfig: TurfPaymentConfig;
  openHour?: number;
  closeHour?: number;
  availableSports?: string[];
  selectedDateStr?: string;
  timezone?: string;
  isAdmin?: boolean;
};

function getTodayAndNowInTimezone(timezone: string): {
  todayStr: string;
  nowHours: number;
} {
  const now = new Date();
  try {
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(now);
    const rawH = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
    const m = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
    const h = rawH === 24 ? 0 : rawH;
    return { todayStr, nowHours: h + m / 60 };
  } catch {
    const todayStr = now.toISOString().slice(0, 10);
    return { todayStr, nowHours: now.getHours() + now.getMinutes() / 60 };
  }
}

/**
 * Accessible slot booking modal.
 * Uses the canonical `calculateBookingPrice` from `services/bookingService.ts`
 * so client price previews match server-side pricing 1:1.
 */
export default function BookingModal({
  selectedSport,
  setSelectedSport,
  courts,
  selectedCourtId,
  setSelectedCourtId,
  newBookingStart,
  setNewBookingStart,
  newBookingEnd,
  setNewBookingEnd,
  onClose,
  onConfirm,
  existingBookings,
  reservationFee,
  pricingDefaults,
  paymentConfig,
  openHour = 0,
  closeHour = 24,
  availableSports,
  selectedDateStr,
  timezone = "Asia/Kolkata",
  isAdmin = false,
}: BookingModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const timeToNumber = (val: string) => {
    const [h, m] = val.split(":").map(Number);
    return (h || 0) + (m || 0) / 60;
  };

  const startVal = timeToNumber(newBookingStart);
  const endVal = timeToNumber(newBookingEnd);
  const effectiveEndVal =
    newBookingEnd === "00:00" && startVal > 0 ? 24 : endVal;

  const { todayStr, nowHours } = getTodayAndNowInTimezone(timezone);
  const isToday = !selectedDateStr || selectedDateStr === todayStr;
  const isPastDate = Boolean(selectedDateStr && selectedDateStr < todayStr);
  const isPastTime = isPastDate || (isToday && startVal < nowHours);
  const isNextDay = effectiveEndVal < startVal;
  const isSameTime = effectiveEndVal === startVal;
  const isOutsideHours = startVal < openHour || effectiveEndVal > closeHour;

  const activeCourt =
    courts.find((c) => c.id === selectedCourtId) || courts[0];

  const isCourtBusy = (court: HookCourt | undefined) => {
    if (!court) return false;
    return existingBookings.some((b) => {
      if (b.status === "CANCELLED" || b.status === "NO_SHOW") return false;
      const isSameOrConflicting =
        b.courtId === court.id ||
        court.conflictingCourtIds?.includes(b.courtId || "");
      if (!isSameOrConflicting) return false;
      return startVal < b.endTime && effectiveEndVal > b.startTime;
    });
  };

  const hasOverlap = isCourtBusy(activeCourt);

  // If the currently selected court becomes busy for the chosen time range,
  // automatically switch to the first available court.
  useEffect(() => {
    if (!activeCourt) return;
    const busyNow = existingBookings.some((b) => {
      if (b.status === "CANCELLED" || b.status === "NO_SHOW") return false;
      const isSameOrConflicting =
        b.courtId === activeCourt.id ||
        activeCourt.conflictingCourtIds?.includes(b.courtId || "");
      if (!isSameOrConflicting) return false;
      return startVal < b.endTime && effectiveEndVal > b.startTime;
    });
    if (!busyNow) return;

    const firstFree = courts.find(
      (c) =>
        !existingBookings.some((b) => {
          if (b.status === "CANCELLED" || b.status === "NO_SHOW") return false;
          const isSameOrConflicting =
            b.courtId === c.id ||
            c.conflictingCourtIds?.includes(b.courtId || "");
          if (!isSameOrConflicting) return false;
          return startVal < b.endTime && effectiveEndVal > b.startTime;
        }),
    );
    if (firstFree && firstFree.id !== activeCourt.id) {
      setSelectedCourtId(firstFree.id);
    }
  }, [
    activeCourt,
    courts,
    existingBookings,
    startVal,
    effectiveEndVal,
    setSelectedCourtId,
  ]);

  const durationHours =
    isSameTime || isNextDay ? 0 : Math.max(0, effectiveEndVal - startVal);
  const durationLabel =
    durationHours <= 0
      ? ""
      : Number.isInteger(durationHours)
        ? `${durationHours} ${durationHours === 1 ? "hr" : "hrs"}`
        : `${durationHours.toFixed(2).replace(/\.?0+$/, "")} hrs`;

  const pricePreview = useMemo(() => {
    if (isSameTime || isNextDay) {
      return { totalAmount: 0, hourlyRate: 0, reservationFee };
    }
    try {
      const base = new Date("2026-01-01T00:00:00Z").getTime();
      const startMs = base + Math.round(startVal * 60) * 60_000;
      const endMs = base + Math.round(effectiveEndVal * 60) * 60_000;
      return calculateBookingPrice({
        sport: selectedSport.toUpperCase() as SportType,
        startTime: startMs,
        endTime: endMs,
        turf: { pricingDefaults, paymentConfig },
        court: activeCourt,
      });
    } catch {
      return { totalAmount: 0, hourlyRate: 0, reservationFee };
    }
  }, [
    isSameTime,
    isNextDay,
    startVal,
    effectiveEndVal,
    selectedSport,
    pricingDefaults,
    paymentConfig,
    activeCourt,
    reservationFee,
  ]);

  const handleConfirm = async () => {
    setLoading(true);
    setError("");
    try {
      await onConfirm();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to create booking",
      );
      setLoading(false);
    }
  };

  const sportChoices = (availableSports || ["FOOTBALL", "CRICKET", "BADMINTON"])
    .map((s) => s.toUpperCase())
    .filter((s, idx, arr) => arr.indexOf(s) === idx);

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-end sm:items-center justify-center p-3 sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-zinc-950 w-full max-w-sm rounded-[28px] p-5 sm:p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto no-scrollbar border border-zinc-200 dark:border-zinc-800"
      >
        <div className="w-10 h-1 bg-zinc-200 dark:bg-zinc-800 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex justify-between items-center mb-4">
          <div>
            <h2
              id="booking-modal-title"
              className="text-xl font-black text-zinc-900 dark:text-white leading-tight"
            >
              New Booking
            </h2>
            <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 mt-0.5">
              Select your preferred court & time slot
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking modal"
            className="min-h-[44px] min-w-[44px] bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            <X className="w-4 h-4 text-zinc-700 dark:text-zinc-200" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-700 dark:text-red-300 text-xs font-bold border border-red-200 dark:border-red-900/40"
          >
            {error}
          </div>
        )}

        {hasOverlap && (
          <div
            role="alert"
            className="mb-3 p-3 bg-orange-50 dark:bg-orange-900/20 rounded-xl text-orange-800 dark:text-orange-300 text-xs font-bold border border-orange-200 dark:border-orange-900/40"
          >
            This slot overlaps with an existing booking. Please choose another
            time.
          </div>
        )}

        {isPastTime && (
          <div
            role="alert"
            className="mb-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-700 dark:text-red-300 text-xs font-bold border border-red-200 dark:border-red-900/40"
          >
            Cannot book a time in the past. Please choose an upcoming time.
          </div>
        )}

        {!isPastTime && isNextDay && (
          <div
            role="alert"
            className="mb-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-700 dark:text-red-300 text-xs font-bold border border-red-200 dark:border-red-900/40"
          >
            End time must be within the selected day.
          </div>
        )}

        {!isPastTime && !isNextDay && isSameTime && (
          <div
            role="alert"
            className="mb-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-700 dark:text-red-300 text-xs font-bold border border-red-200 dark:border-red-900/40"
          >
            End time must be after start time.
          </div>
        )}

        {!isPastTime && !isNextDay && !isSameTime && isOutsideHours && (
          <div
            role="alert"
            className="mb-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-700 dark:text-red-300 text-xs font-bold border border-red-200 dark:border-red-900/40"
          >
            Bookings are only allowed between{" "}
            {openHour.toString().padStart(2, "0")}:00 and{" "}
            {closeHour >= 24
              ? "00:00"
              : `${closeHour.toString().padStart(2, "0")}:00`}
            .
          </div>
        )}

        <div className="space-y-4">
          {sportChoices.length > 1 && (
            <div>
              <p className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5 px-1">
                Sport
              </p>
              <div
                role="group"
                aria-label="Select sport"
                className="flex gap-1.5 bg-zinc-100 dark:bg-zinc-900 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800"
              >
                {sportChoices.map((sport) => {
                  const active = selectedSport.toUpperCase() === sport;
                  const label =
                    sport.charAt(0) + sport.slice(1).toLowerCase();
                  return (
                    <button
                      key={sport}
                      type="button"
                      onClick={() => setSelectedSport(label)}
                      className={`flex-1 min-h-[40px] py-2 rounded-lg text-xs font-black uppercase transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                        active
                          ? "bg-white dark:bg-zinc-800 shadow-sm text-lime-700 dark:text-lime-400"
                          : "text-zinc-600 dark:text-zinc-300"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {courts.length > 1 && (
            <div>
              <p className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-1.5 px-1">
                {selectedSport.toUpperCase() === "BADMINTON"
                  ? "Select Court"
                  : "Select Ground"}
              </p>
              <div
                role="group"
                aria-label="Select court or ground"
                className="flex gap-2 overflow-x-auto no-scrollbar p-1"
              >
                {courts.map((court, idx) => {
                  const busy = isCourtBusy(court);
                  const selected = !busy && activeCourt?.id === court.id;
                  return (
                    <button
                      key={court.id}
                      type="button"
                      disabled={busy}
                      title={
                        busy ? `${court.name} (Busy)` : `${court.name}`
                      }
                      aria-pressed={selected}
                      onClick={() => setSelectedCourtId(court.id)}
                      className={`shrink-0 min-h-[44px] min-w-[44px] flex-1 py-2 px-3 rounded-xl text-sm font-black border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                        busy
                          ? "bg-red-500/15 border-red-500 text-red-600 dark:text-red-400 cursor-not-allowed opacity-80"
                          : selected
                            ? "bg-lime-500 border-lime-600 text-zinc-950 shadow-sm"
                            : "bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:border-lime-500"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <TimeSelect
              label="Start Time"
              value={newBookingStart}
              onChange={setNewBookingStart}
              minHour={openHour}
              maxHour={closeHour}
              isToday={isToday}
              timezone={timezone}
            />
            <TimeSelect
              label="End Time"
              value={newBookingEnd}
              onChange={setNewBookingEnd}
              allowMidnight
              minHour={openHour}
              maxHour={closeHour}
              isToday={isToday}
              timezone={timezone}
            />
          </div>

          <div className="bg-lime-50 dark:bg-lime-900/20 px-4 py-3.5 rounded-2xl flex justify-between items-center border border-lime-200 dark:border-lime-900/40">
            <div>
              <p className="text-[11px] font-bold text-lime-800 dark:text-lime-300 uppercase tracking-wider">
                Calculated Price{" "}
                {durationLabel ? `(${durationLabel})` : ""}
              </p>
              <div className="flex items-baseline gap-2">
                <p className="text-2xl font-black text-zinc-900 dark:text-white">
                  ₹{pricePreview.totalAmount}
                </p>
                {pricePreview.hourlyRate > 0 && durationLabel && (
                  <span className="text-xs font-bold text-lime-800/80 dark:text-lime-300/80">
                    @ ₹{pricePreview.hourlyRate}/hr
                  </span>
                )}
              </div>
            </div>
            <div className="w-10 h-10 bg-white dark:bg-zinc-900 rounded-xl flex items-center justify-center shadow-sm">
              <Calendar
                className="w-5 h-5 text-lime-700 dark:text-lime-400"
                aria-hidden="true"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={
              loading ||
              hasOverlap ||
              isPastTime ||
              isNextDay ||
              isSameTime ||
              isOutsideHours ||
              !activeCourt
            }
            className="w-full min-h-[52px] bg-[#d9f99d] hover:bg-lime-300 disabled:opacity-50 disabled:grayscale text-zinc-950 font-black py-3.5 rounded-2xl shadow-lg shadow-lime-400/20 active:scale-95 transition-all text-base flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
          >
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : isAdmin ? (
              "Confirm Walk-in Booking"
            ) : pricePreview.reservationFee <= 0 ? (
              "Confirm Booking"
            ) : (
              `Pay ₹${pricePreview.reservationFee} Advance to Book`
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
