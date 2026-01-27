"use client";

import { Calendar, Loader2 } from "lucide-react";
import { Booking } from "@/app/types";
import BookingItem from "./BookingItem";

type BookingGridProps = {
  hours: number[];
  isBadminton: boolean;
  currentBookings: Booking[];
  onBookingClick?: (booking: Booking) => void;
  onSlotClick?: (hour: number, court?: 1 | 2) => void;
};

export default function BookingGrid({
  hours,
  isBadminton,
  currentBookings,
  onBookingClick,
  onSlotClick,
}: BookingGridProps) {
  return (
    <div className="flex-1 overflow-y-auto no-scrollbar px-5 pb-24 relative">
      {isBadminton && (
        <div className="flex ml-12 mb-4 text-center">
          <div className="flex-1 text-[10px] font-black uppercase tracking-widest text-zinc-400">
            Court 1
          </div>
          <div className="flex-1 text-[10px] font-black uppercase tracking-widest text-zinc-400 border-l border-zinc-200 dark:border-zinc-800">
            Court 2
          </div>
        </div>
      )}
      <div className="relative border-l border-zinc-200 dark:border-zinc-800 ml-12 py-4">
        {hours.map((hour) => (
          <div
            key={hour}
            className="h-20 border-b border-zinc-100 dark:border-zinc-800/50 relative group"
          >
            <span className="absolute -left-12 top-0 -translate-y-1/2 text-[10px] font-bold text-zinc-400 w-10 text-right">
              {hour === 0 ? "00" : hour}:00 {hour < 12 ? "am" : "pm"}
            </span>
            {isBadminton ? (
              <div className="absolute inset-0 flex">
                <div
                  className="flex-1 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 cursor-pointer transition-colors"
                  onClick={() => onSlotClick?.(hour, 1)}
                />
                <div
                  className="flex-1 border-l border-zinc-100 dark:border-zinc-800/50 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 cursor-pointer transition-colors"
                  onClick={() => onSlotClick?.(hour, 2)}
                />
              </div>
            ) : (
              <div
                className="absolute inset-0 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 cursor-pointer transition-colors"
                onClick={() => onSlotClick?.(hour)}
              />
            )}
          </div>
        ))}
        {currentBookings.map((booking) => (
          <BookingItem
            key={booking.id}
            booking={booking}
            isBadminton={isBadminton}
            onBookingClick={onBookingClick}
          />
        ))}
      </div>
    </div>
  );
}
