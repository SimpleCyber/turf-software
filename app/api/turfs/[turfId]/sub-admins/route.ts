import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import {
  assertValidRouteId,
  parseJsonBody,
  parseWithSchema,
  serializeInvite,
  serializeMember,
} from "@/app/api/_lib/helpers";
import { requireAdminAuth, requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  toErrorResponse,
} from "@/lib/server/errors";
import {
  requireTurfAdmin,
  requireTurfMember,
  sanitizeSubAdminPermissions,
} from "@/lib/server/rbac";
import {
  createSubAdminSchema,
  updateSubAdminSchema,
} from "@/lib/server/validation";
import type {
  AdminTurfSummary,
  TurfDocument,
  TurfInvite,
  TurfMember,
} from "@/types/firebase";

function isAuthUserNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const code = (error as { code?: unknown }).code;
  return code === "auth/user-not-found";
}

/**
 * GET /api/turfs/[turfId]/sub-admins
 *
 * Lists all turf members and pending email invites (`limit(50)`).
 * Accessible only to the primary `turf_admin`.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ turfId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");

    const actor = await requireTurfMember(user.uid, turfId);

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);

    const [membersSnap, invitesSnap] = await Promise.all([
      turfRef.collection("members").limit(50).get(),
      actor.role === "turf_admin"
        ? turfRef.collection("invites").limit(50).get()
        : Promise.resolve(null),
    ]);

    const rawMembers = membersSnap.docs
      .map((doc) => ({
        ...(doc.data() as TurfMember),
        uid: doc.id,
      }))
      // Hide paused sub-admins from other sub-admins; primary turf_admin still sees all.
      .filter((m) => actor.role === "turf_admin" || m.isActive !== false);

    const userRefs = rawMembers.map((m) => db.collection("users").doc(m.uid));
    const userSnaps = userRefs.length > 0 ? await db.getAll(...userRefs) : [];
    const userMap = new Map<string, { phone?: string; photoURL?: string }>();
    for (const uSnap of userSnaps) {
      if (!uSnap.exists) continue;
      const uData = uSnap.data() as { phone?: string; photoURL?: string };
      userMap.set(uSnap.id, { phone: uData.phone, photoURL: uData.photoURL });
    }

    const members = rawMembers.map((m) => {
      const profile = userMap.get(m.uid);
      const serialized = serializeMember({
        ...m,
        ...(!m.phone && profile?.phone ? { phone: profile.phone } : {}),
      });
      return profile?.photoURL
        ? { ...serialized, photoURL: profile.photoURL }
        : serialized;
    });

    const invites = invitesSnap
      ? invitesSnap.docs.map((doc) =>
          serializeInvite({ ...(doc.data() as TurfInvite), email: doc.id }),
        )
      : [];

    return NextResponse.json({ members, invites });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * POST /api/turfs/[turfId]/sub-admins
 *
 * Invites or provisions a `sub_admin` by email (`canManageSubAdmins` forced `false`).
 * - Existing Firebase Auth user -> creates `members/{uid}` + `users/{uid}/adminTurfs/{turfId}`.
 * - Unregistered user -> creates pending invite in `turfs/{turfId}/invites/{normalizedEmail}`.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ turfId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");

    await requireTurfAdmin(user.uid, turfId);

    const body = await parseJsonBody(request);
    const parsed = parseWithSchema(createSubAdminSchema, body);
    const normalizedEmail = parsed.email.trim().toLowerCase();
    const permissions = sanitizeSubAdminPermissions(parsed.permissions);

    const adminAuth = requireAdminAuth();
    let existingAuthUser: {
      uid: string;
      email?: string;
      displayName?: string;
    } | null = null;

    try {
      existingAuthUser = await adminAuth.getUserByEmail(normalizedEmail);
    } catch (error) {
      if (!isAuthUserNotFoundError(error)) {
        throw error;
      }
    }

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);

    if (existingAuthUser) {
      if (existingAuthUser.uid === user.uid) {
        throw new ForbiddenError(
          "Primary Turf Admin cannot be downgraded to sub-admin",
        );
      }

      const targetUid = existingAuthUser.uid;
      const memberRef = turfRef.collection("members").doc(targetUid);
      const inviteRef = turfRef.collection("invites").doc(normalizedEmail);
      const adminTurfRef = db
        .collection("users")
        .doc(targetUid)
        .collection("adminTurfs")
        .doc(turfId);

      const memberDoc = await db.runTransaction(async (tx) => {
        const [turfSnap, existingMemberSnap] = await Promise.all([
          tx.get(turfRef),
          tx.get(memberRef),
        ]);

        if (!turfSnap.exists) {
          throw new NotFoundError("Turf not found");
        }

        if (
          existingMemberSnap.exists &&
          (existingMemberSnap.data() as TurfMember).role === "turf_admin"
        ) {
          throw new ForbiddenError("Primary Turf Admin cannot be modified");
        }

        const turf = turfSnap.data() as TurfDocument;
        const now = Timestamp.now();

        const nextMember: TurfMember = {
          uid: targetUid,
          turfId,
          email: normalizedEmail,
          name:
            parsed.name?.trim() ||
            existingAuthUser.displayName?.trim() ||
            normalizedEmail.split("@")[0],
          ...(parsed.phone ? { phone: parsed.phone } : {}),
          role: "sub_admin",
          isActive: true,
          permissions,
          invitedBy: user.uid,
          createdAt: existingMemberSnap.exists
            ? (existingMemberSnap.data() as TurfMember).createdAt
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

        tx.set(memberRef, nextMember);
        tx.set(adminTurfRef, adminTurfDoc);
        tx.delete(inviteRef);

        return nextMember;
      });

      return NextResponse.json(
        { kind: "member", member: serializeMember(memberDoc) },
        { status: 201 },
      );
    }

    // User has not signed in yet -> create/update pending email invite.
    const inviteRef = turfRef.collection("invites").doc(normalizedEmail);
    const inviteDoc = await db.runTransaction(async (tx) => {
      const [turfSnap, existingInviteSnap] = await Promise.all([
        tx.get(turfRef),
        tx.get(inviteRef),
      ]);

      if (!turfSnap.exists) {
        throw new NotFoundError("Turf not found");
      }

      const turf = turfSnap.data() as TurfDocument;
      const now = Timestamp.now();

      const nextInvite: TurfInvite = {
        email: normalizedEmail,
        turfId,
        turfName: turf.name,
        slug: turf.slug,
        ...(parsed.name ? { name: parsed.name.trim() } : {}),
        ...(parsed.phone ? { phone: parsed.phone } : {}),
        role: "sub_admin",
        permissions,
        invitedBy: user.uid,
        status: "pending",
        createdAt: existingInviteSnap.exists
          ? (existingInviteSnap.data() as TurfInvite).createdAt
          : (now as unknown as TurfInvite["createdAt"]),
        updatedAt: now as unknown as TurfInvite["updatedAt"],
      };

      tx.set(inviteRef, nextInvite);
      return nextInvite;
    });

    return NextResponse.json(
      { kind: "invite", invite: serializeInvite(inviteDoc) },
      { status: 201 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * PATCH /api/turfs/[turfId]/sub-admins
 *
 * Updates permissions or active status for an existing `sub_admin` member or
 * pending email invite. Rejects mutating `turf_admin` with 403 Forbidden.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ turfId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");

    await requireTurfAdmin(user.uid, turfId);

    const body = await parseJsonBody(request);
    const parsed = parseWithSchema(updateSubAdminSchema, body);

    if (!parsed.targetUid && !parsed.targetEmail) {
      throw new BadRequestError(
        "Either targetUid or targetEmail must be provided",
      );
    }

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);

    if (parsed.targetUid) {
      const targetUid = assertValidRouteId(parsed.targetUid, "targetUid");
      const memberRef = turfRef.collection("members").doc(targetUid);
      const adminTurfRef = db
        .collection("users")
        .doc(targetUid)
        .collection("adminTurfs")
        .doc(turfId);

      const updatedMember = await db.runTransaction(async (tx) => {
        const [turfSnap, memberSnap] = await Promise.all([
          tx.get(turfRef),
          tx.get(memberRef),
        ]);

        if (!turfSnap.exists) {
          throw new NotFoundError("Turf not found");
        }
        if (!memberSnap.exists) {
          throw new NotFoundError("Sub-admin member not found");
        }

        const existing = memberSnap.data() as TurfMember;
        if (existing.role === "turf_admin") {
          throw new ForbiddenError("Primary Turf Admin cannot be modified");
        }

        const turf = turfSnap.data() as TurfDocument;
        const now = Timestamp.now();
        const nextPermissions = parsed.permissions
          ? sanitizeSubAdminPermissions(parsed.permissions)
          : sanitizeSubAdminPermissions(existing.permissions);
        const nextActive =
          parsed.isActive !== undefined ? parsed.isActive : existing.isActive;

        const nextMember: TurfMember = {
          ...existing,
          isActive: nextActive,
          permissions: nextPermissions,
          updatedAt: now as unknown as TurfMember["updatedAt"],
        };

        tx.set(memberRef, nextMember);
        tx.set(
          adminTurfRef,
          {
            turfId,
            turfName: turf.name,
            slug: turf.slug,
            role: "sub_admin",
            isActive: nextActive,
            turfStatus: turf.status,
            updatedAt: now,
          },
          { merge: true },
        );

        return nextMember;
      });

      return NextResponse.json({
        kind: "member",
        member: serializeMember(updatedMember),
      });
    }

    const normalizedEmail = parsed.targetEmail!.trim().toLowerCase();
    const inviteRef = turfRef.collection("invites").doc(normalizedEmail);

    const updatedInvite = await db.runTransaction(async (tx) => {
      const inviteSnap = await tx.get(inviteRef);
      if (!inviteSnap.exists) {
        throw new NotFoundError("Pending invite not found");
      }

      const existing = inviteSnap.data() as TurfInvite;
      const now = Timestamp.now();
      const nextInvite: TurfInvite = {
        ...existing,
        permissions: parsed.permissions
          ? sanitizeSubAdminPermissions(parsed.permissions)
          : sanitizeSubAdminPermissions(existing.permissions),
        updatedAt: now as unknown as TurfInvite["updatedAt"],
      };

      tx.set(inviteRef, nextInvite);
      return nextInvite;
    });

    return NextResponse.json({
      kind: "invite",
      invite: serializeInvite(updatedInvite),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * DELETE /api/turfs/[turfId]/sub-admins
 *
 * Removes a `sub_admin` member (plus `users/{uid}/adminTurfs/{turfId}`) or revokes
 * a pending invite. Rejects deleting `turf_admin` with 403 Forbidden.
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ turfId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");

    await requireTurfAdmin(user.uid, turfId);

    const { searchParams } = new URL(request.url);
    let targetUid = searchParams.get("uid")?.trim() || undefined;
    let targetEmail =
      searchParams.get("email")?.trim().toLowerCase() || undefined;

    if (!targetUid && !targetEmail) {
      try {
        const body = await parseJsonBody(request);
        if (typeof body.targetUid === "string" && body.targetUid.trim()) {
          targetUid = body.targetUid.trim();
        }
        if (typeof body.targetEmail === "string" && body.targetEmail.trim()) {
          targetEmail = body.targetEmail.trim().toLowerCase();
        }
      } catch {
        // Ignore missing/empty body when params were absent; validated below.
      }
    }

    if (!targetUid && !targetEmail) {
      throw new BadRequestError("Specify uid or email to remove");
    }

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);

    if (targetUid) {
      const cleanUid = assertValidRouteId(targetUid, "uid");
      const memberRef = turfRef.collection("members").doc(cleanUid);
      const adminTurfRef = db
        .collection("users")
        .doc(cleanUid)
        .collection("adminTurfs")
        .doc(turfId);

      await db.runTransaction(async (tx) => {
        const memberSnap = await tx.get(memberRef);
        if (!memberSnap.exists) {
          throw new NotFoundError("Sub-admin member not found");
        }
        const memberData = memberSnap.data() as TurfMember;
        if (memberData.role === "turf_admin") {
          throw new ForbiddenError("Primary Turf Admin cannot be removed");
        }
        tx.delete(memberRef);
        tx.delete(adminTurfRef);
      });

      return NextResponse.json({ removed: true, targetUid: cleanUid });
    }

    const inviteRef = turfRef.collection("invites").doc(targetEmail!);
    await db.runTransaction(async (tx) => {
      const inviteSnap = await tx.get(inviteRef);
      if (!inviteSnap.exists) {
        throw new NotFoundError("Pending invite not found");
      }
      tx.delete(inviteRef);
    });

    return NextResponse.json({ removed: true, targetEmail });
  } catch (error) {
    return toErrorResponse(error);
  }
}
