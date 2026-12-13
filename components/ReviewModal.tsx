"use client";

import { useState, useEffect } from "react";
import { X, Check, AlertCircle, Loader2, Phone, MessageCircle, Maximize2 } from "lucide-react";
import { Booking } from "@/app/types";
import LazyImage from "./LazyImage";
import {
  getPaymentForBooking,
  approveBooking,
  rejectBooking,
  markRemainingPaymentCollected,
} from "@/services/adminService";
import { useAuth } from "@/contexts/AuthContext";
import {
  formatTime,
  generateWhatsAppLink,
  getUserNotificationMessage,
} from "@/lib/whatsappUtils";
import { getGlobalSettings } from "@/services/settingsService";
import { useCourts } from "@/hooks/useCourts";
import { getCourtsForSport } from "@/services/courtService";

type ReviewModalProps = {
  booking: Booking;
  adminPhone?: string;
  onClose: () => void;
  onUpdate: () => void;
};

export default function ReviewModal({
  booking,
  adminPhone: adminPhoneProp,
  onClose,
  onUpdate,
}: ReviewModalProps) {
  const { user, isAdmin } = useAuth();
  const { courts } = useCourts();
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectionInput, setShowRejectionInput] = useState(false);
  const [error, setError] = useState("");
  const [adminPhone, setAdminPhone] = useState(adminPhoneProp || "");
  const [isImagePreviewOpen, setIsImagePreviewOpen] = useState(false);

  const isPending = booking.status === "PAYMENT_SUBMITTED";
  const isConfirmed = booking.status === "CONFIRMED";
  const isCancelled = booking.status === "CANCELLED";
  const canReview = isAdmin && isPending;

  const totalAmount = Number(booking.totalAmount || booking.amount || 0);
  const advancePaid = Number(booking.reservationFee || 0);
  const remainingAmount =
    booking.remainingAmount !== undefined
      ? Number(booking.remainingAmount)
      : Math.max(0, totalAmount - advancePaid);
  const canMarkCollected = isAdmin && isConfirmed && !booking.isRemainingPaid;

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

  const sportCourts = getCourtsForSport(courts, booking.sport || "");
  const courtIdx = sportCourts.findIndex((c) => c.id === booking.courtId);
  const matchedCourt =
    courtIdx >= 0
      ? sportCourts[courtIdx]
      : courts.find((c) => c.id === booking.courtId);
  const courtLabel =
    courtIdx >= 0
      ? `Court ${courtIdx + 1}`
      : booking.court
        ? `Court ${booking.court}`
        : matchedCourt?.name || "Court 1";

  useEffect(() => {
    getPaymentForBooking(String(booking.id)).then((data) => {
      setPayment(data);
      setLoading(false);
    });
    if (!isAdmin && !adminPhoneProp) {
      getGlobalSettings().then((s) => {
        if (s.adminPhone) setAdminPhone(s.adminPhone);
      });
    }
  }, [booking.id, isAdmin, adminPhoneProp]);

  const handleApprove = async () => {
    if (!user || !isAdmin) return;
    setProcessing(true);
    const { success, error } = await approveBooking(
      String(booking.id),
      user.uid,
    );
    if (success) {
      if (booking.userPhone) {
        const message = getUserNotificationMessage(booking, true);
        const link = generateWhatsAppLink(booking.userPhone, message);
        window.location.href = link;
      }
      onUpdate();
      onClose();
    } else {
      setError(error || "Failed to approve booking");
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!user || !isAdmin || !rejectionReason) return;
    setProcessing(true);
    const { success, error } = await rejectBooking(
      String(booking.id),
      user.uid,
      rejectionReason,
    );
    if (success) {
      if (booking.userPhone) {
        const message = getUserNotificationMessage(booking, false);
        const link = generateWhatsAppLink(booking.userPhone, message);
        window.location.href = link;
      }
      onUpdate();
      onClose();
    } else {
      setError(error || "Failed to reject booking");
      setProcessing(false);
    }
  };

  const handleMarkCollected = async () => {
    if (!user || !isAdmin) return;
    setProcessing(true);
    setError("");
    const { success, error } = await markRemainingPaymentCollected(
      String(booking.id),
      user.uid,
    );
    if (success) {
      onUpdate();
      onClose();
    } else {
      setError(error || "Failed to mark payment as collected");
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-zinc-950 w-full max-w-sm rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl relative animate-in slide-in-from-bottom duration-300 max-h-[90vh] overflow-y-auto no-scrollbar">
        <div className="w-10 h-1 bg-zinc-200 dark:bg-zinc-800 rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-xl font-black text-zinc-900 dark:text-white leading-tight">
              Booking Details
            </h3>
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
              {booking.userName}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 bg-zinc-100 dark:bg-zinc-800 rounded-full hover:rotate-90 transition-transform"
          >
            <X className="w-4 h-4 text-zinc-500" />
          </button>
        </div>

        {error && (
          <div className="mb-3 p-3 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20 rounded-xl flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <p className="text-xs font-bold text-red-600 dark:text-red-400">
              {error}
            </p>
          </div>
        )}

        <div className="space-y-3.5">
          {/* Status Banner */}
          {isConfirmed && (
            <div className="p-3 bg-lime-50 dark:bg-lime-900/10 border border-lime-100 dark:border-lime-900/20 rounded-xl flex items-center gap-2.5">
              <Check className="w-4 h-4 text-lime-500" />
              <p className="text-xs font-black uppercase text-lime-600 dark:text-lime-400 tracking-wider">
                Booking Confirmed
              </p>
            </div>
          )}
          {isCancelled && (
            <div className="p-3 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20 rounded-xl">
              <div className="flex items-center gap-2.5 mb-1">
                <AlertCircle className="w-4 h-4 text-red-500" />
                <p className="text-xs font-black uppercase text-red-600 dark:text-red-400 tracking-wider">
                  Booking Rejected
                </p>
              </div>
              {payment?.rejectionReason && (
                <p className="text-xs font-medium text-red-700 dark:text-red-300 ml-6 italic">
                  &quot;{payment.rejectionReason}&quot;
                </p>
              )}
            </div>
          )}

          <div className="bg-zinc-50 dark:bg-zinc-900/50 p-3.5 rounded-2xl space-y-2 border border-zinc-100 dark:border-zinc-800">
            <div className="flex justify-between">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">
                Sport & Court
              </span>
              <span className="text-xs font-black text-zinc-900 dark:text-white">
                {booking.sport} • {courtLabel}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">
                Date
              </span>
              <span className="text-xs font-black text-zinc-900 dark:text-white">
                {formattedDate}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">
                Time ({durationLabel})
              </span>
              <span className="text-xs font-black text-zinc-900 dark:text-white">
                {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-zinc-200/60 dark:border-zinc-800">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">
                Total Amount
              </span>
              <span className="text-xs font-black text-zinc-900 dark:text-white">
                ₹{totalAmount}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">
                Advance Paid
              </span>
              <span className="text-xs font-black text-lime-600 dark:text-lime-400">
                ₹{advancePaid}
              </span>
            </div>
            <div className="flex justify-between items-center pt-1.5 border-t border-zinc-200/60 dark:border-zinc-800">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">
                Remaining
              </span>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                    booking.isRemainingPaid
                      ? "bg-lime-100 dark:bg-lime-900/30 text-lime-700 dark:text-lime-400"
                      : "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
                  }`}
                >
                  {booking.isRemainingPaid ? "Collected" : "Pending"}
                </span>
                <span className="text-xs font-black text-zinc-900 dark:text-white">
                  ₹{remainingAmount}
                </span>
              </div>
            </div>
          </div>

          {/* Contact Details (User phone for Admin, Admin phone for User) */}
          {(() => {
            const contactLabel = isAdmin ? "User Contact" : "Admin Contact";
            const contactPhone = isAdmin ? booking.userPhone : adminPhone;
            if (!contactPhone) return null;
            return (
              <div className="bg-zinc-50 dark:bg-zinc-900/50 px-3.5 py-2.5 rounded-2xl border border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[9px] font-bold text-zinc-400 uppercase block">
                    {contactLabel}
                  </span>
                  <span className="text-xs font-mono font-black text-zinc-900 dark:text-white truncate block">
                    {contactPhone}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={`tel:${contactPhone}`}
                    title="Call"
                    className="p-2 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-xl border border-blue-100 dark:border-blue-900/30 active:scale-95 transition-all"
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                  <a
                    href={generateWhatsAppLink(contactPhone, "")}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="WhatsApp"
                    className="p-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-xl border border-emerald-100 dark:border-emerald-900/30 active:scale-95 transition-all"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                </div>
              </div>
            );
          })()}

          <div
            onClick={() => payment?.screenshotUrl && setIsImagePreviewOpen(true)}
            className={`relative h-56 bg-zinc-100 dark:bg-zinc-800 rounded-2xl overflow-hidden shadow-inner ${
              payment?.screenshotUrl ? "cursor-pointer group" : ""
            }`}
          >
            {loading ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="w-7 h-7 text-lime-500 animate-spin" />
              </div>
            ) : payment?.screenshotUrl ? (
              <>
                <LazyImage
                  src={payment.screenshotUrl}
                  alt="Payment Proof"
                  className="w-full h-full object-contain"
                />
                <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-bold flex items-center gap-1 opacity-90 group-hover:opacity-100 transition-opacity">
                  <Maximize2 className="w-3 h-3" />
                  Tap to view
                </span>
              </>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-400">
                <AlertCircle className="w-8 h-8 mb-1.5 opacity-20" />
                <p className="text-[11px] font-bold uppercase tracking-widest">
                  No proof uploaded
                </p>
              </div>
            )}
          </div>

          {canReview ? (
            !showRejectionInput ? (
              <div className="flex gap-3">
                <button
                  onClick={() => setShowRejectionInput(true)}
                  disabled={processing}
                  className="flex-1 py-3.5 bg-zinc-100 dark:bg-zinc-800 rounded-2xl text-xs font-black uppercase text-red-500 active:scale-95 transition-all"
                >
                  Reject
                </button>
                <button
                  onClick={handleApprove}
                  disabled={processing || loading}
                  className="flex-[2] py-3.5 bg-[#d9f99d] rounded-2xl text-xs font-black uppercase text-black flex items-center justify-center gap-2 shadow-lg shadow-lime-400/20 active:scale-95 transition-all"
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
              <div className="space-y-3 animate-in slide-in-from-bottom-2 duration-300">
                <textarea
                  placeholder="Reason for rejection..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 rounded-2xl p-3.5 text-sm font-medium outline-none focus:ring-2 focus:ring-red-400 transition-all min-h-[88px]"
                />
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowRejectionInput(false)}
                    className="flex-1 py-3.5 bg-zinc-100 dark:bg-zinc-800 rounded-2xl text-xs font-black uppercase text-zinc-500"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleReject}
                    disabled={!rejectionReason || processing}
                    className="flex-[2] py-3.5 bg-red-500 rounded-2xl text-xs font-black uppercase text-white shadow-lg shadow-red-500/20 active:scale-95 transition-all disabled:opacity-50"
                  >
                    Confirm Reject
                  </button>
                </div>
              </div>
            )
          ) : canMarkCollected ? (
            <button
              onClick={handleMarkCollected}
              disabled={processing}
              className="w-full py-3.5 bg-[#d9f99d] hover:bg-lime-300 rounded-2xl text-xs font-black uppercase text-black flex items-center justify-center gap-2 shadow-lg shadow-lime-400/20 active:scale-95 transition-all disabled:opacity-50"
            >
              {processing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              Mark Full Payment Received (₹{remainingAmount})
            </button>
          ) : null}
        </div>
      </div>

      {isImagePreviewOpen && payment?.screenshotUrl && (
        <div
          onClick={() => setIsImagePreviewOpen(false)}
          className="fixed inset-0 z-[140] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <button
            type="button"
            onClick={() => setIsImagePreviewOpen(false)}
            aria-label="Close image preview"
            className="fixed top-4 right-4 z-[150] w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-md border border-white/20 active:scale-95 transition-all"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={payment.screenshotUrl}
            alt="Payment Proof Full View"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
