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
import {
  BadRequestError,
  NotFoundError,
  toErrorResponse,
} from "@/lib/server/errors";
import { requireTurfMember, requireTurfPermission } from "@/lib/server/rbac";
import { createCourtSchema } from "@/lib/server/validation";
import type { Court } from "@/types/firebase";

/**
 * GET /api/turfs/[turfId]/courts
 *
 * Returns bounded list (`limit(50)`) of courts for an active turf member.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ turfId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");

    await requireTurfMember(user.uid, turfId);

    const db = requireAdminDb();
    const snap = await db
      .collection("turfs")
      .doc(turfId)
      .collection("courts")
      .orderBy("displayOrder", "asc")
      .limit(50)
      .get();

    const courts = snap.docs.map((doc) =>
      serializeCourt({ ...(doc.data() as Court), id: doc.id }),
    );

    return NextResponse.json({ courts });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * POST /api/turfs/[turfId]/courts
 *
 * Creates a new court inside `turfs/{turfId}/courts`, maintains symmetric
 * `conflictingCourtIds` within the tenant (`limit(50)`), and syncs `courtCount`.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ turfId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");

    await requireTurfPermission(user.uid, turfId, "canManageCourts");

    const body = await parseJsonBody(request);
    const parsed = parseWithSchema(createCourtSchema, body);

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);
    const courtsCol = turfRef.collection("courts");
    const newCourtRef = courtsCol.doc();

    const createdCourt = await db.runTransaction(async (tx) => {
      const [turfSnap, courtsSnap] = await Promise.all([
        tx.get(turfRef),
        tx.get(courtsCol.limit(50)),
      ]);

      if (!turfSnap.exists) {
        throw new NotFoundError("Turf not found");
      }

      if (courtsSnap.size >= 50) {
        throw new BadRequestError(
          "Maximum of 50 courts per turf reached",
          "COURT_LIMIT_REACHED",
        );
      }

      const existingCourts = new Map<string, Court>();
      for (const doc of courtsSnap.docs) {
        existingCourts.set(doc.id, { ...(doc.data() as Court), id: doc.id });
      }

      // Only retain valid sibling court IDs inside this exact turf.
      const validConflicts = Array.from(
        new Set(
          (parsed.conflictingCourtIds ?? []).filter(
            (id) => id !== newCourtRef.id && existingCourts.has(id),
          ),
        ),
      );

      const maxOrder = Array.from(existingCourts.values()).reduce(
        (max, c) => Math.max(max, c.displayOrder ?? 0),
        0,
      );

      const now = Timestamp.now();
      const courtDoc: Court = {
        id: newCourtRef.id,
        turfId,
        name: parsed.name,
        type: parsed.type,
        allowedSports: parsed.allowedSports,
        isActive: parsed.isActive,
        pricePerHour: parsed.pricePerHour,
        ...(parsed.sportPrices ? { sportPrices: parsed.sportPrices } : {}),
        conflictingCourtIds: validConflicts,
        displayOrder: parsed.displayOrder ?? maxOrder + 1,
        createdAt: now as unknown as Court["createdAt"],
        updatedAt: now as unknown as Court["updatedAt"],
      };

      tx.set(newCourtRef, courtDoc);

      for (const siblingId of validConflicts) {
        const sibling = existingCourts.get(siblingId);
        if (!sibling) continue;
        const siblingConflicts = sibling.conflictingCourtIds ?? [];
        if (!siblingConflicts.includes(newCourtRef.id)) {
          tx.update(courtsCol.doc(siblingId), {
            conflictingCourtIds: [...siblingConflicts, newCourtRef.id],
            updatedAt: now,
          });
        }
      }

      tx.update(turfRef, {
        courtCount: existingCourts.size + 1,
        updatedAt: now,
      });

      return courtDoc;
    });

    return NextResponse.json(
      { court: serializeCourt(createdCourt) },
      { status: 201 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
