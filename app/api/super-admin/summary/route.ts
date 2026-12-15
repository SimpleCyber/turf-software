import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import { toErrorResponse } from "@/lib/server/errors";
import { requireSuperAdmin } from "@/lib/server/rbac";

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
 * GET /api/super-admin/summary
 *
 * Strictly read-only platform summary counts computed via Firestore `.count()`
 * aggregations (zero full-collection document downloads).
 */
export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    requireSuperAdmin(user);

    const db = requireAdminDb();
    const turfsCol = db.collection("turfs");
    const usersCol = db.collection("users");
    const nowTs = Timestamp.now();

    const [
      totalSnap,
      publishedSnap,
      unpublishedSnap,
      suspendedSnap,
      activeSubSnap,
      activeTrialSnap,
      totalUsersSnap,
    ] = await Promise.all([
      turfsCol.count().get(),
      turfsCol.where("status", "==", "published").count().get(),
      turfsCol.where("status", "==", "unpublished").count().get(),
      turfsCol.where("status", "==", "suspended").count().get(),
      turfsCol.where("subscription.status", "==", "active").count().get(),
      turfsCol.where("subscription.trialEndsAt", ">", nowTs).count().get(),
      usersCol.count().get(),
    ]);

    return NextResponse.json({
      totalTurfs: totalSnap.data().count,
      publishedTurfs: publishedSnap.data().count,
      unpublishedTurfs: unpublishedSnap.data().count,
      suspendedTurfs: suspendedSnap.data().count,
      activeSubscriptions: activeSubSnap.data().count,
      activeTrials: activeTrialSnap.data().count,
      totalUsers: totalUsersSnap.data().count,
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
