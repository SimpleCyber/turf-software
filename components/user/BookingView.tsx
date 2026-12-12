"use client";

import { ChevronRight, Plus } from "lucide-react";
import BookingGrid from "../BookingGrid";
import { Booking } from "@/app/types";
import { Court } from "@/types/firebase";

type BookingViewProps = {
  selectedSport: string;
  courts: Court[];
  allBookings: Booking[];
  loading?: boolean;
  currentUserId?: string;
  openHour?: number;
  closeHour?: number;
  onBack: () => void;
  onOpenModal: () => void;
  onBookingClick?: (booking: Booking) => void;
  onSlotClick?: (hour: number, courtId: string) => void;
};

export default function BookingView({
  selectedSport,
  courts,
  allBookings,
  loading = false,
  currentUserId,
  openHour = 0,
  closeHour = 24,
  onBack,
  onOpenModal,
  onBookingClick,
  onSlotClick,
}: BookingViewProps) {
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const hours = Array.from(
    { length: Math.max(1, closeHour - openHour) },
    (_, i) => openHour + i,
  );
  const now = new Date();
  const todayISO = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, "0")}-${now.getDate().toString().padStart(2, "0")}`;

  const gridStart = new Date();
  gridStart.setHours(openHour, 0, 0, 0);
  const gridEnd = new Date();
  gridEnd.setHours(closeHour, 0, 0, 0);

  const currentBookings = allBookings.filter((b) => {
    if (b.startTimestamp && b.endTimestamp) {
      return (
        b.endTimestamp > gridStart.getTime() &&
        b.startTimestamp < gridEnd.getTime()
      );
    }
    return b.date === todayISO;
  });

  return (
    <main className="max-w-md mx-auto pt-8 h-screen flex flex-col no-scrollbar">
      <div className="px-5 flex justify-between items-center mb-6">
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
              {selectedSport === "Badminton"
                ? `🏸 Badminton (${courts.length} ${courts.length === 1 ? "Court" : "Courts"})`
                : `⚽ ${selectedSport} (${courts.length} ${courts.length === 1 ? "Ground" : "Grounds"})`}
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
        courts={courts}
        currentBookings={currentBookings}
        loading={loading}
        currentUserId={currentUserId}
        onBookingClick={onBookingClick}
        onSlotClick={onSlotClick}
      />
    </main>
  );
}
