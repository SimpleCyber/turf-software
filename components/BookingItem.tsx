"use client";

import { Star } from "lucide-react";
import { Booking } from "@/app/types";
import { formatTime } from "@/lib/whatsappUtils";

interface BookingItemProps {
  booking: Booking;
  isAdminView?: boolean;
  currentUserId?: string;
  columnIndex?: number;
  totalColumns?: number;
  startHourOffset?: number;
  onBookingClick?: (booking: Booking) => void;
}

/**
 * Renders a single booked/reserved time block on the `BookingGrid`.
 * Uses a native `<button>` when interactive (`onBookingClick`) and preserves
 * WCAG contrast on status badges.
 */
export default function BookingItem({
  booking,
  isAdminView = false,
  currentUserId,
  columnIndex = 0,
  totalColumns = 1,
  startHourOffset = 0,
  onBookingClick,
}: BookingItemProps) {
  const isPending = booking.status === "PAYMENT_SUBMITTED";
  const isConfirmed = booking.status === "CONFIRMED";
  const isAdminBooking = booking.isAdminBooking === true;
  const isRemainingUnpaidOnAdmin =
    isAdminView && isConfirmed && !booking.isRemainingPaid;
  const isOwnBooking =
    !isAdminView && Boolean(currentUserId && booking.userId === currentUserId);

  const cols = Math.max(1, totalColumns);
  const leftPct = `${(columnIndex / cols) * 100}%`;
  const rightPct = `${((cols - 1 - columnIndex) / cols) * 100}%`;

  const displayAmount = Number(booking.totalAmount ?? booking.amount ?? 0);
  const remainingDue =
    booking.remainingAmount ??
    Math.max(0, displayAmount - Number(booking.reservationFee || 0));

  const statusText = isPending
    ? "Pending review"
    : isRemainingUnpaidOnAdmin
      ? `Due ₹${remainingDue}`
      : isConfirmed
        ? "Reserved"
        : String(booking.status || "Booked").replace("_", " ");

  const colorClasses = isRemainingUnpaidOnAdmin
    ? "bg-yellow-200 dark:bg-yellow-400 border-yellow-700 text-zinc-950"
    : isAdminBooking
      ? "bg-blue-200 dark:bg-blue-700 border-blue-700 text-zinc-950 dark:text-white"
      : isPending
        ? "bg-amber-200 dark:bg-amber-700 border-orange-700 text-zinc-950 dark:text-white"
        : isConfirmed
          ? "bg-lime-200 dark:bg-lime-700 border-lime-700 text-zinc-950 dark:text-white"
          : "bg-zinc-200 dark:bg-zinc-800 border-zinc-500 text-zinc-900 dark:text-zinc-100";

  const positionStyle = {
    top: `${(booking.startTime - startHourOffset) * 80 + 16}px`,
    height: `${Math.max(36, (booking.endTime - booking.startTime) * 80 - 4)}px`,
    left: leftPct,
    right: rightPct,
  };

  const innerContent = (
    <>
      <div className="flex justify-between items-start gap-1 w-full">
        <p className="text-[10px] font-black uppercase tracking-tight truncate flex-1 text-left">
          {booking.sport}
        </p>
        {isOwnBooking && (
          <span
            title="Your Booking"
            className="w-5 h-5 rounded-full bg-white/95 dark:bg-zinc-900/95 shadow-sm flex items-center justify-center shrink-0"
          >
            <Star className="w-3 h-3 text-amber-600 fill-amber-500" aria-hidden="true" />
            <span className="sr-only">Your Booking</span>
          </span>
        )}
      </div>

      {displayAmount > 0 && (
        <p className="text-[11px] font-black mt-0.5 text-left">
          ₹{displayAmount}
        </p>
      )}

      <div className="mt-0.5 flex items-center justify-between gap-2 w-full">
        <span className="text-[10px] font-bold uppercase truncate">
          {statusText}
        </span>
        {(booking.userName || booking.userPhone) && (
          <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/10 truncate max-w-[80px]">
            {booking.userName || booking.userPhone}
          </span>
        )}
      </div>
    </>
  );

  if (onBookingClick && (isAdminView || isOwnBooking)) {
    return (
      <button
        type="button"
        onClick={() => onBookingClick(booking)}
        aria-label={`${booking.sport} booking from ${formatTime(booking.startTime)} to ${formatTime(booking.endTime)}, status ${statusText}`}
        className={`absolute mx-1 rounded-2xl px-3 py-2 border-l-4 shadow-md flex flex-col justify-center overflow-hidden transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 ${colorClasses}`}
        style={positionStyle}
      >
        {innerContent}
      </button>
    );
  }

  return (
    <div
      aria-label={`${booking.sport} reserved from ${formatTime(booking.startTime)} to ${formatTime(booking.endTime)}`}
      className={`absolute mx-1 rounded-2xl px-3 py-2 border-l-4 shadow-sm flex flex-col justify-center overflow-hidden ${colorClasses}`}
      style={positionStyle}
    >
      {innerContent}
    </div>
  );
}
