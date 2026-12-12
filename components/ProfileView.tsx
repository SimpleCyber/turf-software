"use client";

import {
  User,
  Mail,
  LogIn,
  Loader2,
  Camera,
  Phone,
  Check,
  X,
  Pencil,
  MessageSquare,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useState, useRef } from "react";
import LoginModal from "./LoginModal";
import { processImageForUpload } from "@/lib/imageUtils";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function ProfileView() {
  const { user, userData, isAdmin, isSuperAdmin, loading, logout } = useAuth();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Determine if we should use the wide admin layout or narrow user layout
  const isPrivileged = isAdmin || isSuperAdmin;
  const containerWidth = isPrivileged ? "max-w-2xl" : "max-w-md";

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

  const handleUpdatePhone = async () => {
    if (!user || !newPhone || newPhone.length < 10) return;

    try {
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, {
        phone: newPhone,
        updatedAt: serverTimestamp(),
      });
      window.location.reload();
    } catch (error) {
      console.error("Error updating phone:", error);
    } finally {
      setIsEditingPhone(false);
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
    <main
      className={`${containerWidth} mx-auto px-5 pt-8 h-screen overflow-y-auto no-scrollbar pb-32`}
    >
      <div className="flex flex-col items-center">
        <div className="relative mb-6">
          <div className="w-32 h-32 rounded-[48px] bg-gradient-to-tr from-[#d9f99d] to-lime-500 p-1 shadow-2xl rotate-3">
            <div className="w-full h-full rounded-[40px] bg-white dark:bg-zinc-900 flex items-center justify-center overflow-hidden">
              {userData?.photoURL ? (
                <img
                  src={userData.photoURL}
                  alt={userData.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-16 h-16 text-zinc-200" />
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
        <h2 className="text-2xl font-black text-zinc-900 dark:text-white mb-1">
          {userData?.name || "New Turfer"}
        </h2>
        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-[0.2em] mb-8">
          {userData?.isBlocked ? "Blocked Account" : "Premium Member"}
        </p>
        <div
          className={`w-full grid ${isPrivileged ? "md:grid-cols-2" : "grid-cols-1"} gap-4`}
        >
          <ProfileInfoCard
            label="Email Address"
            value={userData?.email || user.email || "Not set"}
            icon={<Mail className="w-5 h-5 text-zinc-400" />}
          />

          {/* Phone Number Field with Edit Option */}
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-[24px] flex items-center gap-5 shadow-sm border border-zinc-100 dark:border-zinc-800 relative overflow-hidden group">
            <div className="w-12 h-12 bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl flex items-center justify-center shrink-0">
              <Phone className="w-5 h-5 text-zinc-400" />
            </div>
            <div className="flex-1">
              <p className="text-[8px] font-bold text-zinc-400 uppercase tracking-widest mb-0.5">
                Phone Number
              </p>
              {isEditingPhone ? (
                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) =>
                      setNewPhone(
                        e.target.value.replace(/\D/g, "").slice(0, 10),
                      )
                    }
                    placeholder="9876543210"
                    className="w-full bg-zinc-50 dark:bg-zinc-800 rounded-xl px-3 py-1 font-bold text-zinc-900 dark:text-white text-sm outline-none ring-2 ring-lime-400"
                    autoFocus
                  />
                  <button
                    onClick={handleUpdatePhone}
                    disabled={newPhone.length < 10}
                    className="w-8 h-8 bg-[#d9f99d] rounded-lg flex items-center justify-center disabled:opacity-50 text-black"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setIsEditingPhone(false)}
                    className="w-8 h-8 bg-zinc-100 dark:bg-zinc-800 rounded-lg flex items-center justify-center text-zinc-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex justify-between items-center group">
                  <p className="font-black text-zinc-900 dark:text-white">
                    {userData?.phone || user.phoneNumber || "Not set"}
                  </p>
                  <button
                    onClick={() => {
                      setNewPhone(userData?.phone || user.phoneNumber || "");
                      setIsEditingPhone(true);
                    }}
                    className="w-8 h-8 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        {isAdmin && (
          <button
            id="helpdeck-support-btn"
            type="button"
            className="mt-6 w-full py-5 px-6 rounded-[24px] bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 shadow-sm flex items-center justify-between active:scale-95 transition-all"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-[#d9f99d] rounded-2xl flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-black" />
              </div>
              <div className="text-left">
                <p className="text-xs font-black uppercase tracking-wider text-zinc-900 dark:text-white">
                  Help & Support Chat
                </p>
                <p className="text-[10px] font-bold text-zinc-400">
                  Chat with HelpDeck support
                </p>
              </div>
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-lime-600 dark:text-lime-400">
              Open
            </span>
          </button>
        )}
        <button
          onClick={logout}
          className="mt-4 w-full py-6 rounded-[32px] text-xs font-black uppercase tracking-widest text-red-500 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20 active:scale-95 transition-all"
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
    <div className="bg-white dark:bg-zinc-900 p-5 rounded-[24px] flex items-center gap-5 shadow-sm border border-zinc-100 dark:border-zinc-800">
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
