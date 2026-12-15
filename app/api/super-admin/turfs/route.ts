import { NextResponse } from "next/server";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import { BadRequestError, toErrorResponse } from "@/lib/server/errors";
import { requireSuperAdmin } from "@/lib/server/rbac";
import {
  clampPageSize,
  DEFAULT_ADMIN_PAGE_SIZE,
  timestampToMillis,
} from "@/lib/server/turf-queries";
import type {
  SuperAdminTurfSummary,
  TurfDocument,
  TurfStatus,
} from "@/types/firebase";

const VALID_TURF_STATUSES = new Set<TurfStatus>([
  "published",
  "unpublished",
  "suspended",
]);

function methodNotAllowed() {
  return NextResponse.json(
    {
      error: "Method not allowed. Super Admin is strictly read-only.",
      code: "METHOD_NOT_ALLOWED",
    },
    { status: 405, headers: { Allow: "GET" } },
  );
}

/**
 * GET /api/super-admin/turfs?limit=25&cursor=...&status=...
 *
 * Strictly read-only, bounded paginated platform turf inspector for Super Admin.
 */
export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    requireSuperAdmin(user);

    const { searchParams } = new URL(request.url);
    const pageSize = clampPageSize(
      searchParams.get("limit"),
      DEFAULT_ADMIN_PAGE_SIZE,
    );
    const cursor = searchParams.get("cursor")?.trim() || null;
    const rawStatus = searchParams.get("status")?.trim() || null;

    if (rawStatus && !VALID_TURF_STATUSES.has(rawStatus as TurfStatus)) {
      throw new BadRequestError("Invalid turf status filter");
    }

    const db = requireAdminDb();
    let query = rawStatus
      ? db
          .collection("turfs")
          .where("status", "==", rawStatus)
          .orderBy("createdAt", "desc")
          .limit(pageSize + 1)
      : db
          .collection("turfs")
          .orderBy("createdAt", "desc")
          .limit(pageSize + 1);

    if (cursor) {
      const cursorSnap = await db.collection("turfs").doc(cursor).get();
      if (cursorSnap.exists) {
        query = query.startAfter(cursorSnap);
      }
    }

    const snap = await query.get();
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

    const turfs: SuperAdminTurfSummary[] = pageDocs.map((doc) => {
      const turf = doc.data() as TurfDocument;
      return {
        id: doc.id,
        name: turf.name,
        slug: turf.slug,
        city: turf.location?.city ?? "",
        state: turf.location?.state ?? "",
        address: turf.location?.address ?? "",
        courtCount: turf.courtCount ?? 0,
        status: turf.status,
        subscriptionStatus: turf.subscription?.status ?? "inactive",
        currentPeriodEnd: turf.subscription?.currentPeriodEnd
          ? timestampToMillis(turf.subscription.currentPeriodEnd)
          : null,
        trialEndsAt: turf.subscription?.trialEndsAt
          ? timestampToMillis(turf.subscription.trialEndsAt)
          : null,
        dodoSubscriptionId: turf.subscription?.subscriptionId ?? null,
        dodoCustomerId: turf.subscription?.customerId ?? null,
        ownerEmail: turf.adminDetails?.email ?? "",
        ownerPhone: turf.adminDetails?.phone ?? "",
        upiId: turf.paymentConfig?.upiId ?? "",
        advancePaymentAmount: turf.paymentConfig?.advancePaymentAmount ?? 0,
        availableSports: turf.availableSports ?? [],
        facilities: turf.facilities ?? [],
        openHour: turf.operatingHours?.openHour,
        closeHour: turf.operatingHours?.closeHour,
        timezone: turf.timezone ?? "Asia/Kolkata",
        createdAt: timestampToMillis(turf.createdAt),
      };
    });

    return NextResponse.json({
      turfs,
      nextCursor: hasMore ? pageDocs[pageDocs.length - 1].id : null,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST() {
  return methodNotAllowed();
}

export async function PUT() {
  return methodNotAllowed();
}

export async function PATCH() {
  return methodNotAllowed();
}

export async function DELETE() {
  return methodNotAllowed();
}
