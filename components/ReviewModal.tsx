"use client";

import { useState, useEffect } from "react";
import { X, Check, AlertCircle, Loader2 } from "lucide-react";
import { Booking } from "@/app/types";
import LazyImage from "./LazyImage";
import {
  getPaymentForBooking,
  approveBooking,
  rejectBooking,
} from "@/services/adminService";
import { useAuth } from "@/contexts/AuthContext";
import {
  generateWhatsAppLink,
  getUserNotificationMessage,
} from "@/lib/whatsappUtils";

type ReviewModalProps = {
  booking: Booking;
  onClose: () => void;
  onUpdate: () => void;
};

export default function ReviewModal({
  booking,
  onClose,
  onUpdate,
}: ReviewModalProps) {
  const { user, isAdmin } = useAuth();
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectionInput, setShowRejectionInput] = useState(false);
  const [error, setError] = useState("");

  const isPending = booking.status === "PAYMENT_SUBMITTED";
  const isConfirmed = booking.status === "CONFIRMED";
  const isCancelled = booking.status === "CANCELLED";
  const canReview = isAdmin && isPending;

  useEffect(() => {
    getPaymentForBooking(String(booking.id)).then((data) => {
      setPayment(data);
      setLoading(false);
    });
  }, [booking.id]);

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

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[120] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-zinc-950 w-full max-w-sm rounded-[40px] p-8 shadow-2xl relative animate-in zoom-in-95 duration-300">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="text-2xl font-black text-zinc-900 dark:text-white leading-tight">
              Booking Details
            </h3>
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
              {booking.userName}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 bg-zinc-100 dark:bg-zinc-800 rounded-full"
          >
            <X className="w-5 h-5 text-zinc-500" />
          </button>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20 rounded-2xl flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 shrink-0" />
            <p className="text-xs font-bold text-red-600 dark:text-red-400">
              {error}
            </p>
          </div>
        )}

        <div className="space-y-6">
          {/* Status Banner */}
          {isConfirmed && (
            <div className="p-4 bg-lime-50 dark:bg-lime-900/10 border border-lime-100 dark:border-lime-900/20 rounded-2xl flex items-center gap-3">
              <Check className="w-5 h-5 text-lime-500" />
              <p className="text-xs font-black uppercase text-lime-600 dark:text-lime-400 tracking-wider">
                Booking Confirmed
              </p>
            </div>
          )}
          {isCancelled && (
            <div className="p-4 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20 rounded-2xl">
              <div className="flex items-center gap-3 mb-2">
                <AlertCircle className="w-5 h-5 text-red-500" />
                <p className="text-xs font-black uppercase text-red-600 dark:text-red-400 tracking-wider">
                  Booking Rejected
                </p>
              </div>
              {payment?.rejectionReason && (
                <p className="text-xs font-medium text-red-700 dark:text-red-300 ml-8 italic">
                  "{payment.rejectionReason}"
                </p>
              )}
            </div>
          )}

          <div className="bg-zinc-50 dark:bg-zinc-900/50 p-4 rounded-3xl space-y-2">
            <div className="flex justify-between">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">
                Sport
              </span>
              <span className="text-xs font-black text-zinc-900 dark:text-white">
                {booking.sport}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[10px] font-bold text-zinc-400 uppercase">
                Amount
              </span>
              <span className="text-xs font-black text-zinc-900 dark:text-white">
                ₹{booking.totalAmount}
              </span>
            </div>
          </div>

          <div className="relative aspect-[4/5] bg-zinc-100 dark:bg-zinc-800 rounded-3xl overflow-hidden shadow-inner">
            {loading ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-lime-500 animate-spin" />
              </div>
            ) : payment?.screenshotUrl ? (
              <LazyImage
                src={payment.screenshotUrl}
                alt="Payment Proof"
                className="w-full h-full"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-zinc-400">
                <AlertCircle className="w-10 h-10 mb-2 opacity-20" />
                <p className="text-xs font-bold uppercase tracking-widest">
                  No proof uploaded
                </p>
              </div>
            )}
          </div>

          {canReview ? (
            !showRejectionInput ? (
              <div className="flex gap-4">
                <button
                  onClick={() => setShowRejectionInput(true)}
                  disabled={processing}
                  className="flex-1 py-4 bg-zinc-100 dark:bg-zinc-800 rounded-2xl text-xs font-black uppercase text-red-500 active:scale-95 transition-all"
                >
                  Reject
                </button>
                <button
                  onClick={handleApprove}
                  disabled={processing || loading}
                  className="flex-[2] py-4 bg-[#d9f99d] rounded-2xl text-xs font-black uppercase text-black flex items-center justify-center gap-2 shadow-lg shadow-lime-400/20 active:scale-95 transition-all"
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
              <div className="space-y-4 animate-in slide-in-from-bottom-2 duration-300">
                <textarea
                  placeholder="Reason for rejection..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 rounded-2xl p-4 text-sm font-medium outline-none focus:ring-2 focus:ring-red-400 transition-all min-h-[100px]"
                />
                <div className="flex gap-4">
                  <button
                    onClick={() => setShowRejectionInput(false)}
                    className="flex-1 py-4 bg-zinc-100 dark:bg-zinc-800 rounded-2xl text-xs font-black uppercase text-zinc-500"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleReject}
                    disabled={!rejectionReason || processing}
                    className="flex-[2] py-4 bg-red-500 rounded-2xl text-xs font-black uppercase text-white shadow-lg shadow-red-500/20 active:scale-95 transition-all disabled:opacity-50"
                  >
                    Confirm Reject
                  </button>
                </div>
              </div>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
