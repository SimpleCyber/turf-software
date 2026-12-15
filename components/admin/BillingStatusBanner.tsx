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
  const needsSubscription = !isPublished || subStatus !== "active";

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
    <section
      aria-label="Publication and subscription status"
      className={`rounded-[24px] p-4 sm:p-5 border shadow-sm transition-colors ${
        needsSubscription
          ? "bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800"
          : "bg-lime-50 dark:bg-lime-950/20 border-lime-300 dark:border-lime-800"
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              needsSubscription
                ? "bg-amber-200/70 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200"
                : "bg-lime-200/80 dark:bg-lime-900/50 text-lime-900 dark:text-lime-200"
            }`}
          >
            {needsSubscription ? (
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-black text-zinc-900 dark:text-white truncate">
                {turf.name}
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase ${
                  isPublished
                    ? "bg-lime-200 dark:bg-lime-900/60 text-lime-950 dark:text-lime-200"
                    : "bg-amber-200 dark:bg-amber-900/60 text-amber-950 dark:text-amber-200"
                }`}
              >
                {turf.status}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase bg-white/80 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700">
                Sub: {subStatus}
              </span>
            </div>

            {needsSubscription ? (
              <p className="text-xs font-medium text-amber-950 dark:text-amber-200 leading-relaxed">
                {turf.status === "suspended"
                  ? "This turf is suspended because its monthly subscription is inactive. Renew your subscription to restore public bookings."
                  : "Your turf is saved as unpublished. Activate your monthly Dodo Payments subscription to publish your booking link and accept player bookings."}
              </p>
            ) : (
              <p className="text-xs font-medium text-lime-950 dark:text-lime-200">
                Live at{" "}
                <Link
                  href={`/t/${turf.slug}`}
                  className="font-mono font-black underline underline-offset-2 inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700 rounded"
                >
                  /t/{turf.slug}
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </Link>
                {turf.subscription?.currentPeriodEnd
                  ? ` • Renews ${formatPeriodEnd(turf.subscription.currentPeriodEnd)}`
                  : ""}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isPollingBilling && (
            <div
              role="status"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-bold text-zinc-800 dark:text-zinc-200"
            >
              <Loader2 className="w-4 h-4 animate-spin text-lime-600" aria-hidden="true" />
              <span>Checking payment status...</span>
            </div>
          )}

          {needsSubscription &&
            (role === "turf_admin" ? (
              <button
                type="button"
                onClick={() => void handleActivate()}
                disabled={startingCheckout}
                className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-zinc-900 dark:bg-[#d9f99d] text-white dark:text-zinc-950 text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 shadow-md hover:opacity-95 active:scale-[0.98] transition-all disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              >
                {startingCheckout ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Redirecting...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" aria-hidden="true" />
                    <span>Activate Monthly Subscription</span>
                  </>
                )}
              </button>
            ) : (
              <div
                role="note"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/90 dark:bg-zinc-900 border border-amber-300 dark:border-amber-700 text-xs font-bold text-amber-900 dark:text-amber-200"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Ask the main Turf Admin to activate the subscription.</span>
              </div>
            ))}

          {needsSubscription && (
            <button
              type="button"
              onClick={() => void onRefreshStatus()}
              aria-label="Refresh subscription status"
              className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-bold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          )}
        </div>
      </div>

      {billingNotice && (
        <p
          role="status"
          className="mt-3 text-xs font-bold text-zinc-800 dark:text-zinc-200 bg-white/80 dark:bg-zinc-900/80 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700"
        >
          {billingNotice}
        </p>
      )}

      {checkoutError && (
        <p
          role="alert"
          className="mt-3 text-xs font-bold text-red-800 dark:text-red-200 bg-red-100/80 dark:bg-red-900/40 px-3.5 py-2 rounded-xl border border-red-300 dark:border-red-800"
        >
          {checkoutError}
        </p>
      )}
    </section>
  );
}
