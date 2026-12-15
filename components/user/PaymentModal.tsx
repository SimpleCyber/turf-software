"use client";

import { useEffect, useState, useRef } from "react";
import { X, Upload, Check, Loader2, Copy } from "lucide-react";
import { uploadPaymentScreenshot } from "@/services/paymentService";

type PaymentModalProps = {
  amount: number;
  turfName: string;
  sport: string;
  userPhone: string;
  upiId: string;
  qrImageUrl?: string;
  onClose: () => void;
  onConfirm: (screenshotHttpsUrl: string) => Promise<void>;
};

/**
 * Customer UPI payment modal.
 * Uploads payment proof screenshots strictly via authenticated `POST /api/upload`
 * (`uploadPaymentScreenshot`) and passes only the returned HTTPS Cloudinary URL
 * to booking creation (zero base64 fallback).
 */
export default function PaymentModal({
  amount,
  turfName,
  sport,
  userPhone,
  upiId,
  qrImageUrl,
  onClose,
  onConfirm,
}: PaymentModalProps) {
  const [loading, setLoading] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const cleanUpiId = upiId.trim();
  const transactionNote = `${turfName} ₹${amount} advance ${sport} ${userPhone}`.trim();
  const upiLink = `upi://pay?pa=${encodeURIComponent(cleanUpiId)}&pn=${encodeURIComponent(turfName || "Turf Booking")}&tn=${encodeURIComponent(transactionNote)}&cu=INR`;
  const generatedQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiLink)}`;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(cleanUpiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy UPI ID. Please copy it manually.");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingProof(true);
    setError("");
    try {
      const uploadedUrl = await uploadPaymentScreenshot(file);
      setScreenshotUrl(uploadedUrl);
    } catch (err: unknown) {
      setScreenshotUrl(null);
      setError(
        err instanceof Error
          ? err.message
          : "Failed to upload payment screenshot. Please try again.",
      );
    } finally {
      setUploadingProof(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const requiresAdvance = amount > 0;

  const handleConfirm = async () => {
    if (requiresAdvance && !screenshotUrl) {
      setError("Please upload your payment screenshot to continue.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      await onConfirm(screenshotUrl ?? "");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to complete booking.",
      );
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 backdrop-blur-md z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-zinc-950 w-full max-w-md rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl relative max-h-[92vh] overflow-y-auto no-scrollbar border border-zinc-200 dark:border-zinc-800"
      >
        <div className="w-10 h-1 bg-zinc-200 dark:bg-zinc-800 rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex justify-between items-center mb-4">
          <div>
            <h2
              id="payment-modal-title"
              className="text-xl font-black text-zinc-900 dark:text-white leading-tight"
            >
              Advance Payment
            </h2>
            <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mt-0.5">
              {turfName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="min-h-[44px] min-w-[44px] bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            <X className="w-4 h-4 text-zinc-700 dark:text-zinc-200" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-700 dark:text-red-300 text-xs font-bold border border-red-200 dark:border-red-900/40"
          >
            {error}
          </div>
        )}

        <div className="space-y-3.5">
          <div className="bg-lime-50 dark:bg-lime-900/20 px-4 py-3 rounded-2xl flex items-center justify-between border border-lime-200 dark:border-lime-900/40">
            <p className="text-xs font-bold text-lime-800 dark:text-lime-300 uppercase tracking-wider">
              Advance Amount
            </p>
            <p className="text-2xl font-black text-zinc-900 dark:text-white">
              ₹{amount}
            </p>
          </div>

          {requiresAdvance ? (
            <>
              {/* QR Code & UPI Section */}
              <div className="flex flex-col items-center bg-zinc-50 dark:bg-zinc-900/50 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800">
                <div className="bg-white p-2.5 rounded-2xl shadow-sm border border-zinc-200 mb-3 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrImageUrl || generatedQrUrl}
                    alt={`${turfName} UPI Payment QR Code`}
                    className="w-48 h-48 sm:w-52 sm:h-52 rounded-xl object-contain"
                  />
                </div>

                <div className="w-full flex items-center justify-between gap-2 bg-white dark:bg-zinc-900 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700">
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10px] font-black text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                      UPI ID
                    </span>
                    <span className="text-xs font-mono font-bold text-zinc-900 dark:text-zinc-100 select-all truncate">
                      {cleanUpiId || "Not configured"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    aria-label={copied ? "UPI ID copied" : "Copy UPI ID"}
                    className="min-h-[44px] min-w-[44px] bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 rounded-xl border border-zinc-200 dark:border-zinc-700 flex items-center justify-center active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-lime-700 dark:text-lime-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-2 text-center font-medium">
                  Scan the QR or copy the UPI ID to pay ₹{amount} in your UPI app.
                </p>
              </div>

              {/* Native button trigger for payment proof upload (no clickable div) */}
              <input
                id="payment-proof-upload"
                type="file"
                ref={fileInputRef}
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                disabled={uploadingProof || loading}
                onClick={() => fileInputRef.current?.click()}
                className={`w-full min-h-[56px] border-2 border-dashed rounded-2xl px-4 py-3.5 flex items-center justify-center gap-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                  screenshotUrl
                    ? "border-lime-500 bg-lime-50 dark:bg-lime-900/20"
                    : "border-zinc-300 dark:border-zinc-700 hover:border-lime-500 hover:bg-zinc-50 dark:hover:bg-zinc-900"
                }`}
              >
                {uploadingProof ? (
                  <>
                    <Loader2 className="w-5 h-5 text-lime-600 animate-spin shrink-0" />
                    <span className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
                      Uploading screenshot...
                    </span>
                  </>
                ) : screenshotUrl ? (
                  <>
                    <div className="w-8 h-8 bg-lime-200 rounded-full flex items-center justify-center shrink-0">
                      <Check className="w-4 h-4 text-zinc-950" />
                    </div>
                    <div className="text-left">
                      <p className="text-xs font-black text-lime-800 dark:text-lime-300">
                        Screenshot Uploaded
                      </p>
                      <p className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300">
                        Tap to replace file
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <Upload
                      className="w-5 h-5 text-zinc-600 dark:text-zinc-300 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="text-left">
                      <p className="text-xs font-black text-zinc-800 dark:text-zinc-200">
                        Upload Payment Screenshot
                      </p>
                      <p className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider">
                        Required (JPEG, PNG, WebP)
                      </p>
                    </div>
                  </>
                )}
              </button>
            </>
          ) : (
            <div className="bg-zinc-50 dark:bg-zinc-900/50 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 text-center">
              <p className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
                No advance payment or screenshot required for this booking.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={handleConfirm}
            disabled={loading || uploadingProof || (requiresAdvance && !screenshotUrl)}
            className="w-full min-h-[52px] bg-[#d9f99d] hover:bg-lime-300 disabled:opacity-50 disabled:cursor-not-allowed text-zinc-950 font-black py-3.5 rounded-2xl shadow-lg shadow-lime-400/20 active:scale-95 transition-all text-base flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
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
