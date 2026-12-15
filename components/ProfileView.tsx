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
  AlertCircle,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useState, useRef } from "react";
import LoginModal from "./LoginModal";
import { uploadImageFile } from "@/services/onboardingService";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

/**
 * User & Admin profile view.
 * Uploads avatars strictly via authenticated `POST /api/upload` (`user_avatars` folder)
 * and persists only returned HTTPS URLs (zero base64 blobs in Firestore).
 */
export default function ProfileView() {
  const {
    user,
    userData,
    isAdmin,
    isSuperAdmin,
    loading,
    logout,
    refreshAuthData,
  } = useAuth();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const [savingPhone, setSavingPhone] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isPrivileged = isAdmin || isSuperAdmin;
  const containerWidth = isPrivileged ? "max-w-2xl" : "max-w-md";

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setUploading(true);
    setUploadError("");
    try {
      const { url } = await uploadImageFile(file, "user_avatars");
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, {
        photoURL: url,
        updatedAt: serverTimestamp(),
      });
      await refreshAuthData();
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Failed to upload avatar. Please try again.";
      setUploadError(msg);
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleUpdatePhone = async () => {
    if (!user) return;
    if (!/^\d{10}$/.test(newPhone)) {
      setPhoneError("Please enter a valid 10-digit phone number.");
      return;
    }

    setSavingPhone(true);
    setPhoneError("");
    try {
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, {
        phone: newPhone,
        updatedAt: serverTimestamp(),
      });
      await refreshAuthData();
      setIsEditingPhone(false);
    } catch (error) {
      setPhoneError(
        error instanceof Error
          ? error.message
          : "Failed to update phone number.",
      );
    } finally {
      setSavingPhone(false);
    }
  };

  if (loading) {
    return (
      <section
        aria-busy="true"
        className="max-w-md mx-auto px-5 pt-12 min-h-[60vh] flex flex-col items-center justify-center pb-32"
      >
        <Loader2 className="w-10 h-10 text-lime-600 animate-spin mb-4" />
        <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-widest">
          Loading Profile...
        </p>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="max-w-md mx-auto px-5 pt-12 min-h-[60vh] flex flex-col items-center justify-center pb-32">
        <div className="w-36 h-36 rounded-[48px] bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center mb-6">
          <User className="w-16 h-16 text-zinc-400 dark:text-zinc-600" aria-hidden="true" />
        </div>
        <h2 className="text-3xl font-black text-zinc-900 dark:text-white mb-2">
          Hello!
        </h2>
        <p className="text-sm font-bold text-zinc-600 dark:text-zinc-300 mb-10 text-center">
          Sign in to manage your turf bookings and profile
        </p>
        <button
          type="button"
          onClick={() => setIsLoginModalOpen(true)}
          className="w-full min-h-[56px] py-4 rounded-[24px] text-lg font-black bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 shadow-xl shadow-lime-400/20 active:scale-95 transition-all flex items-center justify-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
        >
          <LogIn className="w-5 h-5" aria-hidden="true" />
          Sign In with Google
        </button>
        <LoginModal
          isOpen={isLoginModalOpen}
          onClose={() => setIsLoginModalOpen(false)}
        />
      </section>
    );
  }

  const roleBadge = isSuperAdmin
    ? "Super Admin"
    : isAdmin
      ? "Turf Admin"
      : "Player";

  return (
    <section
      className={`${containerWidth} mx-auto px-5 pt-8 pb-32`}
      aria-labelledby="profile-heading"
    >
      <div className="flex flex-col items-center">
        <div className="relative mb-6">
          <div className="w-32 h-32 rounded-[44px] bg-gradient-to-tr from-[#d9f99d] to-lime-500 p-1 shadow-xl">
            <div className="w-full h-full rounded-[38px] bg-white dark:bg-zinc-900 flex items-center justify-center overflow-hidden">
              {userData?.photoURL ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={userData.photoURL}
                  alt={userData.name || "Profile avatar"}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-14 h-14 text-zinc-400" aria-hidden="true" />
              )}
            </div>
          </div>
          <input
            id="profile-avatar-upload"
            type="file"
            ref={fileInputRef}
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleImageUpload}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            aria-label="Upload profile photo"
            className="min-h-[44px] min-w-[44px] absolute -bottom-1 -right-2 bg-white dark:bg-zinc-800 rounded-2xl shadow-lg flex items-center justify-center border-2 border-zinc-100 dark:border-zinc-700 transition-transform active:scale-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            {uploading ? (
              <Loader2 className="w-5 h-5 text-lime-600 animate-spin" />
            ) : (
              <Camera className="w-5 h-5 text-zinc-900 dark:text-white" />
            )}
          </button>
        </div>

        <h2
          id="profile-heading"
          className="text-2xl font-black text-zinc-900 dark:text-white mb-1 text-center"
        >
          {userData?.name || user.displayName || "Turf Player"}
        </h2>
        <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-[0.18em] mb-6">
          {roleBadge}
        </p>

        {uploadError && (
          <div
            role="alert"
            className="w-full mb-4 p-3.5 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 text-xs font-bold text-red-700 dark:text-red-300 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}

        <div
          className={`w-full grid ${isPrivileged ? "md:grid-cols-2" : "grid-cols-1"} gap-4`}
        >
          <ProfileInfoCard
            label="Email Address"
            value={userData?.email || user.email || "Not set"}
            icon={<Mail className="w-5 h-5 text-zinc-600 dark:text-zinc-300" aria-hidden="true" />}
          />

          {/* Phone Number Field with accessible Edit Option */}
          <div className="bg-white dark:bg-zinc-900 p-5 rounded-[24px] flex items-center gap-4 shadow-sm border border-zinc-200 dark:border-zinc-800">
            <div className="w-12 h-12 bg-zinc-100 dark:bg-zinc-800 rounded-2xl flex items-center justify-center shrink-0">
              <Phone className="w-5 h-5 text-zinc-600 dark:text-zinc-300" aria-hidden="true" />
            </div>
            <div className="flex-1 min-w-0">
              <label
                htmlFor={isEditingPhone ? "profile-phone-input" : undefined}
                className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider block mb-0.5"
              >
                Phone Number
              </label>
              {isEditingPhone ? (
                <div className="space-y-2 mt-1">
                  <div className="flex items-center gap-2">
                    <input
                      id="profile-phone-input"
                      type="tel"
                      inputMode="numeric"
                      value={newPhone}
                      onChange={(e) => {
                        setNewPhone(
                          e.target.value.replace(/\D/g, "").slice(0, 10),
                        );
                        setPhoneError("");
                      }}
                      placeholder="9876543210"
                      aria-describedby={
                        phoneError ? "profile-phone-error" : undefined
                      }
                      className="w-full min-h-[44px] bg-zinc-50 dark:bg-zinc-800 rounded-xl px-3 py-2 font-bold text-zinc-900 dark:text-white text-sm outline-none ring-2 ring-lime-500"
                    />
                    <button
                      type="button"
                      onClick={handleUpdatePhone}
                      disabled={savingPhone || newPhone.length < 10}
                      aria-label="Save phone number"
                      className="min-h-[44px] min-w-[44px] bg-[#d9f99d] rounded-xl flex items-center justify-center disabled:opacity-50 text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                    >
                      {savingPhone ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingPhone(false);
                        setPhoneError("");
                      }}
                      aria-label="Cancel phone edit"
                      className="min-h-[44px] min-w-[44px] bg-zinc-100 dark:bg-zinc-800 rounded-xl flex items-center justify-center text-zinc-700 dark:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {phoneError && (
                    <p
                      id="profile-phone-error"
                      role="alert"
                      className="text-xs font-bold text-red-600 dark:text-red-400"
                    >
                      {phoneError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex justify-between items-center gap-2">
                  <p className="font-black text-zinc-900 dark:text-white truncate">
                    {userData?.phone || user.phoneNumber || "Not set"}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPhone(userData?.phone || user.phoneNumber || "");
                      setIsEditingPhone(true);
                    }}
                    aria-label="Edit phone number"
                    className="min-h-[44px] min-w-[44px] bg-zinc-100 dark:bg-zinc-800 rounded-xl flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                  >
                    <Pencil className="w-4 h-4" />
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
            className="mt-6 w-full min-h-[64px] py-4 px-5 rounded-[24px] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm flex items-center justify-between active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-[#d9f99d] rounded-2xl flex items-center justify-center">
                <MessageSquare className="w-5 h-5 text-zinc-950" aria-hidden="true" />
              </div>
              <div className="text-left">
                <p className="text-xs font-black uppercase tracking-wider text-zinc-900 dark:text-white">
                  Help & Support Chat
                </p>
                <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                  Chat with HelpDeck support
                </p>
              </div>
            </div>
            <span className="text-xs font-black uppercase tracking-wider text-lime-700 dark:text-lime-400">
              Open
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={logout}
          className="mt-4 w-full min-h-[56px] py-4 rounded-[24px] text-xs font-black uppercase tracking-widest text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
        >
          Logout
        </button>
      </div>
    </section>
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
    <div className="bg-white dark:bg-zinc-900 p-5 rounded-[24px] flex items-center gap-4 shadow-sm border border-zinc-200 dark:border-zinc-800 min-w-0">
      <div className="w-12 h-12 bg-zinc-100 dark:bg-zinc-800 rounded-2xl flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase tracking-wider mb-0.5">
          {label}
        </p>
        <p className="font-black text-zinc-900 dark:text-white truncate">
          {value}
        </p>
      </div>
    </div>
  );
}
