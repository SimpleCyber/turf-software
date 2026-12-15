import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { requireAdminDb } from "@/lib/firebase-admin";
import { verifyDodoWebhook } from "@/lib/server/dodo";
import { toErrorResponse } from "@/lib/server/errors";
import type {
  DodoWebhookEvent,
  SubscriptionStatus,
  TurfDocument,
  TurfStatus,
} from "@/types/firebase";

const DEACTIVATING_EVENTS: Record<string, SubscriptionStatus> = {
  "subscription.on_hold": "on_hold",
  "subscription.failed": "failed",
  "subscription.expired": "expired",
  "subscription.cancelled": "cancelled",
};

function parseTimestampValue(value: unknown): Timestamp | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    const ms = value < 1_000_000_000_000 ? value * 1000 : value;
    return Timestamp.fromMillis(ms);
  }
  if (typeof value === "string" && value.trim()) {
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) {
      const ms = numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
      return Timestamp.fromMillis(ms);
    }
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) {
      return Timestamp.fromMillis(parsed);
    }
  }
  return undefined;
}

function readStringField(
  obj: Record<string, unknown> | undefined,
  ...keys: string[]
): string | undefined {
  if (!obj) return undefined;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return undefined;
}

/**
 * POST /api/webhooks/dodo
 *
 * Verifies raw request signature via `standardwebhooks` (401 on invalid/missing),
 * then atomically enforces webhook-id idempotency, out-of-order timestamp guard,
 * and turf publication/unpublication transitions inside `adminDb.runTransaction`.
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const verified = verifyDodoWebhook(rawBody, request.headers);

    const eventType = verified.event.type ?? "";
    const data = (verified.event.data ?? {}) as Record<string, unknown>;
    const metadata = (data.metadata ?? {}) as Record<string, unknown>;
    const customerObj = (data.customer ?? {}) as Record<string, unknown>;

    const metaTurfId = readStringField(metadata, "turfId");
    const subscriptionId = readStringField(
      data,
      "subscription_id",
      "subscriptionId",
    );
    const customerId =
      readStringField(customerObj, "customer_id", "customerId") ??
      readStringField(data, "customer_id", "customerId");

    const currentPeriodEnd = parseTimestampValue(
      data.next_billing_date ??
        data.current_period_end ??
        data.expires_at ??
        data.currentPeriodEnd,
    );

    const db = requireAdminDb();
    const webhookRef = db
      .collection("dodoWebhookEvents")
      .doc(verified.webhookId);

    const outcome = await db.runTransaction(async (tx) => {
      const existingEventSnap = await tx.get(webhookRef);
      if (existingEventSnap.exists) {
        return { duplicate: true };
      }

      let turfSnap: FirebaseFirestore.DocumentSnapshot | null = null;
      if (metaTurfId) {
        turfSnap = await tx.get(db.collection("turfs").doc(metaTurfId));
      } else if (subscriptionId) {
        const subQuery = await tx.get(
          db
            .collection("turfs")
            .where("subscription.subscriptionId", "==", subscriptionId)
            .limit(1),
        );
        turfSnap = subQuery.docs[0] ?? null;
      }

      const now = Timestamp.now();

      if (!turfSnap || !turfSnap.exists) {
        const ignoredEvent: DodoWebhookEvent = {
          webhookId: verified.webhookId,
          eventType,
          ...(metaTurfId ? { turfId: metaTurfId } : {}),
          ...(subscriptionId ? { subscriptionId } : {}),
          receivedAt: now as unknown as DodoWebhookEvent["receivedAt"],
          processedAt: now as unknown as DodoWebhookEvent["processedAt"],
          status: "ignored",
        };
        tx.set(webhookRef, ignoredEvent);
        return { received: true, ignored: "turf_not_found" };
      }

      const turf = { ...(turfSnap.data() as TurfDocument), id: turfSnap.id };
      const membersSnap = await tx.get(
        turfSnap.ref.collection("members").limit(50),
      );

      const lastEventTimestamp = turf.subscription?.lastEventTimestamp ?? 0;
      if (verified.eventTimestampMs < lastEventTimestamp) {
        const staleEvent: DodoWebhookEvent = {
          webhookId: verified.webhookId,
          eventType,
          turfId: turf.id,
          ...(subscriptionId ? { subscriptionId } : {}),
          receivedAt: now as unknown as DodoWebhookEvent["receivedAt"],
          processedAt: now as unknown as DodoWebhookEvent["processedAt"],
          status: "ignored",
        };
        tx.set(webhookRef, staleEvent);
        return { received: true, ignored: "stale" };
      }

      let nextTurfStatus: TurfStatus = turf.status;
      let nextSubStatus: SubscriptionStatus =
        turf.subscription?.status ?? "inactive";
      let nextLastPaymentStatus = turf.subscription?.lastPaymentStatus;
      let nextPublishedAt = turf.publishedAt;

      if (eventType === "subscription.active") {
        nextSubStatus = "active";
        nextTurfStatus = "published";
        nextPublishedAt =
          turf.publishedAt ?? (now as unknown as TurfDocument["publishedAt"]);
      } else if (eventType === "subscription.renewed") {
        nextSubStatus = "active";
        nextTurfStatus = "published";
        nextPublishedAt =
          turf.publishedAt ?? (now as unknown as TurfDocument["publishedAt"]);
      } else if (eventType in DEACTIVATING_EVENTS) {
        nextSubStatus = DEACTIVATING_EVENTS[eventType];
        nextTurfStatus = "unpublished";
      } else if (eventType === "payment.succeeded") {
        nextLastPaymentStatus = "succeeded";
      } else if (eventType === "payment.failed") {
        nextLastPaymentStatus = "failed";
      }

      const nextSubscription: TurfDocument["subscription"] = {
        ...turf.subscription,
        provider: "dodo",
        status: nextSubStatus,
        productId:
          turf.subscription?.productId ||
          process.env.DODO_PAYMENTS_PRODUCT_ID?.trim() ||
          "",
        ...(subscriptionId ? { subscriptionId } : {}),
        ...(customerId ? { customerId } : {}),
        ...(currentPeriodEnd
          ? {
              currentPeriodEnd:
                currentPeriodEnd as unknown as TurfDocument["subscription"]["currentPeriodEnd"],
            }
          : {}),
        ...(nextLastPaymentStatus
          ? { lastPaymentStatus: nextLastPaymentStatus }
          : {}),
        lastEventTimestamp: verified.eventTimestampMs,
        updatedAt: now as unknown as TurfDocument["subscription"]["updatedAt"],
      };

      const turfUpdates: Record<string, unknown> = {
        status: nextTurfStatus,
        subscription: nextSubscription,
        updatedAt: now,
      };
      if (nextPublishedAt) {
        turfUpdates.publishedAt = nextPublishedAt;
      }

      tx.update(turfSnap.ref, turfUpdates);

      if (turf.slug) {
        tx.set(
          db.collection("turfSlugs").doc(turf.slug),
          {
            status: nextTurfStatus,
            updatedAt: now,
          },
          { merge: true },
        );
      }

      for (const memberDoc of membersSnap.docs) {
        const adminTurfRef = db
          .collection("users")
          .doc(memberDoc.id)
          .collection("adminTurfs")
          .doc(turf.id);
        tx.set(
          adminTurfRef,
          {
            turfStatus: nextTurfStatus,
            updatedAt: now,
          },
          { merge: true },
        );
      }

      const processedEvent: DodoWebhookEvent = {
        webhookId: verified.webhookId,
        eventType,
        turfId: turf.id,
        ...(subscriptionId ? { subscriptionId } : {}),
        receivedAt: now as unknown as DodoWebhookEvent["receivedAt"],
        processedAt: now as unknown as DodoWebhookEvent["processedAt"],
        status: "processed",
      };
      tx.set(webhookRef, processedEvent);

      return { received: true, turfId: turf.id, status: nextTurfStatus };
    });

    return NextResponse.json(outcome);
  } catch (error) {
    return toErrorResponse(error);
  }
}
