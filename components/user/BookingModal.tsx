"use client";

import { X, Calendar, Loader2 } from "lucide-react";
import { useState } from "react";
import TimeSelect from "./TimeSelect";
import { Court } from "@/types/firebase";

type BookingModalProps = {
  selectedSport: string;
  setSelectedSport: (sport: string) => void;
  courts: Court[];
  selectedCourtId: string;
  setSelectedCourtId: (courtId: string) => void;
  newBookingStart: string;
  setNewBookingStart: (time: string) => void;
  newBookingEnd: string;
  setNewBookingEnd: (time: string) => void;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  calculateAmount: (
    start: string,
    end: string,
    sport: string,
    court?: Court,
  ) => number;
  existingBookings: any[];
  reservationFee: number;
  openHour?: number;
  closeHour?: number;
  isAdmin?: boolean;
};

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
  calculateAmount,
  existingBookings,
  reservationFee,
  openHour = 0,
  closeHour = 24,
  isAdmin,
}: BookingModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const timeToNumber = (val: string) => {
    const [h, m] = val.split(":").map(Number);
    return h + m / 60;
  };

  const startVal = timeToNumber(newBookingStart);
  const endVal = timeToNumber(newBookingEnd);
  const effectiveEndVal =
    newBookingEnd === "00:00" && startVal > 0 ? 24 : endVal;

  const now = new Date();
  const nowVal = now.getHours() + now.getMinutes() / 60;
  const isPastTime = startVal < nowVal;
  const isNextDay = effectiveEndVal < startVal;
  const isSameTime = effectiveEndVal === startVal;
  const isOutsideHours = startVal < openHour || effectiveEndVal > closeHour;

  const activeCourt =
    courts.find((c) => c.id === selectedCourtId) || courts[0];

  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);
  const midnightMs = todayMidnight.getTime();

  const hasOverlap = existingBookings.some((b) => {
    if (!activeCourt) return false;
    const isSameOrConflicting =
      b.courtId === activeCourt.id ||
      activeCourt.conflictingCourtIds?.includes(b.courtId);
    if (!isSameOrConflicting) return false;

    const bStart = b.startTimestamp
      ? (b.startTimestamp - midnightMs) / (1000 * 60 * 60)
      : b.startTime;
    const bEnd = b.endTimestamp
      ? (b.endTimestamp - midnightMs) / (1000 * 60 * 60)
      : b.endTime;

    return startVal < bEnd && effectiveEndVal > bStart;
  });

  const handleConfirm = async () => {
    setLoading(true);
    setError("");
    try {
      await onConfirm();
    } catch (err: any) {
      setError(err.message || "Failed to create booking");
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-end justify-center p-4">
      <div className="bg-white dark:bg-zinc-950 w-full max-w-sm rounded-[40px] p-8 shadow-2xl transition-all animate-in slide-in-from-bottom duration-500 overflow-hidden relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-lime-400 opacity-20" />

        <div className="flex justify-between items-center mb-8">
          <div>
            <h3 className="text-2xl font-black text-zinc-900 dark:text-white">
              New Booking
            </h3>
            <p className="text-xs font-bold text-zinc-400">
              Select your preferred slot
            </p>
          </div>
          <button
            onClick={onClose}
            className="bg-zinc-100 dark:bg-zinc-800 p-3 rounded-full hover:rotate-90 transition-transform"
          >
            <X className="w-5 h-5 text-zinc-400" />
          </button>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 rounded-2xl text-red-600 text-xs font-bold border border-red-100 dark:border-red-900/30">
            {error}
          </div>
        )}

        {hasOverlap && (
          <div className="mb-6 p-4 bg-orange-50 dark:bg-orange-900/20 rounded-2xl text-orange-600 text-xs font-black border border-orange-100 dark:border-orange-900/30 animate-pulse">
            ⚠️ This slot is already booked. Please choose another time.
          </div>
        )}

        {isPastTime && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 rounded-2xl text-red-600 text-xs font-black border border-red-100 dark:border-red-900/30">
            ⚠️ Cannot book a time in the past. Please choose an upcoming time.
          </div>
        )}

        {!isPastTime && isNextDay && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 rounded-2xl text-red-600 text-xs font-black border border-red-100 dark:border-red-900/30">
            ⚠️ Cannot book ahead of today&apos;s date.
          </div>
        )}

        {!isPastTime && !isNextDay && isSameTime && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 rounded-2xl text-red-600 text-xs font-black border border-red-100 dark:border-red-900/30">
            ⚠️ End time must be after start time.
          </div>
        )}

        {!isPastTime && !isNextDay && !isSameTime && isOutsideHours && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 rounded-2xl text-red-600 text-xs font-black border border-red-100 dark:border-red-900/30">
            ⚠️ Bookings are only allowed between {openHour.toString().padStart(2, "0")}:00 and {closeHour === 24 ? "00:00" : closeHour > 24 ? `${(closeHour - 24).toString().padStart(2, "0")}:00 (Next Day)` : `${closeHour.toString().padStart(2, "0")}:00`}.
          </div>
        )}

        <div className="space-y-6">
          {selectedSport.toUpperCase() !== "BADMINTON" && (
            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-3 px-1">
                Choose Sport
              </label>
              <div className="flex gap-3 bg-zinc-50 dark:bg-zinc-900 p-1.5 rounded-2xl border border-zinc-100 dark:border-zinc-800">
                {["Football", "Cricket"].map((sport) => (
                  <button
                    key={sport}
                    onClick={() => setSelectedSport(sport)}
                    className={`flex-1 py-3 rounded-xl text-xs font-black uppercase transition-all ${selectedSport === sport ? "bg-white dark:bg-zinc-800 shadow-sm text-lime-500" : "text-zinc-400"}`}
                  >
                    {sport}
                  </button>
                ))}
              </div>
            </div>
          )}

          {courts.length > 1 && (
            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-3 px-1">
                Choose Ground / Court
              </label>
              <div className="flex flex-wrap gap-2 bg-zinc-50 dark:bg-zinc-900 p-1.5 rounded-2xl border border-zinc-100 dark:border-zinc-800">
                {courts.map((court) => (
                  <button
                    key={court.id}
                    type="button"
                    onClick={() => setSelectedCourtId(court.id)}
                    className={`flex-1 min-w-[80px] py-2.5 px-3 rounded-xl text-xs font-black transition-all ${
                      activeCourt?.id === court.id
                        ? "bg-white dark:bg-zinc-800 shadow-sm text-lime-500"
                        : "text-zinc-400"
                    }`}
                  >
                    {court.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <TimeSelect
              label="Start Time"
              value={newBookingStart}
              onChange={setNewBookingStart}
              minHour={openHour}
              maxHour={closeHour}
            />
            <TimeSelect
              label="End Time"
              value={newBookingEnd}
              onChange={setNewBookingEnd}
              allowMidnight
              minHour={openHour}
              maxHour={closeHour}
            />
          </div>

          <div className="bg-lime-50 dark:bg-lime-900/10 p-6 rounded-[32px] flex justify-between items-center border border-lime-100 dark:border-lime-900/30">
            <div>
              <p className="text-[10px] font-bold text-lime-600 dark:text-lime-400 uppercase tracking-widest">
                Calculated Price
              </p>
              <p className="text-4xl font-black text-zinc-900 dark:text-white">
                ₹{" "}
                {calculateAmount(
                  newBookingStart,
                  newBookingEnd,
                  selectedSport,
                  activeCourt,
                )}
              </p>
            </div>
            <div className="w-14 h-14 bg-white dark:bg-zinc-900 rounded-2xl flex items-center justify-center shadow-sm">
              <Calendar className="w-7 h-7 text-lime-500" />
            </div>
          </div>

          <button
            onClick={handleConfirm}
            disabled={
              loading ||
              hasOverlap ||
              isPastTime ||
              isNextDay ||
              isSameTime ||
              isOutsideHours
            }
            className="w-full bg-[#d9f99d] hover:bg-lime-300 disabled:opacity-50 disabled:grayscale text-black font-black py-5 rounded-[24px] shadow-xl shadow-lime-400/20 active:scale-95 transition-all text-lg flex items-center justify-center gap-3"
          >
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : isAdmin ? (
              "Book Now"
            ) : (
              `Pay ₹${reservationFee} to Book`
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
