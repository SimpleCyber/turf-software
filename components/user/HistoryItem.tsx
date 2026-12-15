"use client";

import { Calendar, ChevronRight, CheckCircle2, Clock } from "lucide-react";
import type { Booking } from "@/app/types";
import { formatTime } from "@/lib/whatsappUtils";

type HistoryItemProps = {
  booking: Booking;
  onClick?: () => void;
};

const STATUS_COLORS: Record<string, string> = {
  HOLDING:
    "text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/30",
  PAYMENT_SUBMITTED:
    "text-orange-800 dark:text-orange-300 bg-orange-100 dark:bg-orange-900/30",
  CONFIRMED:
    "text-lime-800 dark:text-lime-300 bg-lime-100 dark:bg-lime-900/30",
  IN_PROGRESS:
    "text-purple-800 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/30",
  COMPLETED:
    "text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800",
  CANCELLED:
    "text-red-800 dark:text-red-300 bg-red-100 dark:bg-red-900/30",
  NO_SHOW:
    "text-red-800 dark:text-red-300 bg-red-100 dark:bg-red-900/30",
};

/**
 * Accessible booking history card rendered as a native `<button>` (no clickable `<div>`).
 */
export default function HistoryItem({ booking, onClick }: HistoryItemProps) {
  const statusKey = String(booking.status || "HOLDING");
  const statusColor =
    STATUS_COLORS[statusKey] ||
    "text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800";

  const timeRange = `${formatTime(booking.startTime)} - ${formatTime(booking.endTime)}`;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`View ${booking.turfName || "Turf"} ${booking.sport} booking on ${booking.date} from ${timeRange}, status ${statusKey.replace("_", " ")}`}
      className="w-full text-left bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-6 shadow-sm border border-zinc-200 dark:border-zinc-800 transition-all active:scale-[0.99] hover:border-lime-500 dark:hover:border-lime-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
    >
      <div className="flex justify-between items-start gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 bg-lime-100 dark:bg-lime-900/30 rounded-2xl flex items-center justify-center shrink-0">
            <Calendar
              className="w-6 h-6 text-lime-700 dark:text-lime-400"
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0">
            <h4 className="font-black text-base sm:text-lg text-zinc-900 dark:text-white truncate">
              {booking.turfName || `${booking.sport} Venue`}
            </h4>
            <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider truncate">
              {booking.sport}{" "}
              {booking.courtName
                ? `• ${booking.courtName}`
                : /^court_(\d+)$/i.test(booking.courtId || "")
                  ? `• Court ${booking.courtId!.replace(/^court_/i, "")}`
                  : ""}
            </p>
          </div>
        </div>
        <span
          className={`${statusColor} px-3 py-1 rounded-full text-[11px] font-black uppercase shrink-0`}
        >
          {statusKey.replace("_", " ")}
        </span>
      </div>

      <div className="flex justify-between items-end gap-3">
        <div className="grid grid-cols-2 sm:flex gap-x-8 gap-y-3">
          <div>
            <p className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase mb-0.5">
              Time Slot
            </p>
            <p className="text-xs font-black text-zinc-900 dark:text-zinc-100">
              {timeRange}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase mb-0.5">
              Payment
            </p>
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="text-xs font-black text-zinc-900 dark:text-zinc-100">
                ₹{booking.totalAmount || 0}
              </p>
              {booking.isRemainingPaid ? (
                <CheckCircle2
                  className="w-3.5 h-3.5 text-lime-600 dark:text-lime-400"
                  aria-label="Fully paid"
                />
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-zinc-100 dark:bg-zinc-800 rounded-md text-[10px] font-black text-zinc-700 dark:text-zinc-300 uppercase">
                  <Clock className="w-3 h-3" aria-hidden="true" />₹
                  {booking.remainingAmount || 0} Pending
                </span>
              )}
            </div>
          </div>
        </div>
        <ChevronRight
          className="w-5 h-5 text-zinc-500 dark:text-zinc-400 shrink-0"
          aria-hidden="true"
        />
      </div>
    </button>
  );
}
