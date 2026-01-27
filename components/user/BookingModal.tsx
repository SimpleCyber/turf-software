"use client";

import { X, Calendar, Loader2 } from "lucide-react";
import { useState, useEffect, useRef } from "react";

type BookingModalProps = {
  selectedSport: string;
  setSelectedSport: (sport: string) => void;
  isBadminton: boolean;
  selectedCourt: 1 | 2;
  setSelectedCourt: (court: 1 | 2) => void;
  newBookingStart: string;
  setNewBookingStart: (time: string) => void;
  newBookingEnd: string;
  setNewBookingEnd: (time: string) => void;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  calculateAmount: (start: string, end: string, sport: string) => number;
  existingBookings: any[];
  reservationFee: number;
  isAdmin?: boolean;
};

export default function BookingModal({
  selectedSport,
  setSelectedSport,
  isBadminton,
  selectedCourt,
  setSelectedCourt,
  newBookingStart,
  setNewBookingStart,
  newBookingEnd,
  setNewBookingEnd,
  onClose,
  onConfirm,
  calculateAmount,
  existingBookings,
  reservationFee,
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

  const hasOverlap = existingBookings.some((b) => {
    // If badminton, only check for same court
    if (isBadminton && b.court !== selectedCourt) return false;
    // For ground, any ground booking overlaps

    return startVal < b.endTime && endVal > b.startTime;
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

        <div className="space-y-6">
          {isBadminton ? (
            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-3 px-1">
                Choose Court
              </label>
              <div className="flex gap-3 bg-zinc-50 dark:bg-zinc-900 p-1.5 rounded-2xl border border-zinc-100 dark:border-zinc-800">
                {[1, 2].map((c) => (
                  <button
                    key={c}
                    onClick={() => setSelectedCourt(c as 1 | 2)}
                    className={`flex-1 py-3 rounded-xl text-xs font-black transition-all ${selectedCourt === c ? "bg-white dark:bg-zinc-800 shadow-sm text-lime-500" : "text-zinc-400"}`}
                  >
                    COURT {c}
                  </button>
                ))}
              </div>
            </div>
          ) : (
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

          <div className="grid grid-cols-2 gap-4">
            <TimeSelect
              label="Start Time"
              value={newBookingStart}
              onChange={setNewBookingStart}
            />
            <TimeSelect
              label="End Time"
              value={newBookingEnd}
              onChange={setNewBookingEnd}
            />
          </div>

          <div className="bg-lime-50 dark:bg-lime-900/10 p-6 rounded-[32px] flex justify-between items-center border border-lime-100 dark:border-lime-900/30">
            <div>
              <p className="text-[10px] font-bold text-lime-600 dark:text-lime-400 uppercase tracking-widest">
                Calculated Price
              </p>
              <p className="text-4xl font-black text-zinc-900 dark:text-white">
                ₹{" "}
                {calculateAmount(newBookingStart, newBookingEnd, selectedSport)}
              </p>
            </div>
            <div className="w-14 h-14 bg-white dark:bg-zinc-900 rounded-2xl flex items-center justify-center shadow-sm">
              <Calendar className="w-7 h-7 text-lime-500" />
            </div>
          </div>

          <button
            onClick={handleConfirm}
            disabled={loading || hasOverlap}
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

function TimeSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const times = Array.from({ length: 24 * 4 }, (_, i) => {
    const h = Math.floor(i / 4)
      .toString()
      .padStart(2, "0");
    const m = ((i % 4) * 15).toString().padStart(2, "0");
    return `${h}:${m}`;
  });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2 px-1">
        {label}
      </label>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 rounded-2xl py-4 px-6 text-lg font-black outline-none focus:ring-2 focus:ring-lime-400 shadow-inner text-zinc-900 dark:text-white flex justify-between items-center transition-all active:scale-[0.98]"
      >
        <span>{value}</span>
        <svg
          width="12"
          height="8"
          viewBox="0 0 12 8"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`text-zinc-400 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
        >
          <path
            d="M1 1L6 6L11 1"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 w-full mt-2 bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 rounded-2xl shadow-2xl z-[110] max-h-[220px] overflow-y-auto no-scrollbar animate-in fade-in zoom-in duration-200 origin-top p-1">
          <div className="grid grid-cols-1 gap-1">
            {times.map((t) => (
              <button
                key={t}
                onClick={() => {
                  onChange(t);
                  setIsOpen(false);
                }}
                className={`w-full py-3 px-4 rounded-xl text-sm font-bold transition-all text-left flex items-center justify-between ${
                  value === t
                    ? "bg-lime-50 dark:bg-lime-900/20 text-lime-600"
                    : "text-zinc-500 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                }`}
              >
                {t}
                {value === t && (
                  <div className="w-2 h-2 rounded-full bg-lime-500 shadow-sm shadow-lime-500/50" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="text-[8px] font-bold text-zinc-400 mt-1 px-1 opacity-50 uppercase">
        24h Format • 15min intervals
      </p>
    </div>
  );
}
