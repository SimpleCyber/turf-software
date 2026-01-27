"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Loader2,
  ShieldAlert,
  Upload,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  getSuperSettings,
  submitUnblockRequest,
  SuperSettings,
} from "@/services/superAdminService";
import { processImageForUpload } from "@/lib/imageUtils";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, userData, isAdmin, loading } = useAuth();
  const router = useRouter();
  const [hasDismissedGraceToday, setHasDismissedGraceToday] = useState(false);
  const [settings, setSettings] = useState<SuperSettings | null>(null);

  useEffect(() => {
    if (userData?.isBlocked) {
      getSuperSettings().then((s) => setSettings(s));
      const today = new Date().toDateString();
      const lastShown = localStorage.getItem("last_grace_warning_date");
      if (lastShown === today) {
        setHasDismissedGraceToday(true);
      }
    }
  }, [userData?.isBlocked]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <Loader2 className="w-10 h-10 text-lime-500 animate-spin" />
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-5 bg-zinc-50 dark:bg-zinc-950">
        <div className="w-20 h-20 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mb-6">
          <ShieldAlert className="w-10 h-10 text-red-600" />
        </div>
        <h1 className="text-2xl font-black text-zinc-900 dark:text-white mb-2 text-center">
          Access Denied
        </h1>
        <p className="text-zinc-500 dark:text-zinc-400 text-center mb-8 max-w-xs font-medium">
          You don't have permission to access the admin area.
        </p>
        <button
          onClick={() => router.push("/")}
          className="w-full max-w-xs py-4 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-black font-bold active:scale-95 transition-all"
        >
          Return Home
        </button>
      </div>
    );
  }

  if (userData?.isBlocked) {
    // Calculate if within grace period
    const blockedAt = userData.blockedAt?.toDate() || new Date();
    const gracePeriodDays = settings?.gracePeriodDays ?? 3;
    const now = new Date();
    const diffTime = now.getTime() - blockedAt.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const isWithinGrace = diffDays <= gracePeriodDays;

    if (isWithinGrace && hasDismissedGraceToday) {
      return <>{children}</>;
    }

    return (
      <BlockedScreen
        userData={userData}
        isWithinGrace={isWithinGrace}
        remainingDays={isWithinGrace ? gracePeriodDays - (diffDays - 1) : 0}
        onDismiss={() => {
          const today = new Date().toDateString();
          localStorage.setItem("last_grace_warning_date", today);
          setHasDismissedGraceToday(true);
        }}
      />
    );
  }

  return <>{children}</>;
}

function BlockedScreen({
  userData,
  isWithinGrace,
  remainingDays,
  onDismiss,
}: {
  userData: any;
  isWithinGrace?: boolean;
  remainingDays?: number;
  onDismiss?: () => void;
}) {
  const router = useRouter();
  const [settings, setSettings] = useState<SuperSettings | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [requestStatus, setRequestStatus] = useState<
    "IDLE" | "SUBMITTING" | "SUCCESS"
  >("IDLE");

  useEffect(() => {
    getSuperSettings().then(setSettings);
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const base64 = await processImageForUpload(file);
      setScreenshot(base64);
    } catch (error) {
      console.error("Upload failed:", error);
      alert("Failed to process image.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!screenshot || !userData?.id) return;
    setRequestStatus("SUBMITTING");
    try {
      await submitUnblockRequest(userData.id, screenshot);
      setRequestStatus("SUCCESS");
    } catch (error) {
      console.error("Submission failed:", error);
      alert("Failed to submit request.");
      setRequestStatus("IDLE");
    }
  };

  const isPending =
    userData?.unblockRequest?.status === "PENDING" ||
    requestStatus === "SUCCESS";

  const upiUri = settings
    ? `upi://pay?pa=${settings.upiId}&pn=Turf%20Admin&am=${settings.subscriptionFee}&cu=INR`
    : "";
  const qrCodeUrl = settings
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiUri)}`
    : "";

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-5 bg-zinc-50 dark:bg-zinc-950">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-[2.5rem] p-8 shadow-xl border border-zinc-100 dark:border-zinc-800 text-center space-y-6">
        <div className="w-20 h-20 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto">
          <ShieldAlert className="w-10 h-10 text-red-600" />
        </div>

        <div>
          <h1 className="text-2xl font-black text-zinc-900 dark:text-white mb-2">
            Account Blocked
          </h1>
          {isWithinGrace && (
            <div className="bg-amber-50 dark:bg-amber-900/20 px-4 py-2 rounded-2xl border border-amber-100 dark:border-amber-900/30 inline-block">
              <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
                Grace Period: {remainingDays}{" "}
                {remainingDays === 1 ? "day" : "days"} remaining
              </p>
            </div>
          )}
        </div>

        {isPending ? (
          <div className="bg-lime-50 dark:bg-lime-900/20 p-6 rounded-3xl border border-lime-100 dark:border-lime-900/30">
            <CheckCircle2 className="w-12 h-12 text-lime-600 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-zinc-900 dark:text-white mb-1">
              Request Submitted
            </h3>
            <p className="text-sm text-zinc-500 font-medium">
              Super admin is reviewing your payment. You will be unblocked
              shortly once approved.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-zinc-50 dark:bg-zinc-800/50 p-6 rounded-3xl border border-dashed border-zinc-200 dark:border-zinc-700">
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-4">
                Pay Monthly Subscription
              </p>
              <div className="space-y-4">
                <p className="text-3xl font-black text-zinc-900 dark:text-white">
                  ₹{settings?.subscriptionFee || "..."}
                </p>

                {settings && (
                  <div className="flex flex-col items-center gap-4">
                    <div className="bg-white p-2 rounded-2xl shadow-sm">
                      <img
                        src={qrCodeUrl}
                        alt="Payment QR"
                        className="w-32 h-32"
                      />
                    </div>
                    <a
                      href={upiUri}
                      className="text-xs font-black text-lime-600 dark:text-lime-400 underline decoration-lime-500/30 underline-offset-4"
                    >
                      Tap to pay via UPI App
                    </a>
                  </div>
                )}

                <div className="inline-flex items-center gap-2 bg-white dark:bg-zinc-800 px-4 py-2 rounded-xl border border-zinc-100 dark:border-zinc-700 shadow-sm">
                  <span className="text-xs font-bold text-zinc-400">UPI:</span>
                  <span className="text-sm font-bold text-zinc-900 dark:text-white">
                    {settings?.upiId || "Fetching..."}
                  </span>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-zinc-200 dark:border-zinc-700">
                <label className="block w-full cursor-pointer group">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <div className="flex flex-col items-center gap-2 text-zinc-400 group-hover:text-lime-500 transition-colors">
                    {isUploading ? (
                      <Loader2 className="w-8 h-8 animate-spin" />
                    ) : screenshot ? (
                      <div className="relative">
                        <img
                          src={screenshot}
                          alt="Preview"
                          className="w-20 h-20 object-cover rounded-xl border-2 border-lime-500"
                        />
                        <div className="absolute -top-2 -right-2 bg-lime-500 text-white p-1 rounded-full">
                          <CheckCircle2 className="w-3 h-3" />
                        </div>
                      </div>
                    ) : (
                      <>
                        <Upload className="w-8 h-8" />
                        <span className="text-xs font-bold">
                          Upload Payment Screenshot
                        </span>
                      </>
                    )}
                  </div>
                </label>
              </div>
            </div>

            <button
              onClick={handleSubmit}
              disabled={!screenshot || requestStatus === "SUBMITTING"}
              className="w-full py-4 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-black font-bold active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {requestStatus === "SUBMITTING" ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                "Submit Unblock Request"
              )}
            </button>
          </div>
        )}

        {isWithinGrace && !isPending && (
          <button
            onClick={onDismiss}
            className="w-full py-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white font-bold active:scale-95 transition-all border border-zinc-200 dark:border-zinc-700"
          >
            Skip for now
          </button>
        )}

        <button
          onClick={() => router.push("/")}
          className="text-sm font-bold text-zinc-400 hover:text-zinc-600 transition-colors"
        >
          Return to Booking Home
        </button>
      </div>
    </div>
  );
}
