import { apiGet, apiPost } from "@/services/apiClient";
import type { SubscriptionStatus, TurfStatus } from "@/types/firebase";

export interface CheckoutSessionResponse {
  checkoutUrl: string;
  sessionId: string;
}

export interface BillingStatusResponse {
  turfId: string;
  turfStatus: TurfStatus;
  subscriptionStatus: SubscriptionStatus;
  currentPeriodEnd: number | null;
  lastPaymentStatus: "succeeded" | "failed" | null;
}

/**
 * Initiates a monthly Dodo Payments subscription checkout session for `turfId`
 * (`turf_admin` only).
 */
export async function createSubscriptionCheckout(
  turfId: string,
): Promise<CheckoutSessionResponse> {
  return apiPost<CheckoutSessionResponse>(
    "/api/billing/checkout",
    { turfId },
    { requireAuth: true },
  );
}

/**
 * Polls/reads current turf subscription and publication status
 * (supports post-checkout return reconciliation on `/admin?turfId=...&billing=return`).
 */
export async function getBillingStatus(
  turfId: string,
): Promise<BillingStatusResponse> {
  const params = new URLSearchParams({ turfId });
  return apiGet<BillingStatusResponse>(
    `/api/billing/status?${params.toString()}`,
    { requireAuth: true },
  );
}
