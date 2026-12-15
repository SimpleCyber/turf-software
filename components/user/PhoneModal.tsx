"use client";

import { useState } from "react";
import { Phone, Check, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

type PhoneModalProps = {
  onSuccess?: () => void;
};

/**
 * Mandatory phone prompt displayed when an authenticated player has not saved a
 * 10-digit phone number yet (SPEC.md §6.2).
 */
export default function PhoneModal({ onSuccess }: PhoneModalProps) {
  const { user, refreshAuthData } = useAuth();
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{10}$/.test(phone)) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      if (user) {
        const userRef = doc(db, "users", user.uid);
        await updateDoc(userRef, {
          phone,
          updatedAt: serverTimestamp(),
        });
        await refreshAuthData();
        onSuccess?.();
      }
    } catch (err) {
      console.error("Error updating phone:", err);
      setError("Failed to save phone number. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 backdrop-blur-sm p-5"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="phone-modal-title"
        className="bg-white dark:bg-zinc-900 w-full max-w-sm rounded-[32px] p-7 shadow-2xl border border-zinc-200 dark:border-zinc-800"
      >
        <div className="w-16 h-16 bg-lime-100 dark:bg-lime-900/30 rounded-2xl flex items-center justify-center mb-5 mx-auto">
          <Phone
            className="w-8 h-8 text-lime-700 dark:text-lime-400"
            aria-hidden="true"
          />
        </div>

        <h2
          id="phone-modal-title"
          className="text-2xl font-black text-center text-zinc-900 dark:text-white mb-2"
        >
          Add Phone Number
        </h2>

        <p className="text-sm text-center text-zinc-600 dark:text-zinc-300 mb-6 font-medium">
          To complete turf bookings, we need your 10-digit phone number for
          venue coordination.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="phone-modal-input"
              className="text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider ml-1 mb-1.5 block"
            >
              10-Digit Phone Number
            </label>
            <input
              id="phone-modal-input"
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                setError("");
              }}
              placeholder="9876543210"
              aria-describedby={error ? "phone-modal-error" : undefined}
              className="w-full h-13 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-2xl px-4 font-bold text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-lime-600 transition-all placeholder:text-zinc-400"
            />
            {error && (
              <p
                id="phone-modal-error"
                role="alert"
                className="text-xs font-bold text-red-600 dark:text-red-400 mt-2 ml-1"
              >
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || phone.length < 10}
            className="w-full min-h-[52px] bg-[#d9f99d] hover:bg-lime-300 active:scale-95 disabled:opacity-50 rounded-2xl font-black text-zinc-950 shadow-lg shadow-lime-400/20 transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <span>Continue</span>
                <Check className="w-5 h-5" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
