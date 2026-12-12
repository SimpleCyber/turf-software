"use client";

import { useState, useRef } from "react";
import { X, Upload, Check, Loader2, QrCode, ChevronRight, Copy } from "lucide-react";
import { processImageForUpload } from "@/lib/imageUtils";

type PaymentModalProps = {
  amount: number;
  sport: string;
  userPhone: string;
  upiId: string;
  onClose: () => void;
  onConfirm: (screenshotBase64: string) => Promise<void>;
};

export default function PaymentModal({
  amount,
  sport,
  userPhone,
  upiId,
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
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[110] flex items-end sm:items-center justify-center p-4">
      <div className="bg-white dark:bg-zinc-950 w-full max-w-sm rounded-[40px] p-8 shadow-2xl animate-in slide-in-from-bottom duration-500 relative overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="text-2xl font-black text-zinc-900 dark:text-white">
              Advance Payment
            </h3>
            <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
              Secure your slot
            </p>
          </div>
          <button
            onClick={onClose}
            className="bg-zinc-100 dark:bg-zinc-800 p-3 rounded-full hover:rotate-90 transition-transform"
          >
            <X className="w-5 h-5 text-zinc-400" />
          </button>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 rounded-2xl text-red-600 text-xs font-bold border border-red-100 dark:border-red-900/30">
            {error}
          </div>
        )}

        <div className="space-y-6">
          {/* Amount Display */}
          <div className="bg-lime-50 dark:bg-lime-900/10 p-4 rounded-[24px] text-center border border-lime-100 dark:border-lime-900/30">
            <p className="text-[10px] font-bold text-lime-600 dark:text-lime-400 uppercase tracking-widest mb-1">
              Amount to Pay
            </p>
            <p className="text-3xl font-black text-zinc-900 dark:text-white">
              ₹ {amount}
            </p>
          </div>

          {/* QR Code Section */}
          <div className="flex flex-col items-center">
            <div className="bg-white p-2 rounded-2xl shadow-sm border border-zinc-100 mb-3">
              {/* Using a reliable public QR API */}
              <img
                src={qrCodeUrl}
                alt="Payment QR Code"
                className="w-40 h-40 rounded-xl"
              />
            </div>
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-1">
              UPI Details
            </p>
            <div className="w-full mt-3">
              <div className="flex items-center justify-between gap-2 bg-zinc-50 dark:bg-zinc-900/50 px-4 py-3.5 rounded-2xl border border-zinc-100 dark:border-zinc-800">
                <div className="flex flex-col min-w-0">
                  <span className="text-[8px] font-black text-zinc-400 uppercase tracking-tighter mb-0.5">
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
                    className="p-2 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 rounded-xl border border-zinc-200 dark:border-zinc-700 active:scale-95 transition-all"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-lime-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                  <a
                    href={upiLink}
                    className="flex items-center gap-1.5 px-3 py-2 bg-lime-50 dark:bg-lime-900/20 text-lime-600 dark:text-lime-400 rounded-xl text-[9px] font-black uppercase tracking-widest active:scale-95 transition-all border border-lime-100 dark:border-lime-900/30"
                  >
                    Pay via App
                    <ChevronRight className="w-4 h-4" />
                  </a>
                </div>
              </div>
            </div>
            <p className="text-[10px] text-zinc-400 mt-3 text-center max-w-[220px]">
              Scan QR or tap above, then enter ₹{amount} in your UPI app
            </p>
          </div>

          {/* Screenshot Upload */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-[24px] p-6 flex flex-col items-center justify-center transition-all ${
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
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 bg-lime-100 rounded-full flex items-center justify-center mb-2">
                  <Check className="w-6 h-6 text-lime-600" />
                </div>
                <p className="text-xs font-black text-lime-700 dark:text-lime-400">
                  Screenshot Attached
                </p>
                <p className="text-[10px] font-bold text-zinc-400 mt-1">
                  Click to change
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center text-center">
                <Upload className="w-8 h-8 text-zinc-300 mb-2" />
                <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
                  Upload Payment Screenshot
                </p>
                <p className="text-[9px] font-bold text-zinc-300 mt-1 uppercase tracking-wider">
                  Required for Confirmation
                </p>
              </div>
            )}
          </div>

          {/* Action Button */}
          <button
            onClick={handleConfirm}
            disabled={loading || !screenshot}
            className="w-full bg-[#d9f99d] hover:bg-lime-300 disabled:opacity-50 disabled:cursor-not-allowed text-black font-black py-5 rounded-[24px] shadow-xl shadow-lime-400/20 active:scale-95 transition-all text-lg flex items-center justify-center gap-3"
          >
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              "Confirm Booking"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
