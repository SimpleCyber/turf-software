"use client";

import { useState } from "react";
import { X, Check, Copy, ChevronRight, ShieldCheck, Loader2 } from "lucide-react";

interface UpiConfirmModalProps {
  upiId: string;
  saving?: boolean;
  onConfirmSave: () => Promise<void>;
  onCancel: () => void;
}

export default function UpiConfirmModal({
  upiId,
  saving = false,
  onConfirmSave,
  onCancel,
}: UpiConfirmModalProps) {
  const [copied, setCopied] = useState(false);

  const cleanUpiId = upiId.trim();
  const upiLink = `upi://pay?pa=${encodeURIComponent(cleanUpiId)}&pn=${encodeURIComponent("Turf Booking Test")}&tn=${encodeURIComponent("1 Rs Safety Test")}&cu=INR`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiLink)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cleanUpiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-zinc-950 w-full max-w-sm rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl animate-in slide-in-from-bottom duration-300 relative max-h-[90vh] overflow-y-auto no-scrollbar">
        <div className="w-10 h-1 bg-zinc-200 dark:bg-zinc-800 rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <h3 className="text-lg font-black text-zinc-900 dark:text-white leading-tight">
                Confirm UPI ID
              </h3>
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                Verify before saving
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="bg-zinc-100 dark:bg-zinc-800 p-2 rounded-full hover:rotate-90 transition-transform"
          >
            <X className="w-4 h-4 text-zinc-400" />
          </button>
        </div>

        <div className="space-y-3.5">
          <div className="p-3 bg-amber-50 dark:bg-amber-900/15 border border-amber-200 dark:border-amber-900/30 rounded-2xl">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-300 leading-relaxed">
              Try a ₹1 payment for safety to make sure this UPI ID is right and
              receives payments. You can also skip this step if you&apos;re
              sure.
            </p>
          </div>

          {/* QR Code & UPI Card */}
          <div className="flex flex-col items-center bg-zinc-50 dark:bg-zinc-900/40 p-3.5 rounded-2xl border border-zinc-100 dark:border-zinc-800">
            <div className="bg-white p-1.5 rounded-xl shadow-sm border border-zinc-100 mb-2.5">
              <img
                src={qrCodeUrl}
                alt="UPI Test QR Code"
                className="w-28 h-28 rounded-lg"
              />
            </div>

            <div className="w-full flex items-center justify-between gap-2 bg-white dark:bg-zinc-900 px-3 py-2.5 rounded-xl border border-zinc-100 dark:border-zinc-800">
              <div className="flex flex-col min-w-0">
                <span className="text-[8px] font-black text-zinc-400 uppercase tracking-tighter">
                  UPI ID
                </span>
                <span className="text-xs font-mono font-bold text-zinc-700 dark:text-zinc-300 select-all truncate">
                  {cleanUpiId}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  title="Copy UPI ID"
                  className="p-2 bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 rounded-lg border border-zinc-200 dark:border-zinc-700 active:scale-95 transition-all"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-lime-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <a
                  href={upiLink}
                  className="flex items-center gap-1 px-2.5 py-2 bg-lime-50 dark:bg-lime-900/20 text-lime-600 dark:text-lime-400 rounded-lg text-[9px] font-black uppercase tracking-wider active:scale-95 transition-all border border-lime-100 dark:border-lime-900/30"
                >
                  Test ₹1
                  <ChevronRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={onConfirmSave}
              className="flex-1 py-3.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-2xl text-xs font-black uppercase text-zinc-600 dark:text-zinc-300 active:scale-95 transition-all disabled:opacity-50"
            >
              Skip & Save
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={onConfirmSave}
              className="flex-[1.5] py-3.5 bg-[#d9f99d] hover:bg-lime-300 rounded-2xl text-xs font-black uppercase text-black flex items-center justify-center gap-1.5 shadow-lg shadow-lime-400/20 active:scale-95 transition-all disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Yes, Save UPI
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
