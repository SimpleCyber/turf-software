import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import {
  assertValidRouteId,
  parseJsonBody,
  parseWithSchema,
  serializeTurf,
} from "@/app/api/_lib/helpers";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  toErrorResponse,
} from "@/lib/server/errors";
import { requireTurfMember } from "@/lib/server/rbac";
import { updateSettingsSchema } from "@/lib/server/validation";
import type { TurfDocument } from "@/types/firebase";

/**
 * GET /api/turfs/[turfId]/settings
 *
 * Returns turf configuration plus caller's effective role and permission flags.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ turfId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");

    const member = await requireTurfMember(user.uid, turfId);

    const db = requireAdminDb();
    const turfSnap = await db.collection("turfs").doc(turfId).get();
    if (!turfSnap.exists) {
      throw new NotFoundError("Turf not found");
    }

    const turf = { ...(turfSnap.data() as TurfDocument), id: turfSnap.id };

    return NextResponse.json({
      turf: serializeTurf(turf),
      role: member.role,
      permissions: member.permissions,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * PATCH /api/turfs/[turfId]/settings
 *
 * Updates turf profile/operating hours (`canManageSettings`) and/or UPI/QR
 * payment configuration (`canManageQrUpi`).
 *
 * - Strictly rejects any attempt to modify `slug` (400 SLUG_IMMUTABLE).
 * - Syncs `turfName` updates to active members' `users/{uid}/adminTurfs/{turfId}`.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ turfId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");

    const member = await requireTurfMember(user.uid, turfId);
    const body = await parseJsonBody(request);

    if (Object.prototype.hasOwnProperty.call(body, "slug")) {
      throw new BadRequestError(
        "Turf slug cannot be changed after onboarding",
        "SLUG_IMMUTABLE",
      );
    }

    const parsed = parseWithSchema(updateSettingsSchema, body);

    const hasPaymentFields = parsed.paymentConfig !== undefined;
    const hasNonPaymentFields =
      parsed.name !== undefined ||
      parsed.location !== undefined ||
      parsed.availableSports !== undefined ||
      parsed.facilities !== undefined ||
      parsed.images !== undefined ||
      parsed.adminDetails !== undefined ||
      parsed.operatingHours !== undefined ||
      parsed.timezone !== undefined ||
      parsed.pricingDefaults !== undefined;

    if (!hasPaymentFields && !hasNonPaymentFields) {
      throw new BadRequestError("No settings fields provided to update");
    }

    if (hasPaymentFields && !member.permissions.canManageQrUpi) {
      throw new ForbiddenError(
        "Missing required permission: canManageQrUpi",
        "MISSING_PERMISSION",
      );
    }

    if (hasNonPaymentFields && !member.permissions.canManageSettings) {
      throw new ForbiddenError(
        "Missing required permission: canManageSettings",
        "MISSING_PERMISSION",
      );
    }

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);

    const updatedTurf = await db.runTransaction(async (tx) => {
      const turfSnap = await tx.get(turfRef);
      if (!turfSnap.exists) {
        throw new NotFoundError("Turf not found");
      }

      const existing = {
        ...(turfSnap.data() as TurfDocument),
        id: turfSnap.id,
      };
      const nameChanged =
        parsed.name !== undefined && parsed.name !== existing.name;

      const membersSnap = nameChanged
        ? await tx.get(turfRef.collection("members").limit(50))
        : null;

      const now = Timestamp.now();
      const nextPaymentConfig: TurfDocument["paymentConfig"] = {
        upiId: parsed.paymentConfig?.upiId ?? existing.paymentConfig.upiId,
        advancePaymentAmount:
          parsed.paymentConfig?.advancePaymentAmount ??
          existing.paymentConfig.advancePaymentAmount,
      };

      if (parsed.paymentConfig?.qrImageUrl !== undefined) {
        if (parsed.paymentConfig.qrImageUrl !== "") {
          nextPaymentConfig.qrImageUrl = parsed.paymentConfig.qrImageUrl;
        }
      } else if (existing.paymentConfig.qrImageUrl) {
        nextPaymentConfig.qrImageUrl = existing.paymentConfig.qrImageUrl;
      }

      const next: TurfDocument = {
        ...existing,
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.location !== undefined ? { location: parsed.location } : {}),
        ...(parsed.availableSports !== undefined
          ? { availableSports: parsed.availableSports }
          : {}),
        ...(parsed.facilities !== undefined
          ? { facilities: parsed.facilities }
          : {}),
        ...(parsed.images !== undefined ? { images: parsed.images } : {}),
        ...(parsed.operatingHours !== undefined
          ? { operatingHours: parsed.operatingHours }
          : {}),
        ...(parsed.timezone !== undefined ? { timezone: parsed.timezone } : {}),
        ...(parsed.pricingDefaults !== undefined
          ? { pricingDefaults: parsed.pricingDefaults }
          : {}),
        adminDetails: {
          email: parsed.adminDetails?.email ?? existing.adminDetails.email,
          phone: parsed.adminDetails?.phone ?? existing.adminDetails.phone,
        },
        paymentConfig: nextPaymentConfig,
        updatedAt: now as unknown as TurfDocument["updatedAt"],
      };

      tx.set(turfRef, next);

      if (nameChanged && membersSnap) {
        for (const memberDoc of membersSnap.docs) {
          const adminTurfRef = db
            .collection("users")
            .doc(memberDoc.id)
            .collection("adminTurfs")
            .doc(turfId);
          tx.set(
            adminTurfRef,
            {
              turfName: next.name,
              updatedAt: now,
            },
            { merge: true },
          );
        }
      }

      return next;
    });

    return NextResponse.json({ turf: serializeTurf(updatedTurf) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
