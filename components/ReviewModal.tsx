"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import {
  X,
  Check,
  AlertCircle,
  ChevronRight,
  Clock,
  Loader2,
  Phone,
  MessageCircle,
  Maximize2,
  ShieldAlert,
  Star,
} from "lucide-react";
import type { Booking } from "@/app/types";
import type { HookCourt } from "@/hooks/useCourts";
import LazyImage from "./LazyImage";
import {
  getBookingPaymentProof,
  updateBookingAction,
  type BookingPaymentProof,
} from "@/services/adminService";
import { useAuth } from "@/contexts/AuthContext";
import {
  formatTime,
  generateWhatsAppLink,
  getUserNotificationMessage,
} from "@/lib/whatsappUtils";
import { getCourtsForSport } from "@/services/courtService";

type ReviewModalProps = {
  booking: Booking;
  turfId?: string;
  turfName?: string;
  adminPhone?: string;
  courts?: HookCourt[];
  isAdmin?: boolean;
  canViewPayments?: boolean;
  canManageBookings?: boolean;
  onClose: () => void;
  onUpdate: () => void;
};

/**
 * Multi-tenant booking review and payment verification modal.
 * - Enforces `canViewPayments` before requesting `/api/turfs/[turfId]/bookings/[id]/payment`.
 * - When `isAdmin && canManageBookings && !canViewPayments`, hides proof UI behind an accessible notice
 *   while keeping operational status actions (`Approve`, `Reject`, `Mark Remaining Paid`) available.
 */
export default function ReviewModal({
  booking,
  turfId,
  turfName,
  adminPhone = "",
  courts = [],
  isAdmin = false,
  canViewPayments = false,
  canManageBookings = false,
  onClose,
  onUpdate,
}: ReviewModalProps) {
  const { user, userData } = useAuth();
  const [payment, setPayment] = useState<BookingPaymentProof | null>(null);
  const [loading, setLoading] = useState(
    Boolean(isAdmin && canViewPayments && (turfId || booking.turfId)),
  );
  const [processing, setProcessing] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectionInput, setShowRejectionInput] = useState(false);
  const [error, setError] = useState("");
  const [isImagePreviewOpen, setIsImagePreviewOpen] = useState(false);
  const [localStatus, setLocalStatus] = useState(booking.status);
  const [localIsRemainingPaid, setLocalIsRemainingPaid] = useState(
    Boolean(booking.isRemainingPaid),
  );

  useEffect(() => {
    setLocalStatus(booking.status);
    setLocalIsRemainingPaid(Boolean(booking.isRemainingPaid));
  }, [booking.id, booking.status, booking.isRemainingPaid]);

  const resolvedTurfId = turfId || booking.turfId || "";
  const resolvedTurfName = turfName || booking.turfName || "Turf";
  const isPending =
    localStatus === "PAYMENT_SUBMITTED" || localStatus === "HOLDING";
  const isConfirmed = localStatus === "CONFIRMED";
  const isCancelled = localStatus === "CANCELLED";

  const canReview = isAdmin && canManageBookings && isPending;
  const canMarkCollected =
    isAdmin && canManageBookings && isConfirmed && !localIsRemainingPaid;
  const isOtherUserBooking =
    !isAdmin && (!user?.uid || booking.userId !== user.uid);

  const totalAmount = Number(booking.totalAmount ?? booking.amount ?? 0);
  const advancePaid = Number(booking.reservationFee ?? 0);
  const remainingAmount =
    booking.remainingAmount !== undefined
      ? Number(booking.remainingAmount)
      : Math.max(0, totalAmount - advancePaid);

  const durationHours = Math.max(0, booking.endTime - booking.startTime);
  const durationLabel =
    durationHours < 1
      ? `${Math.round(durationHours * 60)} mins`
      : Number.isInteger(durationHours)
        ? `${durationHours} ${durationHours === 1 ? "hr" : "hrs"}`
        : `${durationHours.toFixed(2).replace(/\.?0+$/, "")} hrs`;

  const formattedDate = booking.date
    ? new Date(`${booking.date}T00:00:00`).toLocaleDateString("en-US", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

  const sportCourts = getCourtsForSport(courts, String(booking.sport || ""));
  const courtIdx = sportCourts.findIndex((c) => c.id === booking.courtId);
  const matchedCourt =
    courtIdx >= 0
      ? sportCourts[courtIdx]
      : courts.find((c) => c.id === booking.courtId);
  const courtLabel =
    matchedCourt?.name ||
    booking.courtName ||
    (courtIdx >= 0
      ? `Court ${courtIdx + 1}`
      : /^court_(\d+)$/i.test(booking.courtId || "")
        ? `Court ${booking.courtId!.replace(/^court_/i, "")}`
        : "Court");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isImagePreviewOpen) {
          setIsImagePreviewOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isImagePreviewOpen, onClose]);

  useEffect(() => {
    // Strictly skip payment proof fetch if sub-admin lacks `canViewPayments`.
    if (!isAdmin || !canViewPayments || !resolvedTurfId) {
      return;
    }

    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (cancelled) return null;
        setLoading(true);
        return getBookingPaymentProof(resolvedTurfId, String(booking.id));
      })
      .then((data) => {
        if (!cancelled && data) {
          setPayment(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load payment proof.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [booking.id, resolvedTurfId, isAdmin, canViewPayments]);

  const screenshotUrl = isOtherUserBooking
    ? null
    : isAdmin
      ? canViewPayments
        ? payment?.paymentScreenshotUrl || booking.paymentScreenshotUrl || null
        : null
      : booking.paymentScreenshotUrl || null;

  const displayedRejectionReason =
    payment?.rejectionReason || booking.rejectionReason || "";

  const handleApprove = async () => {
    if (!user || !canReview || !resolvedTurfId) return;
    setProcessing(true);
    setError("");
    try {
      await updateBookingAction(resolvedTurfId, String(booking.id), {
        action: "APPROVE",
      });
      if (booking.userPhone) {
        const message = getUserNotificationMessage(booking, true, {
          turfName: resolvedTurfName,
          courtName: courtLabel,
        });
        const link = generateWhatsAppLink(booking.userPhone, message);
        window.location.href = link;
      }
      setLocalStatus("CONFIRMED");
      setProcessing(false);
      onUpdate();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to approve booking",
      );
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!user || !canReview || !resolvedTurfId || !rejectionReason.trim()) {
      return;
    }
    setProcessing(true);
    setError("");
    try {
      await updateBookingAction(resolvedTurfId, String(booking.id), {
        action: "REJECT",
        rejectionReason: rejectionReason.trim(),
      });
      if (booking.userPhone) {
        const message = getUserNotificationMessage(booking, false, {
          turfName: resolvedTurfName,
          courtName: courtLabel,
        });
        const link = generateWhatsAppLink(booking.userPhone, message);
        window.location.href = link;
      }
      onUpdate();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject booking");
      setProcessing(false);
    }
  };

  const handleMarkCollected = async () => {
    if (!user || !canMarkCollected || !resolvedTurfId) return;
    setProcessing(true);
    setError("");
    try {
      await updateBookingAction(resolvedTurfId, String(booking.id), {
        action: "MARK_REMAINING_PAID",
      });
      setLocalIsRemainingPaid(true);
      setProcessing(false);
      onUpdate();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to mark remaining payment as collected",
      );
      setProcessing(false);
    }
  };

  const contactLabel = isAdmin ? "Customer Contact" : "Turf Contact";
  const contactPhone = isAdmin ? booking.userPhone : adminPhone;

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-md z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-zinc-950 w-full max-w-sm rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto no-scrollbar border border-zinc-200 dark:border-zinc-800"
      >
        <div className="w-10 h-1 bg-zinc-200 dark:bg-zinc-800 rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex justify-between items-center mb-4 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {!isOtherUserBooking &&
              (() => {
                const resolvedUserPhoto =
                  booking.userPhotoUrl ||
                  (user?.uid && booking.userId === user.uid
                    ? userData?.photoURL || user.photoURL || undefined
                    : undefined);
                return resolvedUserPhoto ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={resolvedUserPhoto}
                    alt={booking.userName || "Player"}
                    className="w-10 h-10 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-sm font-black text-zinc-700 dark:text-zinc-200 shrink-0 uppercase">
                    {(booking.userName || booking.userPhone || "U").charAt(0)}
                  </div>
                );
              })()}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2
                  id="review-modal-title"
                  className="text-xl font-black text-zinc-900 dark:text-white leading-tight truncate"
                >
                  {isOtherUserBooking ? "Slot Reserved" : "Booking Details"}
                </h2>
                {!isOtherUserBooking &&
                  (Boolean(user?.uid && booking.userId === user.uid) ||
                    booking.isAdminBooking) && (
                    <Star
                      className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0"
                      aria-label="Self-marked / Your booking"
                    />
                  )}
              </div>
              <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider truncate mt-0.5">
                {isOtherUserBooking
                  ? resolvedTurfName
                  : booking.userName || resolvedTurfName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking details modal"
            className="min-h-[44px] min-w-[44px] bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            <X className="w-4 h-4 text-zinc-700 dark:text-zinc-200" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 rounded-xl flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            <p className="text-xs font-bold text-red-700 dark:text-red-300">
              {error}
            </p>
          </div>
        )}

        <div className="space-y-3.5">
          {isOtherUserBooking ? (
            <div
              role="alert"
              className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-2xl flex items-start gap-2.5"
            >
              <ShieldAlert
                className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="text-xs font-bold text-red-800 dark:text-red-200 leading-relaxed">
                You can only see your own bookings. You can&apos;t see other
                booking details.
              </p>
            </div>
          ) : (
            <>
          {isConfirmed && (
            !isAdmin && booking.turfSlug ? (
              <Link
                href={`/t/${booking.turfSlug}?sport=${encodeURIComponent(
                  String(booking.sport || "Football").charAt(0).toUpperCase() +
                    String(booking.sport || "Football").slice(1).toLowerCase(),
                )}&cal=1${booking.date ? `&date=${encodeURIComponent(booking.date)}` : ""}`}
                onClick={onClose}
                className="p-3 bg-lime-50 dark:bg-lime-900/20 border border-lime-200 dark:border-lime-900/40 rounded-xl flex items-center justify-between gap-2.5 hover:bg-lime-100 dark:hover:bg-lime-900/30 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Check className="w-4 h-4 text-lime-700 dark:text-lime-400 shrink-0" />
                  <p className="text-xs font-black uppercase text-lime-800 dark:text-lime-300 tracking-wider">
                    Booking Confirmed
                  </p>
                </div>
                <ChevronRight
                  className="w-4 h-4 text-lime-700 dark:text-lime-400 shrink-0"
                  aria-hidden="true"
                />
              </Link>
            ) : (
              <div className="p-3 bg-lime-50 dark:bg-lime-900/20 border border-lime-200 dark:border-lime-900/40 rounded-xl flex items-center gap-2.5">
                <Check className="w-4 h-4 text-lime-700 dark:text-lime-400 shrink-0" />
                <p className="text-xs font-black uppercase text-lime-800 dark:text-lime-300 tracking-wider">
                  Booking Confirmed
                </p>
              </div>
            )
          )}

          {isPending && !isAdmin && (
            booking.turfSlug ? (
              <Link
                href={`/t/${booking.turfSlug}?sport=${encodeURIComponent(
                  String(booking.sport || "Football").charAt(0).toUpperCase() +
                    String(booking.sport || "Football").slice(1).toLowerCase(),
                )}&cal=1${booking.date ? `&date=${encodeURIComponent(booking.date)}` : ""}`}
                onClick={onClose}
                className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 rounded-xl flex items-center justify-between gap-2.5 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Clock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                  <p className="text-xs font-black uppercase text-amber-800 dark:text-amber-300 tracking-wider">
                    Booking Pending
                  </p>
                </div>
                <ChevronRight
                  className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0"
                  aria-hidden="true"
                />
              </Link>
            ) : (
              <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 rounded-xl flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <p className="text-xs font-black uppercase text-amber-800 dark:text-amber-300 tracking-wider">
                  Booking Pending
                </p>
              </div>
            )
          )}

          {isCancelled && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 rounded-xl">
              <div className="flex items-center gap-2.5 mb-1">
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                <p className="text-xs font-black uppercase text-red-700 dark:text-red-300 tracking-wider">
                  Booking Cancelled / Rejected
                </p>
              </div>
              {displayedRejectionReason && (
                <p className="text-xs font-medium text-red-800 dark:text-red-200 ml-6 italic">
                  &quot;{displayedRejectionReason}&quot;
                </p>
              )}
            </div>
          )}

          <div className="bg-zinc-50 dark:bg-zinc-900/60 p-3.5 rounded-2xl space-y-2 border border-zinc-200 dark:border-zinc-800">
            {booking.turfName && (
              <div className="flex justify-between gap-2">
                <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                  Venue
                </span>
                <span className="text-xs font-black text-zinc-900 dark:text-white text-right">
                  {booking.turfName}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                Sport & Court
              </span>
              <span className="text-xs font-black text-zinc-900 dark:text-white text-right">
                {booking.sport} • {courtLabel}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                Date
              </span>
              <span className="text-xs font-black text-zinc-900 dark:text-white">
                {formattedDate}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                Time ({durationLabel})
              </span>
              <span className="text-xs font-black text-zinc-900 dark:text-white">
                {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
              </span>
            </div>
            {!isOtherUserBooking && (
              <>
                <div className="flex justify-between pt-1.5 border-t border-zinc-200 dark:border-zinc-800">
                  <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                    Total Amount
                  </span>
                  <span className="text-xs font-black text-zinc-900 dark:text-white">
                    ₹{totalAmount}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                    Advance
                  </span>
                  <span className="text-xs font-black text-lime-700 dark:text-lime-400">
                    ₹{advancePaid}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1.5 border-t border-zinc-200 dark:border-zinc-800">
                  <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                    Remaining
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                        booking.isRemainingPaid
                          ? "bg-lime-100 dark:bg-lime-900/30 text-lime-800 dark:text-lime-300"
                          : "bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {booking.isRemainingPaid ? "Collected" : "Pending"}
                    </span>
                    <span className="text-xs font-black text-zinc-900 dark:text-white">
                      ₹{remainingAmount}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          {!isOtherUserBooking && contactPhone && (
            <div className="bg-zinc-50 dark:bg-zinc-900/60 px-3.5 py-2.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-zinc-600 dark:text-zinc-300 uppercase block">
                  {contactLabel}
                </span>
                <span className="text-xs font-mono font-black text-zinc-900 dark:text-white truncate block">
                  {contactPhone}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={`tel:${contactPhone}`}
                  aria-label={`Call ${contactPhone}`}
                  className="min-h-[44px] min-w-[44px] bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 rounded-xl border border-blue-200 dark:border-blue-900/40 flex items-center justify-center active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <Phone className="w-4 h-4" />
                </a>
                <a
                  href={generateWhatsAppLink(contactPhone, "")}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Message ${contactPhone} on WhatsApp`}
                  className="min-h-[44px] min-w-[44px] bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 rounded-xl border border-emerald-200 dark:border-emerald-900/40 flex items-center justify-center active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  <MessageCircle className="w-4 h-4" />
                </a>
              </div>
            </div>
          )}

          {/* Payment Proof Section (gated by canViewPayments for admin/sub-admin) */}
          {isAdmin && !canViewPayments ? (
            <div
              role="note"
              className="p-4 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl flex items-center gap-3 text-zinc-700 dark:text-zinc-300"
            >
              <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <p className="text-xs font-bold">
                Payment proof requires &apos;View Payments&apos; permission.
              </p>
            </div>
          ) : loading ? (
            <div
              aria-busy="true"
              className="h-48 bg-zinc-100 dark:bg-zinc-800 rounded-2xl flex items-center justify-center"
            >
              <Loader2 className="w-7 h-7 text-lime-600 animate-spin" />
            </div>
          ) : screenshotUrl ? (
            <button
              type="button"
              onClick={() => setIsImagePreviewOpen(true)}
              aria-label="Open payment proof screenshot in full view"
              className="relative w-full h-52 bg-zinc-100 dark:bg-zinc-800 rounded-2xl overflow-hidden shadow-inner group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              <LazyImage
                src={screenshotUrl}
                alt="Payment proof screenshot"
                className="w-full h-full object-contain"
              />
              <span className="absolute bottom-2.5 right-2.5 px-3 py-1 rounded-full bg-black/80 text-white text-xs font-bold flex items-center gap-1.5">
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                View full image
              </span>
            </button>
          ) : (
            <div className="h-32 bg-zinc-100 dark:bg-zinc-900 rounded-2xl flex flex-col items-center justify-center text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800">
              <AlertCircle className="w-6 h-6 mb-1 opacity-60" aria-hidden="true" />
              <p className="text-xs font-bold uppercase tracking-wider">
                No payment proof uploaded
              </p>
            </div>
          )}

          {canReview ? (
            !showRejectionInput ? (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowRejectionInput(true)}
                  disabled={processing}
                  className="flex-1 min-h-[48px] py-3 bg-zinc-100 dark:bg-zinc-800 rounded-2xl text-xs font-black uppercase text-red-700 dark:text-red-300 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={processing || loading}
                  className="flex-[2] min-h-[48px] py-3 bg-[#d9f99d] hover:bg-lime-300 rounded-2xl text-xs font-black uppercase text-zinc-950 flex items-center justify-center gap-2 shadow-lg shadow-lime-400/20 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700 disabled:opacity-50"
                >
                  {processing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  Approve Booking
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="rejection-reason-input"
                    className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5"
                  >
                    Reason for rejection
                  </label>
                  <textarea
                    id="rejection-reason-input"
                    placeholder="Enter reason for rejection..."
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-2xl p-3.5 text-sm font-medium outline-none focus:ring-2 focus:ring-red-500 min-h-[88px] text-zinc-900 dark:text-white"
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowRejectionInput(false)}
                    className="flex-1 min-h-[44px] py-3 bg-zinc-100 dark:bg-zinc-800 rounded-2xl text-xs font-black uppercase text-zinc-700 dark:text-zinc-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleReject}
                    disabled={!rejectionReason.trim() || processing}
                    className="flex-[2] min-h-[44px] py-3 bg-red-600 hover:bg-red-700 rounded-2xl text-xs font-black uppercase text-white shadow-lg shadow-red-500/20 active:scale-95 transition-all disabled:opacity-50"
                  >
                    Confirm Reject
                  </button>
                </div>
              </div>
            )
          ) : canMarkCollected ? (
            <button
              type="button"
              onClick={handleMarkCollected}
              disabled={processing}
              className="w-full min-h-[48px] py-3.5 bg-[#d9f99d] hover:bg-lime-300 rounded-2xl text-xs font-black uppercase text-zinc-950 flex items-center justify-center gap-2 shadow-lg shadow-lime-400/20 active:scale-95 transition-all disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
            >
              {processing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              Mark Full Payment Received (₹{remainingAmount})
            </button>
          ) : null}
            </>
          )}
        </div>
      </div>

      {isImagePreviewOpen && screenshotUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full size payment proof image"
          onClick={() => setIsImagePreviewOpen(false)}
          className="fixed inset-0 z-[140] bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setIsImagePreviewOpen(false)}
            aria-label="Close image preview"
            className="fixed top-4 right-4 z-[150] min-h-[44px] min-w-[44px] rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center backdrop-blur-md border border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="w-6 h-6" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={screenshotUrl}
            alt="Payment Proof Full View"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
