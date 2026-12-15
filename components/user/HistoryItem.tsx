"use client";

import { Calendar, ChevronRight } from "lucide-react";
import type { Booking } from "@/app/types";
import { formatTime } from "@/lib/whatsappUtils";

type HistoryItemProps = {
  booking: Booking;
  onClick?: () => void;
};

type StatusDisplay = {
  label: string;
  classes: string;
};

function getStatusDisplay(booking: Booking): StatusDisplay {
  const statusKey = String(booking.status || "HOLDING").toUpperCase();
  const remaining = Number(booking.remainingAmount || 0);

  if (statusKey === "HOLDING") {
    return {
      label: "Pending",
      classes:
        "text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-900/40",
    };
  }
  if (statusKey === "PAYMENT_SUBMITTED") {
    return {
      label: "Submitted",
      classes:
        "text-orange-800 dark:text-orange-200 bg-orange-100 dark:bg-orange-900/40",
    };
  }
  if (statusKey === "CONFIRMED") {
    if (!booking.isRemainingPaid && remaining > 0) {
      return {
        label: `Pending (₹${remaining} remaining)`,
        classes:
          "text-yellow-900 dark:text-yellow-200 bg-yellow-100 dark:bg-yellow-900/40",
      };
    }
    return {
      label: "Confirmed",
      classes:
        "text-lime-800 dark:text-lime-200 bg-lime-100 dark:bg-lime-900/40",
    };
  }
  if (statusKey === "IN_PROGRESS") {
    return {
      label: "In Progress",
      classes:
        "text-purple-800 dark:text-purple-200 bg-purple-100 dark:bg-purple-900/40",
    };
  }
  if (statusKey === "COMPLETED") {
    return {
      label: "Done",
      classes:
        "text-emerald-800 dark:text-emerald-200 bg-emerald-100 dark:bg-emerald-900/40",
    };
  }
  if (statusKey === "CANCELLED" || statusKey === "NO_SHOW") {
    return {
      label: statusKey === "NO_SHOW" ? "No Show" : "Cancelled",
      classes:
        "text-red-800 dark:text-red-200 bg-red-100 dark:bg-red-900/40",
    };
  }

  return {
    label: statusKey.replace("_", " "),
    classes:
      "text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800",
  };
}

/**
 * Compact, collapsed booking history card rendered as a native `<button>`.
 */
export default function HistoryItem({ booking, onClick }: HistoryItemProps) {
  const { label: statusLabel, classes: statusClasses } =
    getStatusDisplay(booking);
  const timeRange = `${formatTime(booking.startTime)} - ${formatTime(booking.endTime)}`;
  const courtLabel = booking.courtName
    ? booking.courtName
    : /^court_(\d+)$/i.test(booking.courtId || "")
      ? `Court ${booking.courtId!.replace(/^court_/i, "")}`
      : "";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`View ${booking.turfName || "Turf"} ${booking.sport} booking on ${booking.date} from ${timeRange}, status ${statusLabel}`}
      className="w-full text-left bg-white dark:bg-zinc-900 rounded-2xl px-3.5 py-3 shadow-sm border border-zinc-200 dark:border-zinc-800 transition-all active:scale-[0.99] hover:border-lime-500 dark:hover:border-lime-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="w-9 h-9 bg-lime-100 dark:bg-lime-900/30 rounded-xl flex items-center justify-center shrink-0">
          <Calendar
            className="w-4 h-4 text-lime-700 dark:text-lime-400"
            aria-hidden="true"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-black text-sm text-zinc-900 dark:text-white truncate">
              {booking.turfName || `${booking.sport} Venue`}
            </h4>
            <span
              className={`${statusClasses} px-2 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0`}
            >
              {statusLabel}
            </span>
          </div>
          <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
            {booking.sport}
            {courtLabel ? ` • ${courtLabel}` : ""} • {timeRange} • ₹
            {booking.totalAmount || 0}
          </p>
        </div>
      </div>

      <ChevronRight
        className="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0"
        aria-hidden="true"
      />
    </button>
  );
}
