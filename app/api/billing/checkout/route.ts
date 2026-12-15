import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import {
  assertValidRouteId,
  parseJsonBody,
} from "@/app/api/_lib/helpers";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import { createDodoCheckoutSession } from "@/lib/server/dodo";
import { NotFoundError, toErrorResponse } from "@/lib/server/errors";
import { requireTurfAdmin } from "@/lib/server/rbac";
import type { TurfDocument } from "@/types/firebase";

function resolveAppOrigin(request: Request): string {
  try {
    const parsed = new URL(request.url);
    if (parsed.origin && parsed.origin !== "null") {
      return parsed.origin;
    }
  } catch {
    // Fall through to header/env fallback.
  }

  return (
    request.headers.get("origin")?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000"
  );
}

/**
 * POST /api/billing/checkout
 *
 * Creates a Dodo Payments monthly subscription checkout session for a turf.
 * Restricted strictly to the primary `turf_admin`.
 */
export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    const body = await parseJsonBody(request);
    const turfId = assertValidRouteId(
      typeof body.turfId === "string" ? body.turfId : "",
      "turfId",
    );

    await requireTurfAdmin(user.uid, turfId);

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);
    const turfSnap = await turfRef.get();

    if (!turfSnap.exists) {
      throw new NotFoundError("Turf not found");
    }

    const turf = { ...(turfSnap.data() as TurfDocument), id: turfSnap.id };
    const origin = resolveAppOrigin(request);
    const returnUrl = `${origin}/admin?turfId=${encodeURIComponent(turfId)}&billing=return`;

    const checkout = await createDodoCheckoutSession({
      turfId,
      slug: turf.slug,
      turfName: turf.name,
      ownerUid: turf.ownerUid,
      customerEmail: turf.adminDetails?.email || user.email,
      customerName: user.name || turf.name,
      returnUrl,
    });

    const now = Timestamp.now();
    const currentSubStatus = turf.subscription?.status ?? "inactive";

    await turfRef.update({
      "subscription.lastCheckoutSessionId": checkout.sessionId,
      // Preserve an active 30-day free trial if checkout is started early
      "subscription.status":
        currentSubStatus === "inactive" ? "pending" : currentSubStatus,
      "subscription.updatedAt": now,
      updatedAt: now,
    });

    return NextResponse.json({
      checkoutUrl: checkout.checkoutUrl,
      sessionId: checkout.sessionId,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
