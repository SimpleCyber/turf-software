"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ChevronRight,
  Copy,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";

interface UpiConfirmModalProps {
  upiId: string;
  saving?: boolean;
  onConfirmSave: () => Promise<void>;
  onCancel: () => void;
}

/**
 * Accessible confirmation dialog before persisting a changed UPI ID.
 * Implements `role="dialog"`, `aria-modal="true"`, Escape-key dismissal,
 * and `>= 44px` interactive controls.
 */
export default function UpiConfirmModal({
  upiId,
  saving = false,
  onConfirmSave,
  onCancel,
}: UpiConfirmModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel, saving]);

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
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-md z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="presentation"
      onClick={() => !saving && onCancel()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upi-confirm-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-zinc-950 w-full max-w-sm rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto no-scrollbar border border-zinc-200 dark:border-zinc-800"
      >
        <div className="w-10 h-1 bg-zinc-200 dark:bg-zinc-800 rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
              <ShieldCheck
                className="w-5 h-5 text-amber-700 dark:text-amber-400"
                aria-hidden="true"
              />
            </div>
            <div>
              <h3
                id="upi-confirm-title"
                className="text-lg font-black text-zinc-900 dark:text-white leading-tight"
              >
                Confirm UPI ID
              </h3>
              <p className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                Verify before saving
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            aria-label="Cancel UPI confirmation"
            className="min-h-[44px] min-w-[44px] bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            <X className="w-4 h-4 text-zinc-700 dark:text-zinc-200" />
          </button>
        </div>

        <div className="space-y-3.5">
          <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 rounded-2xl">
            <p className="text-xs font-bold text-amber-900 dark:text-amber-200 leading-relaxed">
              Try a ₹1 test payment to make sure this UPI ID receives customer
              advance payments cleanly.
            </p>
          </div>

          <div className="flex flex-col items-center bg-zinc-50 dark:bg-zinc-900/60 p-3.5 rounded-2xl border border-zinc-200 dark:border-zinc-800">
            <div className="bg-white p-1.5 rounded-xl shadow-sm border border-zinc-200 mb-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrCodeUrl}
                alt={`UPI test QR code for ${cleanUpiId}`}
                className="w-28 h-28 rounded-lg"
              />
            </div>

            <div className="w-full flex items-center justify-between gap-2 bg-white dark:bg-zinc-900 px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-black text-zinc-600 dark:text-zinc-300 uppercase">
                  UPI ID
                </span>
                <span className="text-xs font-mono font-bold text-zinc-900 dark:text-zinc-100 select-all truncate">
                  {cleanUpiId}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  aria-label="Copy UPI ID"
                  className="min-h-[44px] min-w-[44px] bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center justify-center active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-lime-700" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <a
                  href={upiLink}
                  className="min-h-[44px] flex items-center gap-1 px-3 py-2 bg-lime-100 dark:bg-lime-900/30 text-lime-900 dark:text-lime-300 rounded-lg text-xs font-black uppercase tracking-wider active:scale-95 transition-all border border-lime-300 dark:border-lime-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                >
                  Test ₹1
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => void onConfirmSave()}
              className="flex-1 min-h-[48px] py-3 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-2xl text-xs font-black uppercase text-zinc-800 dark:text-zinc-200 active:scale-95 transition-all disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              Skip & Save
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void onConfirmSave()}
              className="flex-[1.5] min-h-[48px] py-3 bg-[#d9f99d] hover:bg-lime-300 rounded-2xl text-xs font-black uppercase text-zinc-950 flex items-center justify-center gap-1.5 shadow-lg shadow-lime-400/20 active:scale-95 transition-all disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Yes, Save UPI</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
