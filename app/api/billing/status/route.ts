import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { assertValidRouteId } from "@/app/api/_lib/helpers";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import {
  retrieveDodoCheckoutSession,
  retrieveDodoSubscription,
} from "@/lib/server/dodo";
import { NotFoundError, toErrorResponse } from "@/lib/server/errors";
import { requireTurfMember } from "@/lib/server/rbac";
import { timestampToMillis } from "@/lib/server/turf-queries";
import type { TurfDocument } from "@/types/firebase";

/**
 * GET /api/billing/status?turfId=...
 *
 * Returns live subscription status for a turf member and reconciles pending
 * checkout sessions / subscriptions on post-checkout return.
 */
export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const turfId = assertValidRouteId(
      searchParams.get("turfId") ?? "",
      "turfId",
    );

    await requireTurfMember(user.uid, turfId);

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);
    const turfSnap = await turfRef.get();

    if (!turfSnap.exists) {
      throw new NotFoundError("Turf not found");
    }

    let turf = { ...(turfSnap.data() as TurfDocument), id: turfSnap.id };

    if (turf.subscription?.status === "pending") {
      try {
        if (turf.subscription.lastCheckoutSessionId) {
          const session = await retrieveDodoCheckoutSession(
            turf.subscription.lastCheckoutSessionId,
          );
          if (
            session.payment_status === "succeeded" ||
            session.payment_status === "failed"
          ) {
            const now = Timestamp.now();
            await turfRef.update({
              "subscription.lastPaymentStatus": session.payment_status,
              "subscription.updatedAt": now,
              updatedAt: now,
            });
            turf = {
              ...turf,
              subscription: {
                ...turf.subscription,
                lastPaymentStatus: session.payment_status,
              },
            };
          }
        }

        if (turf.subscription.subscriptionId) {
          const sub = await retrieveDodoSubscription(
            turf.subscription.subscriptionId,
          );
          if (sub.status === "active") {
            const now = Timestamp.now();
            const parsedNextBilling = sub.next_billing_date
              ? Date.parse(sub.next_billing_date)
              : Number.NaN;
            const currentPeriodEnd = Number.isFinite(parsedNextBilling)
              ? Timestamp.fromMillis(parsedNextBilling)
              : turf.subscription.currentPeriodEnd;

            await db.runTransaction(async (tx) => {
              const [freshSnap, membersSnap] = await Promise.all([
                tx.get(turfRef),
                tx.get(
                  turfRef
                    .collection("members")
                    .where("isActive", "==", true)
                    .limit(50),
                ),
              ]);

              if (!freshSnap.exists) {
                return;
              }

              const freshTurf = {
                ...(freshSnap.data() as TurfDocument),
                id: freshSnap.id,
              };
              const nextTurfStatus = "published" as const;

              tx.update(turfRef, {
                status: nextTurfStatus,
                publishedAt: freshTurf.publishedAt ?? now,
                "subscription.status": "active",
                ...(currentPeriodEnd
                  ? { "subscription.currentPeriodEnd": currentPeriodEnd }
                  : {}),
                "subscription.updatedAt": now,
                updatedAt: now,
              });

              if (freshTurf.slug) {
                tx.set(
                  db.collection("turfSlugs").doc(freshTurf.slug),
                  { status: nextTurfStatus, updatedAt: now },
                  { merge: true },
                );
              }

              for (const memberDoc of membersSnap.docs) {
                const adminTurfRef = db
                  .collection("users")
                  .doc(memberDoc.id)
                  .collection("adminTurfs")
                  .doc(turfId);
                tx.set(
                  adminTurfRef,
                  {
                    turfStatus: nextTurfStatus,
                    updatedAt: now,
                  },
                  { merge: true },
                );
              }
            });

            turf = {
              ...turf,
              status: "published",
              subscription: {
                ...turf.subscription,
                status: "active",
                ...(currentPeriodEnd
                  ? {
                      currentPeriodEnd:
                        currentPeriodEnd as unknown as TurfDocument["subscription"]["currentPeriodEnd"],
                    }
                  : {}),
              },
            };
          }
        }
      } catch {
        // Non-fatal reconciliation error; webhook remains authoritative.
      }
    }

    return NextResponse.json({
      turfId: turf.id,
      turfStatus: turf.status,
      subscriptionStatus: turf.subscription?.status ?? "inactive",
      currentPeriodEnd: turf.subscription?.currentPeriodEnd
        ? timestampToMillis(turf.subscription.currentPeriodEnd)
        : null,
      lastPaymentStatus: turf.subscription?.lastPaymentStatus ?? null,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
