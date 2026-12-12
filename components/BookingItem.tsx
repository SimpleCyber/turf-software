import { Star } from "lucide-react";
import { Booking } from "@/app/types";
import LazyImage from "./LazyImage";

interface BookingItemProps {
  booking: Booking;
  isBadminton?: boolean;
  isAdminView?: boolean;
  currentUserId?: string;
  columnIndex?: number;
  totalColumns?: number;
  startHourOffset?: number;
  onBookingClick?: (booking: Booking) => void;
}

export default function BookingItem({
  booking,
  isBadminton,
  isAdminView = false,
  currentUserId,
  columnIndex,
  totalColumns,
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

  const cols = totalColumns ?? (isBadminton ? 2 : 1);
  const colIdx =
    columnIndex ?? (isBadminton ? (booking.court === 2 ? 1 : 0) : 0);
  const leftPct = `${(colIdx / cols) * 100}%`;
  const rightPct = `${((cols - 1 - colIdx) / cols) * 100}%`;

  return (
    <div
      onClick={() => onBookingClick?.(booking)}
      className={`absolute mx-1 rounded-2xl px-3 py-2 border-l-4 shadow-xl flex flex-col justify-center overflow-hidden transition-all ${
        onBookingClick ? "cursor-pointer active:scale-95" : ""
      } ${
        isRemainingUnpaidOnAdmin
          ? "bg-gradient-to-br from-yellow-200 via-yellow-300 to-yellow-400 dark:from-yellow-400 dark:to-yellow-500 border-yellow-600"
          : isAdminBooking
            ? "bg-gradient-to-br from-blue-300 to-blue-500 dark:from-blue-600 dark:to-blue-800 border-blue-700"
            : isPending
              ? "bg-gradient-to-br from-amber-300 to-orange-500 dark:from-amber-600 dark:to-orange-800 border-orange-700"
              : isConfirmed
                ? "bg-gradient-to-br from-lime-300 to-lime-500 dark:from-lime-600 dark:to-lime-800 border-lime-700"
                : "bg-zinc-200 dark:bg-zinc-800 border-zinc-400 opacity-50"
      }`}
      style={{
        top: `${(booking.startTime - startHourOffset) * 80 + 16}px`,
        height: `${(booking.endTime - booking.startTime) * 80 - 4}px`,
        left: leftPct,
        right: rightPct,
      }}
    >
      <div className="flex justify-between items-start">
        <p
          className={`text-[9px] font-black uppercase tracking-tighter truncate flex-1 ${
            isRemainingUnpaidOnAdmin
              ? "text-yellow-950"
              : isPending || isConfirmed
                ? "text-amber-900 dark:text-amber-50"
                : "text-zinc-500"
          }`}
        >
          {booking.sport}
        </p>
      </div>
      {isOwnBooking && (
        <span
          title="Your Booking"
          className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-white/90 dark:bg-zinc-900/90 shadow-sm flex items-center justify-center z-10"
        >
          <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
        </span>
      )}
      <p
        className={`text-[10px] font-black mt-0.5 ${
          isRemainingUnpaidOnAdmin
            ? "text-yellow-950"
            : isPending || isConfirmed
              ? "text-black dark:text-white"
              : "text-zinc-500"
        }`}
      >
        {booking.amount ? `₹ ${booking.amount}` : "₹ -"}
      </p>
      <div className="mt-1 flex items-center justify-between">
        <div className="flex items-center gap-1">
          <div
            className={`w-1 h-1 rounded-full animate-pulse ${
              isRemainingUnpaidOnAdmin
                ? "bg-yellow-900"
                : isPending
                  ? "bg-orange-900"
                  : "bg-lime-900 dark:bg-lime-50"
            }`}
          />
          <p
            className={`text-[8px] font-bold uppercase ${
              isRemainingUnpaidOnAdmin
                ? "text-yellow-950"
                : isPending
                  ? "text-orange-900 dark:text-orange-50"
                  : "text-lime-900 dark:text-lime-50"
            }`}
          >
            {isPending
              ? "PENDING REVIEW"
              : isRemainingUnpaidOnAdmin
                ? `DUE ₹${booking.remainingAmount ?? Math.max(0, (booking.totalAmount || booking.amount || 0) - (booking.reservationFee || 0))}`
                : "Reserved"}
          </p>
        </div>
        {booking.userPhotoURL ? (
          <LazyImage
            src={booking.userPhotoURL}
            alt="User"
            className="w-15 h-15 rounded-2xl -mt-8 overflow-hidden border border-black/10 dark:border-white/10 shrink-0"
          />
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
}
