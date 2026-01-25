"use client";

import { User, Mail, LogIn, Loader2, Camera } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useState, useRef } from "react";
import LoginModal from "./LoginModal";
import { processImageForUpload } from "@/lib/imageUtils";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function ProfileView() {
  const { user, userData, loading, logout } = useAuth();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setUploading(true);
    try {
      const base64Image = await processImageForUpload(file);

      // Update Firestore
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, {
        photoURL: base64Image,
        updatedAt: serverTimestamp(),
      });

      // Reload to refresh userData (simple approach)
      window.location.reload();
    } catch (error) {
      console.error("Error uploading image:", error);
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <main className="max-w-md mx-auto px-5 pt-12 h-screen flex flex-col items-center justify-center pb-32">
        <Loader2 className="w-10 h-10 text-lime-500 animate-spin mb-4" />
        <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">
          Loading Profile...
        </p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-md mx-auto px-5 pt-12 h-screen flex flex-col items-center justify-center pb-32">
        <div className="w-40 h-40 rounded-[56px] bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center mb-8">
          <User className="w-20 h-20 text-zinc-300 dark:text-zinc-700" />
        </div>
        <h2 className="text-3xl font-black text-zinc-900 dark:text-white mb-2">
          Hello!
        </h2>
        <p className="text-sm font-bold text-zinc-400 mb-12">
          Login to manage your bookings
        </p>
        <button
          onClick={() => setIsLoginModalOpen(true)}
          className="w-full py-6 rounded-[32px] text-lg font-black bg-[#d9f99d] hover:bg-lime-300 text-black shadow-xl shadow-lime-400/20 active:scale-95 transition-all flex items-center justify-center gap-3"
        >
          <LogIn className="w-5 h-5" />
          Login with Google
        </button>
        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
        />
      </main>
    );
  }

  return (
    <main className="max-w-md mx-auto px-5 pt-12 h-screen overflow-y-auto no-scrollbar pb-32">
      <div className="flex flex-col items-center">
        <div className="relative mb-8">
          <div className="w-40 h-40 rounded-[56px] bg-gradient-to-tr from-[#d9f99d] to-lime-500 p-1.5 shadow-2xl rotate-3">
            <div className="w-full h-full rounded-[48px] bg-white dark:bg-zinc-900 flex items-center justify-center overflow-hidden">
              {userData?.photoURL ? (
                <img
                  src={userData.photoURL}
                  alt={userData.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-20 h-20 text-zinc-200" />
              )}
            </div>
          </div>
          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            className="hidden"
            onChange={handleImageUpload}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="absolute bottom-2 -right-2 w-12 h-12 bg-white dark:bg-zinc-800 rounded-2xl shadow-xl flex items-center justify-center border-4 border-[#f8fafc] dark:border-zinc-950 transition-transform active:scale-90 disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="w-5 h-5 text-lime-500 animate-spin" />
            ) : (
              <Camera className="w-5 h-5 text-zinc-900 dark:text-white" />
            )}
          </button>
        </div>
        <h2 className="text-3xl font-black text-zinc-900 dark:text-white mb-1">
          {userData?.name || "New Turfer"}
        </h2>
        <p className="text-xs font-bold text-zinc-400 uppercase tracking-[0.2em] mb-12">
          {userData?.isBlocked ? "Blocked Account" : "Premium Member"}
        </p>
        <div className="w-full space-y-4">
          <ProfileInfoCard
            label="Email Address"
            value={userData?.email || user.email || "Not set"}
            icon={<Mail className="w-5 h-5 text-zinc-400" />}
          />
        </div>
        <button
          onClick={logout}
          className="mt-12 w-full py-6 rounded-[32px] text-xs font-black uppercase tracking-widest text-red-500 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20 active:scale-95 transition-all"
        >
          Logout
        </button>
      </div>
    </main>
  );
}

function ProfileInfoCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-white dark:bg-zinc-900 p-6 rounded-[32px] flex items-center gap-5 shadow-sm border border-zinc-100 dark:border-zinc-800">
      <div className="w-12 h-12 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl flex items-center justify-center">
        {icon}
      </div>
      <div>
        <p className="text-[8px] font-bold text-zinc-400 uppercase tracking-widest mb-0.5">
          {label}
        </p>
        <p className="font-black text-zinc-900 dark:text-white">{value}</p>
      </div>
    </div>
  );
}
