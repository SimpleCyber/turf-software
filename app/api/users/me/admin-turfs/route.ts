import { NextResponse } from "next/server";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import { toErrorResponse } from "@/lib/server/errors";
import {
  ALL_TURF_ADMIN_PERMISSIONS,
  sanitizeSubAdminPermissions,
} from "@/lib/server/rbac";
import { timestampToMillis } from "@/lib/server/turf-queries";
import type { TurfDocument, TurfMember } from "@/types/firebase";

/**
 * GET /api/users/me/admin-turfs
 *
 * Returns bounded list (`limit(20)`) of turfs administered by the signed-in user,
 * enriched with authoritative live `turfStatus`, `subscriptionStatus`, `role`, and `permissions`.
 */
export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    const db = requireAdminDb();

    const adminTurfsSnap = await db
      .collection("users")
      .doc(user.uid)
      .collection("adminTurfs")
      .limit(20)
      .get();

    if (adminTurfsSnap.empty) {
      return NextResponse.json({ turfs: [] });
    }

    const turfIds = adminTurfsSnap.docs.map((doc) => doc.id);
    const turfRefs = turfIds.map((id) => db.collection("turfs").doc(id));
    const memberRefs = turfIds.map((id) =>
      db.collection("turfs").doc(id).collection("members").doc(user.uid),
    );

    const snaps = await db.getAll(...turfRefs, ...memberRefs);
    const turfSnaps = snaps.slice(0, turfIds.length);
    const memberSnaps = snaps.slice(turfIds.length);

    const turfs = [];
    for (let i = 0; i < turfIds.length; i += 1) {
      const turfSnap = turfSnaps[i];
      const memberSnap = memberSnaps[i];

      if (!turfSnap?.exists || !memberSnap?.exists) {
        continue;
      }

      const turf = { ...(turfSnap.data() as TurfDocument), id: turfSnap.id };
      const member = memberSnap.data() as TurfMember;

      if (member.isActive !== true) {
        continue;
      }

      const permissions =
        member.role === "turf_admin"
          ? { ...ALL_TURF_ADMIN_PERMISSIONS }
          : sanitizeSubAdminPermissions(member.permissions);

      turfs.push({
        turfId: turf.id,
        turfName: turf.name,
        slug: turf.slug,
        turfStatus: turf.status,
        subscriptionStatus: turf.subscription?.status ?? "inactive",
        role: member.role,
        isActive: member.isActive,
        permissions,
        updatedAt: timestampToMillis(turf.updatedAt),
      });
    }

    return NextResponse.json({ turfs });
  } catch (error) {
    return toErrorResponse(error);
  }
}
