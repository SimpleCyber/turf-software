"use client";

import { Booking } from "@/app/types";
import { Court } from "@/types/firebase";
import BookingItem from "./BookingItem";

type BookingGridProps = {
  hours: number[];
  courts: Court[];
  currentBookings: Booking[];
  onBookingClick?: (booking: Booking) => void;
  onSlotClick?: (hour: number, courtId: string) => void;
};

export default function BookingGrid({
  hours,
  courts,
  currentBookings,
  onBookingClick,
  onSlotClick,
}: BookingGridProps) {
  const currentHour = new Date().getHours();
  const totalColumns = Math.max(1, courts.length);
  const startHourOffset = hours[0] ?? 0;
  const endHourLimit = (hours[hours.length - 1] ?? 23) + 1;

  if (courts.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center px-6 text-center">
        <p className="text-sm font-bold text-zinc-400">
          No active courts or grounds configured for this sport yet.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto overflow-x-auto no-scrollbar px-5 pb-24 relative">
      <div
        style={{
          minWidth: courts.length > 2 ? `${courts.length * 140 + 48}px` : undefined,
        }}
      >
        {courts.length > 1 && (
          <div className="flex ml-12 mb-4 text-center">
            {courts.map((court, idx) => (
              <div
                key={court.id}
                className={`flex-1 text-[10px] font-black uppercase tracking-widest text-zinc-400 truncate px-1 ${
                  idx > 0
                    ? "border-l border-zinc-200 dark:border-zinc-800"
                    : ""
                }`}
              >
                {court.name}
              </div>
            ))}
          </div>
        )}

        <div className="relative border-l border-zinc-200 dark:border-zinc-800 ml-12 py-4">
          {hours.map((hour) => {
            const isPastHour = hour < currentHour;

            return (
              <div
                key={hour}
                className={`h-20 border-b border-zinc-100 dark:border-zinc-800/50 relative group ${
                  isPastHour
                    ? "bg-zinc-100/60 dark:bg-zinc-900/30 opacity-50"
                    : ""
                }`}
              >
                <span className="absolute -left-12 top-0 -translate-y-1/2 text-[10px] font-bold text-zinc-400 w-10 text-right">
                  {(() => {
                    const dh = hour % 24;
                    return `${dh === 0 ? "00" : dh}:00 ${dh < 12 ? "am" : "pm"}`;
                  })()}
                </span>
                <div className="absolute inset-0 flex">
                  {courts.map((court, idx) => (
                    <div
                      key={court.id}
                      className={`flex-1 transition-colors ${
                        idx > 0
                          ? "border-l border-zinc-100 dark:border-zinc-800/50"
                          : ""
                      } ${
                        isPastHour
                          ? "cursor-not-allowed"
                          : "hover:bg-zinc-50 dark:hover:bg-zinc-900/40 cursor-pointer"
                      }`}
                      onClick={() => !isPastHour && onSlotClick?.(hour, court.id)}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {courts.flatMap((court, colIdx) => {
            const todayMidnight = new Date();
            todayMidnight.setHours(0, 0, 0, 0);
            const midnightMs = todayMidnight.getTime();

            return currentBookings
              .map((b) => {
                if (b.startTimestamp && b.endTimestamp) {
                  const relStart =
                    (b.startTimestamp - midnightMs) / (1000 * 60 * 60);
                  const relEnd =
                    (b.endTimestamp - midnightMs) / (1000 * 60 * 60);
                  return { ...b, startTime: relStart, endTime: relEnd };
                }
                return b;
              })
              .filter(
                (b) =>
                  (b.courtId === court.id ||
                    court.conflictingCourtIds?.includes(b.courtId || "")) &&
                  b.endTime > startHourOffset &&
                  b.startTime < endHourLimit,
              )
              .map((booking) => (
                <BookingItem
                  key={`${court.id}-${booking.id}`}
                  booking={booking}
                  columnIndex={colIdx}
                  totalColumns={totalColumns}
                  startHourOffset={startHourOffset}
                  onBookingClick={onBookingClick}
                />
              ));
          })}
        </div>
      </div>
    </div>
  );
}
