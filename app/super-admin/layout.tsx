"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Route guard for `/super-admin`.
 * Redirects unauthenticated users to `/` and non-super-admins to `/admin` (if turf member) or `/`.
 */
export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isSuperAdmin, isAdmin, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && (!user || !isSuperAdmin)) {
      router.replace(isAdmin ? "/admin" : "/");
    }
  }, [loading, user, isSuperAdmin, isAdmin, router]);

  if (loading || !user || !isSuperAdmin) {
    return (
      <div
        role="status"
        aria-label="Verifying Super Admin access"
        className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950"
      >
        <Loader2 className="w-10 h-10 text-lime-600 animate-spin" aria-hidden="true" />
        <span className="sr-only">Loading Super Admin Console...</span>
      </div>
    );
  }

  return <>{children}</>;
}
