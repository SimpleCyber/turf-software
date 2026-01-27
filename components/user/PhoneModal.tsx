"use client";

import { useState } from "react";
import { Phone, Check, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function PhoneModal() {
  const { user } = useAuth();
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (!phone || phone.length < 10) {
      setError("Please enter a valid phone number");
      return;
    }

    setLoading(true);
    try {
      if (user) {
        const userRef = doc(db, "users", user.uid);
        await updateDoc(userRef, {
          phone: phone,
          updatedAt: serverTimestamp(),
        });
        window.location.reload();
      }
    } catch (err) {
      console.error("Error updating phone:", err);
      setError("Failed to update phone number. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-5">
      <div className="bg-white dark:bg-zinc-900 w-full max-w-sm rounded-[32px] p-8 shadow-2xl animate-in fade-in zoom-in duration-300">
        <div className="w-16 h-16 bg-lime-100 dark:bg-lime-900/30 rounded-2xl flex items-center justify-center mb-6 mx-auto">
          <Phone className="w-8 h-8 text-lime-600 dark:text-lime-400" />
        </div>

        <h2 className="text-2xl font-black text-center text-zinc-900 dark:text-white mb-2">
          Add Phone Number
        </h2>

        <p className="text-sm text-center text-zinc-500 dark:text-zinc-400 mb-8 font-medium">
          To continue booking turfs, we need your phone number for coordination.
        </p>

        <div className="space-y-4">
          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest ml-1 mb-1.5 block">
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                setError("");
              }}
              placeholder="9876543210"
              className="w-full h-14 bg-zinc-50 dark:bg-zinc-800 rounded-2xl px-5 font-bold text-zinc-900 dark:text-white outline-none focus:ring-2 focus:ring-lime-400 dark:focus:ring-lime-500/50 transition-all placeholder:text-zinc-300"
            />
            {error && (
              <p className="text-xs font-bold text-red-500 mt-2 ml-1 animate-in slide-in-from-top-1">
                {error}
              </p>
            )}
          </div>

          <button
            onClick={handleSubmit}
            disabled={loading || phone.length < 10}
            className="w-full h-14 bg-[#d9f99d] hover:bg-lime-300 active:scale-95 disabled:opacity-50 disabled:active:scale-100 rounded-2xl font-black text-zinc-900 shadow-lg shadow-lime-400/20 transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                Continue
                <Check className="w-5 h-5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
