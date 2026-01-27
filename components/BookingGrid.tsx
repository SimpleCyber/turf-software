"use client";

import { Calendar } from "lucide-react";
import { Booking } from "@/app/types";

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
        {currentBookings.map((booking) => {
          const isPending = booking.status === "PAYMENT_SUBMITTED";
          const isConfirmed = booking.status === "CONFIRMED";
          const isAdminBooking = booking.isAdminBooking === true;

          return (
            <div
              key={booking.id}
              onClick={() => onBookingClick?.(booking)}
              className={`absolute mx-1 rounded-2xl px-3 py-2 border-l-4 shadow-xl flex flex-col justify-center overflow-hidden transition-all ${
                onBookingClick ? "cursor-pointer active:scale-95" : ""
              } ${
                isAdminBooking
                  ? "bg-gradient-to-br from-blue-300 to-blue-500 dark:from-blue-600 dark:to-blue-800 border-blue-700"
                  : isPending
                    ? "bg-gradient-to-br from-amber-300 to-orange-500 dark:from-amber-600 dark:to-orange-800 border-orange-700"
                    : isConfirmed
                      ? "bg-gradient-to-br from-lime-300 to-lime-500 dark:from-lime-600 dark:to-lime-800 border-lime-700"
                      : "bg-zinc-200 dark:bg-zinc-800 border-zinc-400 opacity-50"
              }`}
              style={{
                top: `${booking.startTime * 80 + 16}px`,
                height: `${(booking.endTime - booking.startTime) * 80 - 4}px`,
                left: isBadminton ? (booking.court === 2 ? "50%" : "0%") : "0%",
                right: isBadminton
                  ? booking.court === 1
                    ? "50%"
                    : "0%"
                  : "0%",
              }}
            >
              <div className="flex justify-between items-start">
                <p
                  className={`text-[9px] font-black uppercase tracking-tighter truncate flex-1 ${isPending || isConfirmed ? "text-amber-900 dark:text-amber-50" : "text-zinc-500"}`}
                >
                  {booking.sport}
                </p>
              </div>
              <p
                className={`text-[10px] font-black mt-0.5 ${isPending || isConfirmed ? "text-black dark:text-white" : "text-zinc-500"}`}
              >
                {booking.amount ? `₹ ${booking.amount}` : "₹ -"}
              </p>
              <div className="mt-1 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <div
                    className={`w-1 h-1 rounded-full animate-pulse ${isPending ? "bg-orange-900" : "bg-lime-900 dark:bg-lime-50"}`}
                  />
                  <p
                    className={`text-[8px] font-bold uppercase ${isPending ? "text-orange-900 dark:text-orange-50" : "text-lime-900 dark:text-lime-50"}`}
                  >
                    {isPending ? "PENDING REVIEW" : "Reserved"}
                  </p>
                </div>
                {booking.userPhotoURL ? (
                  <div className="w-15 h-15 rounded-2xl -mt-8 overflow-hidden border border-black/10 dark:border-white/10 shrink-0">
                    <img
                      src={booking.userPhotoURL}
                      alt="User"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-15 h-15 rounded-2xl -mt-8 bg-black/5 dark:bg-white/5 flex items-center justify-center border border-black/10 dark:border-white/10 shrink-0">
                    <span className="text-[10px] font-black text-black/40 dark:text-white/40">
                      {(booking.userName || booking.userPhone || "?")
                        .charAt(0)
                        .toUpperCase()}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
