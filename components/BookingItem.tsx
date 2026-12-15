"use client";

import { Star } from "lucide-react";
import { Booking } from "@/app/types";
import { formatTime } from "@/lib/whatsappUtils";

interface BookingItemProps {
  booking: Booking;
  isAdminView?: boolean;
  currentUserId?: string;
  currentUserPhotoUrl?: string;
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
  currentUserPhotoUrl,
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
    (!isAdminView && Boolean(currentUserId && booking.userId === currentUserId)) ||
    (isAdminView && (isAdminBooking || Boolean(currentUserId && booking.userId === currentUserId)));

  const cols = Math.max(1, totalColumns);
  const leftExpr = `calc(${(columnIndex / cols) * 100}% + 4px)`;
  const widthExpr = `calc(${100 / cols}% - 8px)`;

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

  const isGreenConfirmed =
    isConfirmed && !isRemainingUnpaidOnAdmin && !isAdminBooking && !isPending;

  const colorClasses = isRemainingUnpaidOnAdmin
    ? "bg-gradient-to-br from-yellow-200 via-yellow-300 to-amber-300 dark:from-yellow-300 dark:via-yellow-400 dark:to-amber-500 border-l-4 border-yellow-700 text-zinc-950"
    : isAdminBooking
      ? "bg-gradient-to-br from-blue-200 via-blue-300 to-indigo-300 dark:from-blue-600 dark:via-blue-700 dark:to-indigo-800 border-l-4 border-blue-800 dark:border-blue-950 text-zinc-950 dark:text-white"
      : isPending
        ? "bg-gradient-to-br from-amber-200 via-amber-300 to-orange-300 dark:from-amber-600 dark:via-amber-700 dark:to-orange-800 border-l-4 border-orange-700 dark:border-orange-950 text-zinc-950 dark:text-white"
        : isGreenConfirmed
          ? "bg-gradient-to-br from-lime-200 via-lime-200 to-lime-300 dark:from-lime-600 dark:via-lime-700 dark:to-green-700 text-zinc-950 dark:text-white"
          : "bg-zinc-200 dark:bg-zinc-800 border-l-4 border-zinc-500 text-zinc-900 dark:text-zinc-100";

  const effectiveEndTime =
    booking.endTime <= booking.startTime && booking.endTime === 0
      ? 24
      : booking.endTime;

  const positionStyle = {
    top: `${(booking.startTime - startHourOffset) * 80 + 16}px`,
    height: `${Math.max(54, (effectiveEndTime - booking.startTime) * 80 - 4)}px`,
    left: leftExpr,
    width: widthExpr,
  };

  const shortDateLabel = (() => {
    if (!booking.date) return "";
    const [y, m, d] = booking.date.split("-").map(Number);
    if (!y || !m || !d) return booking.date;
    return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).toLocaleDateString(
      "en-US",
      { day: "numeric", month: "short", timeZone: "UTC" },
    );
  })();

  const resolvedPhotoUrl =
    booking.userPhotoUrl || (isOwnBooking ? currentUserPhotoUrl : undefined);

  const innerContent = (
    <>
      <div className="flex justify-between items-center gap-1.5 w-full min-w-0">
        <p className="text-[10px] font-black uppercase tracking-tight leading-none truncate flex-1 text-left">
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

      <p className="text-[11px] font-black leading-tight text-left truncate">
        {displayAmount > 0 ? `₹${displayAmount}` : ""}
        {shortDateLabel ? (
          <span className="font-bold opacity-85">
            {displayAmount > 0 ? " • " : ""}
            {shortDateLabel}
          </span>
        ) : null}
      </p>

      <div className="flex items-center justify-between gap-1.5 w-full min-w-0">
        <span className="text-[10px] font-bold uppercase leading-none truncate">
          {statusText}
        </span>
        {resolvedPhotoUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={resolvedPhotoUrl}
            alt={booking.userName || "Player"}
            className="w-5 h-5 rounded-full object-cover border border-white/80 shadow-sm shrink-0"
          />
        ) : (booking.userName || booking.userPhone) ? (
          <span
            title={booking.userName || booking.userPhone}
            className="w-5 h-5 rounded-full bg-black/15 dark:bg-white/20 flex items-center justify-center text-[9px] font-black uppercase shrink-0"
          >
            {(booking.userName || booking.userPhone || "U").charAt(0)}
          </span>
        ) : null}
      </div>
    </>
  );

  if (onBookingClick) {
    return (
      <button
        type="button"
        onClick={() => onBookingClick(booking)}
        aria-label={`${booking.sport} booking from ${formatTime(booking.startTime)} to ${formatTime(booking.endTime)}, status ${statusText}`}
        className={`absolute rounded-xl px-2.5 py-1 shadow-md flex flex-col justify-between overflow-hidden transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 ${colorClasses}`}
        style={positionStyle}
      >
        {innerContent}
      </button>
    );
  }

  return (
    <div
      aria-label={`${booking.sport} reserved from ${formatTime(booking.startTime)} to ${formatTime(booking.endTime)}`}
      className={`absolute rounded-xl px-2.5 py-1 shadow-sm flex flex-col justify-between overflow-hidden ${colorClasses}`}
      style={positionStyle}
    >
      {innerContent}
    </div>
  );
}
