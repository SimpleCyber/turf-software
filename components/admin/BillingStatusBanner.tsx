"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { createSubscriptionCheckout } from "@/services/billingService";
import type { SerializedTurf } from "@/services/settingsService";
import type { TenantRole } from "@/types/firebase";

interface BillingStatusBannerProps {
  turf: SerializedTurf;
  role: TenantRole;
  isPollingBilling: boolean;
  billingNotice?: string | null;
  onRefreshStatus: () => Promise<void> | void;
}

function formatPeriodEnd(ms: number | null | undefined): string {
  if (!ms) return "—";
  try {
    return new Date(ms).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

/**
 * Displays the active turf's publication and Dodo Payments monthly subscription gate.
 * - Allows only the primary `turf_admin` to trigger `createSubscriptionCheckout(turfId)`.
 * - Displays an informational notice to `sub_admin` members when inactive/unpublished.
 */
export default function BillingStatusBanner({
  turf,
  role,
  isPollingBilling,
  billingNotice,
  onRefreshStatus,
}: BillingStatusBannerProps) {
  const [startingCheckout, setStartingCheckout] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const isPublished = turf.status === "published";
  const subStatus = turf.subscription?.status ?? "inactive";
  const trialEndMs =
    turf.subscription?.trialEndsAt ?? turf.subscription?.currentPeriodEnd ?? null;
  const trialDaysLeft =
    subStatus === "trialing" && trialEndMs
      ? Math.max(0, Math.ceil((trialEndMs - Date.now()) / (24 * 60 * 60 * 1000)))
      : 0;
  const isTrialActive =
    isPublished && subStatus === "trialing" && (trialEndMs === null || trialDaysLeft > 0);
  const isPaidActive = isPublished && subStatus === "active";
  const needsSubscription = !isPaidActive && !isTrialActive;

  const handleActivate = async () => {
    if (role !== "turf_admin" || startingCheckout) return;
    setStartingCheckout(true);
    setCheckoutError(null);
    try {
      const { checkoutUrl } = await createSubscriptionCheckout(turf.id);
      if (checkoutUrl) {
        window.location.href = checkoutUrl;
      } else {
        throw new Error("Checkout URL was not returned by billing server.");
      }
    } catch (err) {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : "Unable to start subscription checkout.",
      );
      setStartingCheckout(false);
    }
  };

  return (
    <div
      aria-label="Publication and subscription status"
      className="flex flex-wrap items-center justify-between gap-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        {needsSubscription ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 border border-amber-300/80 dark:border-amber-800">
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            {turf.status === "suspended"
              ? "Suspended"
              : subStatus === "trialing"
                ? "Trial Ended"
                : "Unpublished"}
          </span>
        ) : (
          <Link
            href={`/t/${turf.slug}`}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-lime-100 dark:bg-lime-900/40 text-lime-900 dark:text-lime-200 border border-lime-300/80 dark:border-lime-800 hover:opacity-90"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Live</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </Link>
        )}

        {isTrialActive && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200">
            Free Trial {trialEndMs ? `• ${trialDaysLeft}d left` : "• 30 days"}
          </span>
        )}

        {isPaidActive && turf.subscription?.currentPeriodEnd && (
          <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
            Renews {formatPeriodEnd(turf.subscription.currentPeriodEnd)}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isPollingBilling && (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[11px] font-bold text-zinc-700 dark:text-zinc-200"
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin text-lime-600" aria-hidden="true" />
            Checking payment...
          </span>
        )}

        {(needsSubscription || isTrialActive) &&
          (role === "turf_admin" ? (
            <button
              type="button"
              onClick={() => void handleActivate()}
              disabled={startingCheckout}
              className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-zinc-900 dark:bg-[#d9f99d] text-white dark:text-zinc-950 text-[11px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 shadow-sm hover:opacity-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              {startingCheckout ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {startingCheckout
                  ? "Redirecting..."
                  : isTrialActive
                    ? "Subscribe"
                    : "Activate"}
              </span>
            </button>
          ) : needsSubscription ? (
            <span
              role="note"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[11px] font-bold text-zinc-700 dark:text-zinc-300"
            >
              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
              Ask main admin to activate
            </span>
          ) : null)}

        {needsSubscription && (
          <button
            type="button"
            onClick={() => void onRefreshStatus()}
            aria-label="Refresh subscription status"
            title="Refresh status"
            className="min-h-[36px] min-w-[36px] p-1.5 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {billingNotice && (
        <p
          role="status"
          className="w-full text-xs font-bold text-zinc-700 dark:text-zinc-300"
        >
          {billingNotice}
        </p>
      )}

      {checkoutError && (
        <p
          role="alert"
          className="w-full text-xs font-bold text-red-700 dark:text-red-300"
        >
          {checkoutError}
        </p>
      )}
    </div>
  );
}
