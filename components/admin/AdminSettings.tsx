"use client";

import { Loader2, Check, Save } from "lucide-react";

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
  onUpdateSettings,
  isUpdatingSettings,
  showSaveSuccess,
}: AdminSettingsProps) {
  return (
    <section className="mb-8 px-5">
      <h2 className="text-xl font-bold mb-4 text-zinc-900 dark:text-zinc-100">
        Settings
      </h2>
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
              <input
                type="number"
                value={advancePayment}
                onChange={(e) => setAdvancePayment(Number(e.target.value))}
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
          <div className="pt-2">
            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-4">
              Hourly Pricing (₹)
            </p>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-3 sm:px-4 py-2 sm:py-3 border border-zinc-100 dark:border-zinc-800">
                <label className="text-[7px] sm:text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                  Cricket
                </label>
                <input
                  type="number"
                  value={priceCricket}
                  onChange={(e) => setPriceCricket(Number(e.target.value))}
                  className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-xs sm:text-sm"
                />
              </div>
              <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-3 sm:px-4 py-2 sm:py-3 border border-zinc-100 dark:border-zinc-800">
                <label className="text-[7px] sm:text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                  Football
                </label>
                <input
                  type="number"
                  value={priceFootball}
                  onChange={(e) => setPriceFootball(Number(e.target.value))}
                  className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-xs sm:text-sm"
                />
              </div>
              <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-3 sm:px-4 py-2 sm:py-3 border border-zinc-100 dark:border-zinc-800">
                <label className="text-[7px] sm:text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                  Badminton
                </label>
                <input
                  type="number"
                  value={priceBadminton}
                  onChange={(e) => setPriceBadminton(Number(e.target.value))}
                  className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-xs sm:text-sm"
                />
              </div>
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
    </section>
  );
}
