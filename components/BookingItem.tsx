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

  const colorClasses = isRemainingUnpaidOnAdmin
    ? "bg-yellow-200 dark:bg-yellow-400 border-yellow-700 text-zinc-950"
    : isAdminBooking
      ? "bg-blue-200 dark:bg-blue-700 border-blue-700 text-zinc-950 dark:text-white"
      : isPending
        ? "bg-amber-200 dark:bg-amber-700 border-orange-700 text-zinc-950 dark:text-white"
        : isConfirmed
          ? "bg-lime-200 dark:bg-lime-700 border-lime-700 text-zinc-950 dark:text-white"
          : "bg-zinc-200 dark:bg-zinc-800 border-zinc-500 text-zinc-900 dark:text-zinc-100";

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

      <p className="text-[11px] font-black mt-0.5 text-left truncate">
        {displayAmount > 0 ? `₹${displayAmount}` : ""}
        {shortDateLabel ? (
          <span className="font-bold opacity-85">
            {displayAmount > 0 ? " • " : ""}
            {shortDateLabel}
          </span>
        ) : null}
      </p>

      <div className="mt-0.5 flex items-center justify-between gap-2 w-full">
        <span className="text-[10px] font-bold uppercase truncate">
          {statusText}
        </span>
        {resolvedPhotoUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={resolvedPhotoUrl}
            alt={booking.userName || "Player"}
            className="w-6 h-6 rounded-full object-cover border border-white/80 shadow-sm shrink-0"
          />
        ) : (booking.userName || booking.userPhone) ? (
          <span
            title={booking.userName || booking.userPhone}
            className="w-6 h-6 rounded-full bg-black/15 dark:bg-white/20 flex items-center justify-center text-[10px] font-black uppercase shrink-0"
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
        className={`absolute rounded-xl px-2.5 py-1.5 border-l-4 shadow-md flex flex-col justify-between overflow-hidden transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 ${colorClasses}`}
        style={positionStyle}
      >
        {innerContent}
      </button>
    );
  }

  return (
    <div
      aria-label={`${booking.sport} reserved from ${formatTime(booking.startTime)} to ${formatTime(booking.endTime)}`}
      className={`absolute rounded-xl px-2.5 py-1.5 border-l-4 shadow-sm flex flex-col justify-between overflow-hidden ${colorClasses}`}
      style={positionStyle}
    >
      {innerContent}
    </div>
  );
}
