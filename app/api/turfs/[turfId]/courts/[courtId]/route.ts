import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import {
  assertValidRouteId,
  parseJsonBody,
  parseWithSchema,
  serializeCourt,
} from "@/app/api/_lib/helpers";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import { NotFoundError, toErrorResponse } from "@/lib/server/errors";
import { requireTurfPermission } from "@/lib/server/rbac";
import { updateCourtSchema } from "@/lib/server/validation";
import type { Court } from "@/types/firebase";

/**
 * PATCH /api/turfs/[turfId]/courts/[courtId]
 *
 * Updates a tenant court and keeps `conflictingCourtIds` symmetric across
 * sibling courts inside `turfs/{turfId}/courts` (`limit(50)`).
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ turfId: string; courtId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId, courtId: rawCourtId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");
    const courtId = assertValidRouteId(rawCourtId, "courtId");

    await requireTurfPermission(user.uid, turfId, "canManageCourts");

    const body = await parseJsonBody(request);
    const parsed = parseWithSchema(updateCourtSchema, body);

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);
    const courtsCol = turfRef.collection("courts");
    const targetRef = courtsCol.doc(courtId);

    const updatedCourt = await db.runTransaction(async (tx) => {
      const courtsSnap = await tx.get(courtsCol.limit(50));
      const existingCourts = new Map<string, Court>();
      for (const doc of courtsSnap.docs) {
        existingCourts.set(doc.id, { ...(doc.data() as Court), id: doc.id });
      }

      const current = existingCourts.get(courtId);
      if (!current) {
        throw new NotFoundError("Court not found");
      }

      const now = Timestamp.now();
      const next: Court = {
        ...current,
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.type !== undefined ? { type: parsed.type } : {}),
        ...(parsed.allowedSports !== undefined
          ? { allowedSports: parsed.allowedSports }
          : {}),
        ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
        ...(parsed.pricePerHour !== undefined
          ? { pricePerHour: parsed.pricePerHour }
          : {}),
        ...(parsed.sportPrices !== undefined
          ? { sportPrices: parsed.sportPrices }
          : {}),
        ...(parsed.displayOrder !== undefined
          ? { displayOrder: parsed.displayOrder }
          : {}),
        updatedAt: now as unknown as Court["updatedAt"],
      };

      if (parsed.conflictingCourtIds !== undefined) {
        const prevConflicts = current.conflictingCourtIds ?? [];
        const nextConflicts = Array.from(
          new Set(
            parsed.conflictingCourtIds.filter(
              (id) => id !== courtId && existingCourts.has(id),
            ),
          ),
        );
        next.conflictingCourtIds = nextConflicts;

        const added = nextConflicts.filter((id) => !prevConflicts.includes(id));
        const removed = prevConflicts.filter(
          (id) => !nextConflicts.includes(id),
        );

        for (const siblingId of added) {
          const sibling = existingCourts.get(siblingId);
          if (!sibling) continue;
          const siblingList = sibling.conflictingCourtIds ?? [];
          if (!siblingList.includes(courtId)) {
            tx.update(courtsCol.doc(siblingId), {
              conflictingCourtIds: [...siblingList, courtId],
              updatedAt: now,
            });
          }
        }

        for (const siblingId of removed) {
          const sibling = existingCourts.get(siblingId);
          if (!sibling) continue;
          const siblingList = sibling.conflictingCourtIds ?? [];
          if (siblingList.includes(courtId)) {
            tx.update(courtsCol.doc(siblingId), {
              conflictingCourtIds: siblingList.filter((id) => id !== courtId),
              updatedAt: now,
            });
          }
        }
      }

      tx.set(targetRef, next);
      return next;
    });

    return NextResponse.json({ court: serializeCourt(updatedCourt) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * DELETE /api/turfs/[turfId]/courts/[courtId]
 *
 * Removes a court from `turfs/{turfId}/courts`, strips dangling symmetric
 * conflict references from sibling courts, and updates `turfs/{turfId}.courtCount`.
 */
export async function DELETE(
  request: Request,
  context: { params: Promise<{ turfId: string; courtId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId, courtId: rawCourtId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");
    const courtId = assertValidRouteId(rawCourtId, "courtId");

    await requireTurfPermission(user.uid, turfId, "canManageCourts");

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);
    const courtsCol = turfRef.collection("courts");
    const targetRef = courtsCol.doc(courtId);

    await db.runTransaction(async (tx) => {
      const [turfSnap, courtsSnap] = await Promise.all([
        tx.get(turfRef),
        tx.get(courtsCol.limit(50)),
      ]);

      if (!turfSnap.exists) {
        throw new NotFoundError("Turf not found");
      }

      const targetDoc = courtsSnap.docs.find((d) => d.id === courtId);
      if (!targetDoc) {
        throw new NotFoundError("Court not found");
      }

      const now = Timestamp.now();

      for (const doc of courtsSnap.docs) {
        if (doc.id === courtId) continue;
        const sibling = doc.data() as Court;
        const conflicts = sibling.conflictingCourtIds ?? [];
        if (conflicts.includes(courtId)) {
          tx.update(courtsCol.doc(doc.id), {
            conflictingCourtIds: conflicts.filter((id) => id !== courtId),
            updatedAt: now,
          });
        }
      }

      tx.delete(targetRef);
      tx.update(turfRef, {
        courtCount: Math.max(0, courtsSnap.size - 1),
        updatedAt: now,
      });
    });

    return NextResponse.json({ deleted: true, courtId });
  } catch (error) {
    return toErrorResponse(error);
  }
}
