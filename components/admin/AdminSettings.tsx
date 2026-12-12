"use client";

import { useState, useEffect, useRef } from "react";
import { Loader2, Check, Save } from "lucide-react";
import NumericInput from "@/components/NumericInput";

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
  availableSports = ["FOOTBALL", "CRICKET", "BADMINTON"],
  onUpdateSettings,
  isUpdatingSettings,
  showSaveSuccess,
}: AdminSettingsProps) {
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

          {/* Pricing Section */}
          {availableSports.length > 0 && (
            <div className="pt-2">
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-4">
                Hourly Pricing (₹)
              </p>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {availableSports.includes("CRICKET") && (
                  <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-3 sm:px-4 py-2 sm:py-3 border border-zinc-100 dark:border-zinc-800">
                    <label className="text-[7px] sm:text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                      Cricket
                    </label>
                    <NumericInput
                      value={priceCricket}
                      onChange={setPriceCricket}
                      className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-xs sm:text-sm"
                    />
                  </div>
                )}
                {availableSports.includes("FOOTBALL") && (
                  <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-3 sm:px-4 py-2 sm:py-3 border border-zinc-100 dark:border-zinc-800">
                    <label className="text-[7px] sm:text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                      Football
                    </label>
                    <NumericInput
                      value={priceFootball}
                      onChange={setPriceFootball}
                      className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-xs sm:text-sm"
                    />
                  </div>
                )}
                {availableSports.includes("BADMINTON") && (
                  <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-3 sm:px-4 py-2 sm:py-3 border border-zinc-100 dark:border-zinc-800">
                    <label className="text-[7px] sm:text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                      Badminton
                    </label>
                    <NumericInput
                      value={priceBadminton}
                      onChange={setPriceBadminton}
                      className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-xs sm:text-sm"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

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
                value={closeHour}
                options={Array.from(
                  { length: Math.min(openHour + 24, 30) - openHour },
                  (_, i) => {
                    const h = openHour + i + 1;
                    return {
                      value: h,
                      label:
                        h === 24
                          ? "00:00 (Midnight)"
                          : h > 24
                            ? `${(h - 24).toString().padStart(2, "0")}:00 (Next Day)`
                            : `${h.toString().padStart(2, "0")}:00`,
                    };
                  },
                )}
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
