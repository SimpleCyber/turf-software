"use client";

import { useState, useRef } from "react";
import { X, Upload, Check, Loader2, QrCode, ChevronRight, Copy } from "lucide-react";
import { processImageForUpload } from "@/lib/imageUtils";

type PaymentModalProps = {
  amount: number;
  sport: string;
  userPhone: string;
  upiId: string;
  qrImageUrl?: string;
  onClose: () => void;
  onConfirm: (screenshotBase64: string) => Promise<void>;
};

export default function PaymentModal({
  amount,
  sport,
  userPhone,
  upiId,
  qrImageUrl,
  onClose,
  onConfirm,
}: PaymentModalProps) {
  const [loading, setLoading] = useState(false);
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cleanUpiId = upiId.trim();
  const transactionNote = `Turf ${amount}rs advance ${sport} ${userPhone}`;
  // Omit `am` so personal UPI IDs aren't blocked by Google Pay / bank P2P intent limits
  const upiLink = `upi://pay?pa=${encodeURIComponent(cleanUpiId)}&pn=${encodeURIComponent("Turf Booking")}&tn=${encodeURIComponent(transactionNote)}&cu=INR`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiLink)}`;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(cleanUpiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy UPI ID:", err);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const base64 = await processImageForUpload(file);
      setScreenshot(base64);
      setError("");
    } catch (err) {
      console.error("Error processing image:", err);
      setError("Failed to process image. Please try another file.");
    }
  };

  const handleConfirm = async () => {
    if (!screenshot) {
      setError("Please upload the payment screenshot to continue.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      await onConfirm(screenshot);
    } catch (err: any) {
      setError(err.message || "Failed to process payment.");
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-zinc-950 w-full max-w-md rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl animate-in slide-in-from-bottom duration-300 relative max-h-[92vh] overflow-y-auto no-scrollbar">
        <div className="w-10 h-1 bg-zinc-200 dark:bg-zinc-800 rounded-full mx-auto mb-3 sm:hidden" />

        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-xl font-black text-zinc-900 dark:text-white leading-tight">
              Advance Payment
            </h3>
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
              Secure your slot
            </p>
          </div>
          <button
            onClick={onClose}
            className="bg-zinc-100 dark:bg-zinc-800 p-2 rounded-full hover:rotate-90 transition-transform"
          >
            <X className="w-4 h-4 text-zinc-400" />
          </button>
        </div>

        {error && (
          <div className="mb-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-600 text-[11px] font-bold border border-red-100 dark:border-red-900/30">
            {error}
          </div>
        )}

        <div className="space-y-3.5">
          {/* Amount Display */}
          <div className="bg-lime-50 dark:bg-lime-900/10 px-4 py-2.5 rounded-2xl flex items-center justify-between border border-lime-100 dark:border-lime-900/30">
            <p className="text-[10px] font-bold text-lime-600 dark:text-lime-400 uppercase tracking-widest">
              Amount to Pay
            </p>
            <p className="text-2xl font-black text-zinc-900 dark:text-white">
              ₹ {amount}
            </p>
          </div>

          {/* QR Code & UPI Section */}
          <div className="flex flex-col items-center bg-zinc-50 dark:bg-zinc-900/40 p-4 rounded-2xl border border-zinc-100 dark:border-zinc-800">
            <div className="bg-white p-2.5 rounded-2xl shadow-sm border border-zinc-100 mb-3">
              <img
                src={qrImageUrl || qrCodeUrl}
                alt="Payment QR Code"
                className="w-52 h-52 sm:w-56 sm:h-56 rounded-xl object-contain"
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
                  onClick={handleCopyUpi}
                  title="Copy UPI ID"
                  className="p-2 bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 rounded-lg border border-zinc-200 dark:border-zinc-700 active:scale-95 transition-all"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-lime-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                {/* Disabled for now: raw upi://pay web intents are blocked by GPay/PhonePe without a signed merchant gateway
                <a
                  href={upiLink}
                  className="flex items-center gap-1 px-2.5 py-2 bg-lime-50 dark:bg-lime-900/20 text-lime-600 dark:text-lime-400 rounded-lg text-[9px] font-black uppercase tracking-wider active:scale-95 transition-all border border-lime-100 dark:border-lime-900/30"
                >
                  Pay App
                  <ChevronRight className="w-3.5 h-3.5" />
                </a>
                */}
              </div>
            </div>
            <p className="text-[10px] text-zinc-400 mt-2 text-center">
              Scan QR or copy UPI ID, then pay ₹{amount} in your UPI app
            </p>
          </div>

          {/* Screenshot Upload */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-2xl px-4 py-3.5 flex items-center justify-center gap-3 transition-all ${
              screenshot
                ? "border-lime-400 bg-lime-50 dark:bg-lime-900/10"
                : "border-zinc-200 dark:border-zinc-800 hover:border-lime-400 hover:bg-zinc-50 dark:hover:bg-zinc-900"
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
            {screenshot ? (
              <>
                <div className="w-8 h-8 bg-lime-100 rounded-full flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 text-lime-600" />
                </div>
                <div className="text-left">
                  <p className="text-xs font-black text-lime-700 dark:text-lime-400">
                    Screenshot Attached
                  </p>
                  <p className="text-[10px] font-bold text-zinc-400">
                    Tap to change
                  </p>
                </div>
              </>
            ) : (
              <>
                <Upload className="w-5 h-5 text-zinc-400 shrink-0" />
                <div className="text-left">
                  <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                    Upload Payment Screenshot
                  </p>
                  <p className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider">
                    Required for confirmation
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Action Button */}
          <button
            onClick={handleConfirm}
            disabled={loading || !screenshot}
            className="w-full bg-[#d9f99d] hover:bg-lime-300 disabled:opacity-50 disabled:cursor-not-allowed text-black font-black py-3.5 rounded-2xl shadow-lg shadow-lime-400/20 active:scale-95 transition-all text-base flex items-center justify-center gap-2"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              "Confirm Booking"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
