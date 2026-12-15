"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Multi-tenant route guard for `/admin`.
 * - Redirects unauthenticated visitors to `/`.
 * - Redirects pure Super Admins (who have zero admin turfs) to `/super-admin`.
 * - Allows authenticated users with zero `adminTurfs` to reach `/admin` so the
 *   dashboard can display an accessible "List Your Turf" (`/onboarding`) empty state.
 */
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isAdmin, isSuperAdmin, loading } = useAuth();
  const router = useRouter();

  const shouldRedirectHome = !loading && !user;
  const shouldRedirectSuperAdmin = !loading && Boolean(user) && isSuperAdmin && !isAdmin;

  useEffect(() => {
    if (shouldRedirectHome) {
      router.replace("/");
    } else if (shouldRedirectSuperAdmin) {
      router.replace("/super-admin");
    }
  }, [shouldRedirectHome, shouldRedirectSuperAdmin, router]);

  if (loading || shouldRedirectHome || shouldRedirectSuperAdmin) {
    return (
      <div
        role="status"
        aria-label="Loading Turf Admin workspace"
        className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950"
      >
        <Loader2 className="w-10 h-10 text-lime-600 animate-spin" aria-hidden="true" />
        <span className="sr-only">Loading Turf Admin workspace...</span>
      </div>
    );
  }

  return <>{children}</>;
}
