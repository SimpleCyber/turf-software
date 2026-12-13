"use client";

import { useState, useEffect, useRef } from "react";
import { Loader2, Check, Save, Upload, Trash2, QrCode } from "lucide-react";
import NumericInput from "@/components/NumericInput";
import { processImageForUpload } from "@/lib/imageUtils";

function HourSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number;
  options: { value: number; label: string }[];
  onChange: (val: number) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedLabel =
    options.find((o) => o.value === value)?.label ??
    `${value.toString().padStart(2, "0")}:00`;

  return (
    <div className="relative" ref={dropdownRef}>
      <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-100 dark:border-zinc-800">
        <label className="text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
          {label}
        </label>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-full text-left font-black text-zinc-900 dark:text-white outline-none text-sm flex justify-between items-center transition-all active:scale-[0.98]"
        >
          <span>{selectedLabel}</span>
          <svg
            width="12"
            height="8"
            viewBox="0 0 12 8"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={`text-zinc-400 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
          >
            <path
              d="M1 1L6 6L11 1"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      {isOpen && (
        <div className="absolute top-full left-0 w-full mt-2 bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 rounded-2xl shadow-2xl z-[110] max-h-[220px] overflow-y-auto no-scrollbar animate-in fade-in zoom-in duration-200 origin-top p-1">
          <div className="grid grid-cols-1 gap-1">
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full py-3 px-4 rounded-xl text-sm font-bold transition-all text-left flex items-center justify-between ${
                  value === opt.value
                    ? "bg-lime-50 dark:bg-lime-900/20 text-lime-600"
                    : "text-zinc-500 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                }`}
              >
                {opt.label}
                {value === opt.value && (
                  <div className="w-2 h-2 rounded-full bg-lime-500 shadow-sm shadow-lime-500/50" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface AdminSettingsProps {
  advancePayment: number;
  setAdvancePayment: (val: number) => void;
  upiId: string;
  setUpiId: (val: string) => void;
  adminPhone: string;
  setAdminPhone: (val: string) => void;
  priceCricket: number;
  setPriceCricket: (val: number) => void;
  priceFootball: number;
  setPriceFootball: (val: number) => void;
  priceBadminton: number;
  setPriceBadminton: (val: number) => void;
  openHour: number;
  setOpenHour: (val: number) => void;
  closeHour: number;
  setCloseHour: (val: number) => void;
  qrImageUrl: string;
  setQrImageUrl: (val: string) => void;
  availableSports?: string[];
  onUpdateSettings: () => void;
  isUpdatingSettings: boolean;
  showSaveSuccess: boolean;
}

export default function AdminSettings({
  advancePayment,
  setAdvancePayment,
  upiId,
  setUpiId,
  adminPhone,
  setAdminPhone,
  priceCricket,
  setPriceCricket,
  priceFootball,
  setPriceFootball,
  priceBadminton,
  setPriceBadminton,
  openHour,
  setOpenHour,
  closeHour,
  setCloseHour,
  qrImageUrl,
  setQrImageUrl,
  availableSports = ["FOOTBALL", "CRICKET", "BADMINTON"],
  onUpdateSettings,
  isUpdatingSettings,
  showSaveSuccess,
}: AdminSettingsProps) {
  const qrInputRef = useRef<HTMLInputElement>(null);
  const [uploadingQr, setUploadingQr] = useState(false);

  const handleQrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    try {
      const base64 = await processImageForUpload(file);
      let finalUrl = base64;
      try {
        const res = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: base64 }),
        });
        const data = await res.json();
        if (data.url) finalUrl = data.url;
      } catch {
        // fallback to base64 if upload route fails
      }
      setQrImageUrl(finalUrl);
    } catch (err) {
      console.error("Failed to process QR image:", err);
    } finally {
      setUploadingQr(false);
    }
  };
  return (
    <main className="flex-1 overflow-y-auto no-scrollbar pt-12 pb-8 px-5">
      <div className="mb-6">
        <h2 className="text-3xl font-black text-zinc-900 dark:text-white leading-tight">
          Settings
        </h2>
        <p className="text-[10px] uppercase font-bold text-zinc-400 tracking-widest mt-1">
          Payment, pricing & operating hours
        </p>
      </div>
      <div className="bg-white dark:bg-zinc-900 rounded-[32px] p-6 sm:p-8 shadow-sm border border-zinc-100 dark:border-zinc-800">
        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-4">
          Payment Settings
        </p>
        <div className="space-y-6">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-100 dark:border-zinc-800">
              <label className="text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                Advance Amount (₹)
              </label>
              <NumericInput
                value={advancePayment}
                onChange={setAdvancePayment}
                className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-lg"
              />
            </div>
            <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-100 dark:border-zinc-800">
              <label className="text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                UPI ID
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="example@upi"
                className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
              />
            </div>
            <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-100 dark:border-zinc-800">
              <label className="text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                Admin WhatsApp Number
              </label>
              <input
                type="text"
                value={adminPhone}
                onChange={(e) => setAdminPhone(e.target.value)}
                placeholder="9XXXXXXXXX"
                className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
              />
            </div>
          </div>

          {/* Custom Payment QR Upload */}
          <div className="pt-2">
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-3">
              Payment QR Code (Optional — overrides auto-generated QR)
            </p>
            <input
              type="file"
              ref={qrInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleQrFileChange}
            />
            <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl p-4 border border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                {qrImageUrl ? (
                  <img
                    src={qrImageUrl}
                    alt="Uploaded Payment QR"
                    className="w-14 h-14 rounded-xl object-contain bg-white p-1 border border-zinc-200 dark:border-zinc-700 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center shrink-0">
                    <QrCode className="w-6 h-6 text-zinc-400" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-black text-zinc-900 dark:text-white truncate">
                    {qrImageUrl ? "Custom QR Uploaded" : "No Custom QR"}
                  </p>
                  <p className="text-[10px] font-bold text-zinc-400">
                    {qrImageUrl
                      ? "Shown to users during payment"
                      : "Upload your GPay / PhonePe / Paytm QR"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={uploadingQr}
                  onClick={() => qrInputRef.current?.click()}
                  className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-black text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5 active:scale-95 transition-all disabled:opacity-50"
                >
                  {uploadingQr ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  {qrImageUrl ? "Change" : "Upload"}
                </button>
                {qrImageUrl && (
                  <button
                    type="button"
                    onClick={() => setQrImageUrl("")}
                    title="Remove custom QR"
                    className="p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 active:scale-95 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Operating Hours Section */}
          <div className="pt-2">
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-4">
              Operating Hours (1h intervals • Displayed on Booking Grid)
            </p>
            <div className="grid grid-cols-2 gap-3">
              <HourSelect
                label="Opening Time"
                value={openHour}
                options={Array.from({ length: 24 }, (_, h) => ({
                  value: h,
                  label: `${h.toString().padStart(2, "0")}:00`,
                }))}
                onChange={(val) => {
                  setOpenHour(val);
                  if (closeHour < val + 1) {
                    setCloseHour(Math.min(24, val + 1));
                  }
                }}
              />
              <HourSelect
                label="Closing Time"
                value={Math.min(24, closeHour)}
                options={Array.from({ length: 24 - openHour }, (_, i) => {
                  const h = openHour + i + 1;
                  return {
                    value: h,
                    label:
                      h === 24
                        ? "00:00 (Midnight)"
                        : `${h.toString().padStart(2, "0")}:00`,
                  };
                })}
                onChange={(val) => setCloseHour(val)}
              />
            </div>
          </div>

          <button
            onClick={onUpdateSettings}
            disabled={isUpdatingSettings}
            className="w-full md:w-auto md:px-12 h-14 bg-[#d9f99d] rounded-2xl flex items-center justify-center shadow-lg active:scale-95 transition-transform disabled:opacity-50 gap-3 ml-auto"
          >
            {isUpdatingSettings ? (
              <Loader2 className="w-5 h-5 animate-spin text-black" />
            ) : showSaveSuccess ? (
              <Check className="w-5 h-5 text-black" />
            ) : (
              <Save className="w-5 h-5 text-black" />
            )}
            <span className="text-xs font-black uppercase text-black">
              {showSaveSuccess ? "Settings Updated!" : "Update Settings"}
            </span>
          </button>
        </div>
      </div>
    </main>
  );
}
