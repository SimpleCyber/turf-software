"use client";

import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2, ShieldAlert } from "lucide-react";

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isSuperAdmin, loading } = useAuth();
  const router = useRouter();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <Loader2 className="w-10 h-10 text-lime-500 animate-spin" />
      </div>
    );
  }

  if (!user || !isSuperAdmin) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-5 bg-zinc-50 dark:bg-zinc-950">
        <div className="w-20 h-20 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mb-6">
          <ShieldAlert className="w-10 h-10 text-red-600" />
        </div>
        <h1 className="text-2xl font-black text-zinc-900 dark:text-white mb-2 text-center">
          Super Admin Restricted
        </h1>
        <p className="text-zinc-500 dark:text-zinc-400 text-center mb-8 max-w-xs font-medium">
          Only the Super Admin can access this page.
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

  return <>{children}</>;
}
