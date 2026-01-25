"use client";

import { X, Calendar } from "lucide-react";

type BookingModalProps = {
  selectedSport: string;
  isBadminton: boolean;
  selectedCourt: 1 | 2;
  setSelectedCourt: (court: 1 | 2) => void;
  newBookingStart: string;
  setNewBookingStart: (time: string) => void;
  newBookingEnd: string;
  setNewBookingEnd: (time: string) => void;
  onClose: () => void;
  onConfirm: () => void;
  calculateAmount: (start: string, end: string, sport: string) => number;
};

export default function BookingModal({
  selectedSport,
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
}: BookingModalProps) {
  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-end sm:items-center justify-center p-4">
      <div className="bg-white dark:bg-zinc-950 w-full max-w-sm rounded-[40px] p-8 shadow-2xl transition-all animate-in slide-in-from-bottom duration-500">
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
            className="bg-zinc-100 dark:bg-zinc-800 p-3 rounded-full"
          >
            <X className="w-5 h-5 text-zinc-400" />
          </button>
        </div>

        <div className="space-y-6">
          {isBadminton && (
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
          )}

          <div className="grid grid-cols-2 gap-4">
            <TimeInput
              label="Start Time"
              value={newBookingStart}
              onChange={setNewBookingStart}
            />
            <TimeInput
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
            onClick={onConfirm}
            className="w-full bg-[#d9f99d] hover:bg-lime-300 text-black font-black py-5 rounded-[24px] shadow-xl shadow-lime-400/20 active:scale-95 transition-all text-lg"
          >
            Hold this Slot
          </button>
        </div>
      </div>
    </div>
  );
}

function TimeInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2 px-1">
        {label}
      </label>
      <input
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 rounded-2xl py-4 px-6 text-lg font-black outline-none focus:ring-2 focus:ring-lime-400 shadow-inner"
      />
    </div>
  );
}
