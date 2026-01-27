"use client";

import { Clock } from "lucide-react";
import { Booking } from "@/app/types";
import DateSeparator from "./DateSeparator";
import HistoryItem from "./HistoryItem";

type HistoryViewProps = {
  groundBookings: Record<string, Booking[]>;
  userId?: string;
  onBookingClick?: (booking: Booking) => void;
};

export default function HistoryView({
  groundBookings,
  userId,
  onBookingClick,
}: HistoryViewProps) {
  const allBookings = Object.values(groundBookings)
    .flat()
    .filter((booking) => !userId || booking.userId === userId)
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return String(b.id).localeCompare(String(a.id));
    });

  const groupedBookings = allBookings.reduce(
    (acc, booking) => {
      if (!acc[booking.date]) acc[booking.date] = [];
      acc[booking.date].push(booking);
      return acc;
    },
    {} as Record<string, Booking[]>,
  );

  return (
    <main className="max-w-md mx-auto px-5 pt-12 h-screen overflow-y-auto no-scrollbar pb-32">
      <h2 className="text-3xl font-black text-zinc-900 dark:text-white mb-8 tracking-tight">
        Booking History
      </h2>
      {allBookings.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 opacity-40">
          <Clock className="w-16 h-16 mb-4 text-black dark:text-white" />
          <p className="font-bold text-sm uppercase tracking-widest">
            No bookings yet
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          {Object.entries(groupedBookings).map(([date, bookings]) => (
            <div key={date}>
              <DateSeparator date={date} />
              <div className="space-y-5">
                {bookings.map((booking) => (
                  <HistoryItem
                    key={booking.id}
                    booking={booking}
                    onClick={() => onBookingClick?.(booking)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
