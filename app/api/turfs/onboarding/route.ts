import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { parseJsonBody, parseWithSchema } from "@/app/api/_lib/helpers";
import { requireAdminDb } from "@/lib/firebase-admin";
import { sportToPricingKey } from "@/lib/pricing";
import { requireAuth } from "@/lib/server/auth";
import {
  BadRequestError,
  ConflictError,
  toErrorResponse,
} from "@/lib/server/errors";
import { ALL_TURF_ADMIN_PERMISSIONS } from "@/lib/server/rbac";
import { RESERVED_SLUGS } from "@/lib/server/turf-queries";
import { onboardingSchema } from "@/lib/server/validation";
import type {
  AdminTurfSummary,
  Court,
  CourtType,
  SportType,
  TurfDocument,
  TurfMember,
  TurfSlugDoc,
} from "@/types/firebase";

function resolveDefaultCourtType(sports: SportType[]): CourtType {
  if (sports.length === 1 && sports[0] === "BADMINTON") {
    return "BADMINTON";
  }
  if (sports.includes("BADMINTON")) {
    return "COURT";
  }
  return "GROUND";
}

/**
 * POST /api/turfs/onboarding
 *
 * Atomically provisions a new turf in `"unpublished"` draft state, reserves its
 * unique slug in `turfSlugs/{slug}`, generates `court_1..court_N`, assigns the
 * caller as `turf_admin`, and records `users/{uid}/adminTurfs/{turfId}`.
 */
export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    const body = await parseJsonBody(request);
    const parsed = parseWithSchema(onboardingSchema, body);

    if (RESERVED_SLUGS.has(parsed.slug)) {
      throw new BadRequestError(
        "This slug is reserved and cannot be used",
        "RESERVED_SLUG",
      );
    }

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc();
    const turfId = turfRef.id;
    const slugRef = db.collection("turfSlugs").doc(parsed.slug);
    const memberRef = turfRef.collection("members").doc(user.uid);
    const adminTurfRef = db
      .collection("users")
      .doc(user.uid)
      .collection("adminTurfs")
      .doc(turfId);

    await db.runTransaction(async (tx) => {
      const slugSnap = await tx.get(slugRef);
      if (slugSnap.exists) {
        throw new ConflictError(
          "This turf slug is already taken",
          "SLUG_TAKEN",
        );
      }

      const now = Timestamp.now();
      // Every new turf receives a 30-day free trial and is published immediately.
      const trialEndsAt = Timestamp.fromMillis(
        now.toMillis() + 30 * 24 * 60 * 60 * 1000,
      );

      const turfDoc: TurfDocument = {
        id: turfId,
        name: parsed.name,
        slug: parsed.slug,
        status: "published",
        ownerUid: user.uid,
        location: parsed.location,
        availableSports: parsed.availableSports,
        courtCount: parsed.courtCount,
        facilities: parsed.facilities,
        images: parsed.images,
        adminDetails: parsed.adminDetails,
        paymentConfig: {
          upiId: parsed.paymentConfig.upiId,
          ...(parsed.paymentConfig.qrImageUrl
            ? { qrImageUrl: parsed.paymentConfig.qrImageUrl }
            : {}),
          advancePaymentAmount: parsed.paymentConfig.advancePaymentAmount,
        },
        operatingHours: parsed.operatingHours,
        timezone: parsed.timezone,
        pricingDefaults: parsed.pricingDefaults,
        subscription: {
          provider: "dodo",
          status: "trialing",
          productId: process.env.DODO_PAYMENTS_PRODUCT_ID?.trim() || "",
          trialEndsAt:
            trialEndsAt as unknown as TurfDocument["subscription"]["trialEndsAt"],
          currentPeriodEnd:
            trialEndsAt as unknown as TurfDocument["subscription"]["currentPeriodEnd"],
          updatedAt: now as unknown as TurfDocument["subscription"]["updatedAt"],
        },
        createdAt: now as unknown as TurfDocument["createdAt"],
        updatedAt: now as unknown as TurfDocument["updatedAt"],
        publishedAt: now as unknown as TurfDocument["publishedAt"],
      };

      const slugDoc: TurfSlugDoc = {
        slug: parsed.slug,
        turfId,
        ownerUid: user.uid,
        status: "published",
        createdAt: now as unknown as TurfSlugDoc["createdAt"],
        updatedAt: now as unknown as TurfSlugDoc["updatedAt"],
      };

      const memberDoc: TurfMember = {
        uid: user.uid,
        turfId,
        email: user.email || parsed.adminDetails.email,
        name: user.name || parsed.name,
        phone: parsed.adminDetails.phone,
        role: "turf_admin",
        isActive: true,
        permissions: { ...ALL_TURF_ADMIN_PERMISSIONS },
        invitedBy: user.uid,
        createdAt: now as unknown as TurfMember["createdAt"],
        updatedAt: now as unknown as TurfMember["updatedAt"],
      };

      const adminTurfDoc: AdminTurfSummary = {
        turfId,
        turfName: parsed.name,
        slug: parsed.slug,
        role: "turf_admin",
        isActive: true,
        turfStatus: "published",
        updatedAt: now as unknown as AdminTurfSummary["updatedAt"],
      };

      tx.create(slugRef, slugDoc);
      tx.set(turfRef, turfDoc);
      tx.set(memberRef, memberDoc);
      tx.set(adminTurfRef, adminTurfDoc);
      tx.set(
        db.collection("users").doc(user.uid),
        { phone: parsed.adminDetails.phone, updatedAt: now },
        { merge: true },
      );

      const courtType = resolveDefaultCourtType(parsed.availableSports);
      const isSingleGround =
        parsed.courtCount === 1 &&
        !parsed.availableSports.includes("BADMINTON");

      const sportPrices: Partial<Record<SportType, number>> = {};
      for (const sport of parsed.availableSports) {
        sportPrices[sport] =
          parsed.pricingDefaults[sportToPricingKey(sport)];
      }
      const defaultPricePerHour =
        sportPrices[parsed.availableSports[0]] ?? 0;

      for (let i = 1; i <= parsed.courtCount; i += 1) {
        const courtId = `court_${i}`;
        const courtRef = turfRef.collection("courts").doc(courtId);
        const courtDoc: Court = {
          id: courtId,
          turfId,
          name: isSingleGround ? "Ground 1" : `Court ${i}`,
          type: courtType,
          allowedSports: [...parsed.availableSports],
          isActive: true,
          pricePerHour: defaultPricePerHour,
          sportPrices,
          conflictingCourtIds: [],
          displayOrder: i,
          createdAt: now as unknown as Court["createdAt"],
          updatedAt: now as unknown as Court["updatedAt"],
        };
        tx.set(courtRef, courtDoc);
      }
    });

    return NextResponse.json(
      {
        turfId,
        slug: parsed.slug,
        status: "published",
      },
      { status: 201 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
