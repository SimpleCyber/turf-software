"use client";

import { ChevronRight, Plus } from "lucide-react";
import BookingGrid from "../BookingGrid";
import { Booking } from "@/app/types";

type BookingViewProps = {
  selectedSport: string;
  groundBookings: Record<string, Booking[]>;
  onBack: () => void;
  onOpenModal: () => void;
  getGroundKey: (sport: string) => string;
  onBookingClick?: (booking: Booking) => void;
  onSlotClick?: (hour: number, court?: 1 | 2) => void;
};

export default function BookingView({
  selectedSport,
  groundBookings,
  onBack,
  onOpenModal,
  getGroundKey,
  onBookingClick,
  onSlotClick,
}: BookingViewProps) {
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const now = new Date();
  const todayISO = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, "0")}-${now.getDate().toString().padStart(2, "0")}`;
  const groundKey = getGroundKey(selectedSport);
  const currentBookings = (groundBookings[groundKey] || []).filter(
    (b) => b.date === todayISO,
  );
  const isBadminton = groundKey === "Badminton";

  return (
    <main className="max-w-md mx-auto pt-8 h-screen flex flex-col no-scrollbar">
      <div className="px-5 flex justify-between items-center mb-6">
        {/* ... (header content) */}
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="w-10 h-10 bg-white dark:bg-zinc-900 rounded-full flex items-center justify-center shadow-sm"
          >
            <ChevronRight className="w-5 h-5 rotate-180 text-black dark:text-white" />
          </button>
          <div>
            <h2 className="text-2xl font-black text-zinc-900 dark:text-white leading-tight">
              {today}
            </h2>
            <p className="text-[10px] uppercase font-bold text-zinc-400 tracking-widest">
              {groundKey === "Football"
                ? "⚽ Football & Cricket Ground"
                : "🏸 Badminton Court"}
            </p>
          </div>
        </div>
        <button
          onClick={onOpenModal}
          className="w-12 h-12 bg-[#d9f99d] rounded-2xl flex items-center justify-center shadow-lg active:scale-95 transition-transform"
        >
          <Plus className="w-6 h-6 text-black" />
        </button>
      </div>
      <BookingGrid
        hours={hours}
        isBadminton={isBadminton}
        currentBookings={currentBookings}
        onBookingClick={onBookingClick}
        onSlotClick={onSlotClick}
      />
    </main>
  );
}
