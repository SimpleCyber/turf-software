import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import { toErrorResponse } from "@/lib/server/errors";
import { sanitizeSubAdminPermissions } from "@/lib/server/rbac";
import type {
  AdminTurfSummary,
  TurfDocument,
  TurfInvite,
  TurfMember,
} from "@/types/firebase";

/**
 * POST /api/auth/claim-invites
 *
 * Claims pending sub-admin invites matching the caller's verified email
 * (`emailVerified === true`) and atomically converts each into
 * `turfs/{turfId}/members/{uid}` + `users/{uid}/adminTurfs/{turfId}`.
 */
export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);

    if (!user.emailVerified || !user.email) {
      return NextResponse.json({ claimedTurfIds: [] });
    }

    const db = requireAdminDb();
    const invitesSnap = await db
      .collectionGroup("invites")
      .where("email", "==", user.email)
      .where("status", "==", "pending")
      .limit(20)
      .get();

    if (invitesSnap.empty) {
      return NextResponse.json({ claimedTurfIds: [] });
    }

    const claimedTurfIds: string[] = [];

    for (const inviteDoc of invitesSnap.docs) {
      const inviteData = inviteDoc.data() as TurfInvite;
      const turfId =
        inviteData.turfId || inviteDoc.ref.parent.parent?.id || "";
      if (!turfId) continue;

      const turfRef = db.collection("turfs").doc(turfId);
      const memberRef = turfRef.collection("members").doc(user.uid);
      const adminTurfRef = db
        .collection("users")
        .doc(user.uid)
        .collection("adminTurfs")
        .doc(turfId);

      const claimed = await db.runTransaction(async (tx) => {
        const [freshInviteSnap, turfSnap, memberSnap] = await Promise.all([
          tx.get(inviteDoc.ref),
          tx.get(turfRef),
          tx.get(memberRef),
        ]);

        if (!freshInviteSnap.exists) {
          return false;
        }

        const freshInvite = freshInviteSnap.data() as TurfInvite;
        if (
          freshInvite.email !== user.email ||
          freshInvite.status !== "pending"
        ) {
          return false;
        }

        if (!turfSnap.exists) {
          tx.delete(inviteDoc.ref);
          return false;
        }

        if (
          memberSnap.exists &&
          (memberSnap.data() as TurfMember).role === "turf_admin"
        ) {
          tx.delete(inviteDoc.ref);
          return false;
        }

        const turf = turfSnap.data() as TurfDocument;
        const now = Timestamp.now();

        const memberDoc: TurfMember = {
          uid: user.uid,
          turfId,
          email: user.email,
          name:
            freshInvite.name?.trim() ||
            user.name ||
            user.email.split("@")[0],
          ...(freshInvite.phone ? { phone: freshInvite.phone } : {}),
          role: "sub_admin",
          isActive: true,
          permissions: sanitizeSubAdminPermissions(freshInvite.permissions),
          invitedBy: freshInvite.invitedBy,
          createdAt: memberSnap.exists
            ? (memberSnap.data() as TurfMember).createdAt
            : (now as unknown as TurfMember["createdAt"]),
          updatedAt: now as unknown as TurfMember["updatedAt"],
        };

        const adminTurfDoc: AdminTurfSummary = {
          turfId,
          turfName: turf.name,
          slug: turf.slug,
          role: "sub_admin",
          isActive: true,
          turfStatus: turf.status,
          updatedAt: now as unknown as AdminTurfSummary["updatedAt"],
        };

        tx.set(memberRef, memberDoc);
        tx.set(adminTurfRef, adminTurfDoc);
        tx.delete(inviteDoc.ref);
        return true;
      });

      if (claimed) {
        claimedTurfIds.push(turfId);
      }
    }

    return NextResponse.json({ claimedTurfIds });
  } catch (error) {
    return toErrorResponse(error);
  }
}
