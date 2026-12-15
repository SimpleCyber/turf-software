import { requireAdminDb } from "@/lib/firebase-admin";
import { NotFoundError } from "@/lib/server/errors";
import { getTurfLocalTimeParts } from "@/lib/server/time";
import type {
  Booking,
  Court,
  PublicCourtProjection,
  PublicTurfProjection,
  SerializedBooking,
  TurfDocument,
} from "@/types/firebase";

/**
 * Reserved route/platform slugs rejected during onboarding and slug checks.
 */
export const RESERVED_SLUGS = new Set<string>([
  "admin",
  "super-admin",
  "onboarding",
  "api",
  "login",
  "profile",
  "t",
  "turf",
  "turfs",
  "billing",
  "webhooks",
  "health",
]);

export const MAX_PAGE_SIZE = 50;
export const DEFAULT_PUBLIC_PAGE_SIZE = 12;
export const DEFAULT_ADMIN_PAGE_SIZE = 25;
export const MAX_RECENT_TURF_IDS = 8;

/**
 * Enforces bounded page limits across all list endpoints (`1 <= limit <= 50`).
 */
export function clampPageSize(
  rawLimit: number | string | null | undefined,
  defaultLimit = DEFAULT_ADMIN_PAGE_SIZE,
): number {
  const parsed =
    typeof rawLimit === "number"
      ? rawLimit
      : typeof rawLimit === "string"
        ? Number.parseInt(rawLimit, 10)
        : Number.NaN;

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return Math.min(defaultLimit, MAX_PAGE_SIZE);
  }
  return Math.min(Math.floor(parsed), MAX_PAGE_SIZE);
}

/**
 * Safely converts Firestore Timestamps, serialized timestamp objects, or Dates
 * into epoch milliseconds for JSON API responses.
 */
export function timestampToMillis(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (value instanceof Date) {
    return value.getTime();
  }
  if (value && typeof value === "object") {
    const maybeTs = value as {
      toMillis?: () => number;
      toDate?: () => Date;
      seconds?: number;
      _seconds?: number;
      nanoseconds?: number;
      _nanoseconds?: number;
    };
    if (typeof maybeTs.toMillis === "function") {
      return maybeTs.toMillis();
    }
    if (typeof maybeTs.toDate === "function") {
      return maybeTs.toDate().getTime();
    }
    const secs = maybeTs.seconds ?? maybeTs._seconds;
    if (typeof secs === "number") {
      const nanos = maybeTs.nanoseconds ?? maybeTs._nanoseconds ?? 0;
      return secs * 1000 + Math.floor(nanos / 1_000_000);
    }
  }
  return 0;
}

export function toPublicCourtProjection(court: Court): PublicCourtProjection {
  return {
    id: court.id,
    turfId: court.turfId,
    name: court.name,
    type: court.type,
    allowedSports: court.allowedSports,
    isActive: court.isActive,
    pricePerHour: court.pricePerHour,
    ...(court.sportPrices ? { sportPrices: court.sportPrices } : {}),
    ...(court.conflictingCourtIds
      ? { conflictingCourtIds: court.conflictingCourtIds }
      : {}),
    displayOrder: court.displayOrder,
  };
}

function computeTurfMinPrice(
  turf: TurfDocument,
  courts: Court[],
): number {
  const candidatePrices: number[] = [];

  for (const court of courts) {
    if (!court.isActive) continue;
    if (typeof court.pricePerHour === "number" && court.pricePerHour > 0) {
      candidatePrices.push(court.pricePerHour);
    }
    if (court.sportPrices) {
      for (const sport of turf.availableSports) {
        const sportPrice = court.sportPrices[sport];
        if (typeof sportPrice === "number" && sportPrice > 0) {
          candidatePrices.push(sportPrice);
        }
      }
    }
  }

  if (candidatePrices.length === 0) {
    const defaults = [
      turf.pricingDefaults.cricket,
      turf.pricingDefaults.football,
      turf.pricingDefaults.badminton,
    ].filter((p) => typeof p === "number" && p > 0);
    return defaults.length > 0 ? Math.min(...defaults) : 0;
  }

  return Math.min(...candidatePrices);
}

/**
 * Builds a sanitized public turf projection (SPEC.md §2.1).
 * Strips `adminDetails.email`, `ownerUid`, and all Dodo subscription internals.
 */
export function toPublicTurfProjection(
  turf: TurfDocument,
  courts: Court[],
): PublicTurfProjection {
  if (turf.status !== "published") {
    return {
      id: turf.id,
      name: turf.name,
      slug: turf.slug,
      status: turf.status,
    };
  }

  const activeCourts = courts
    .filter((court) => court.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map(toPublicCourtProjection);

  return {
    id: turf.id,
    name: turf.name,
    slug: turf.slug,
    status: "published",
    location: turf.location,
    availableSports: turf.availableSports,
    courtCount: turf.courtCount,
    facilities: turf.facilities,
    images: turf.images,
    paymentConfig: {
      upiId: turf.paymentConfig.upiId,
      ...(turf.paymentConfig.qrImageUrl
        ? { qrImageUrl: turf.paymentConfig.qrImageUrl }
        : {}),
      advancePaymentAmount: turf.paymentConfig.advancePaymentAmount,
    },
    adminDetails: {
      phone: turf.adminDetails.phone,
    },
    operatingHours: turf.operatingHours,
    timezone: turf.timezone,
    pricingDefaults: turf.pricingDefaults,
    courts: activeCourts,
    minPrice: computeTurfMinPrice(turf, courts),
  };
}

/**
 * Serializes a Firestore `Booking` document into JSON-safe epoch ms fields.
 */
export function serializeBooking(
  booking: Booking,
  extra?: { turfName?: string; turfSlug?: string; courtName?: string },
): SerializedBooking {
  return {
    id: booking.id,
    turfId: booking.turfId,
    ...(extra?.turfName ? { turfName: extra.turfName } : {}),
    ...(extra?.turfSlug ? { turfSlug: extra.turfSlug } : {}),
    ...(extra?.courtName ? { courtName: extra.courtName } : {}),
    userId: booking.userId,
    userName: booking.userName,
    userPhone: booking.userPhone,
    ...(booking.userPhotoUrl ? { userPhotoUrl: booking.userPhotoUrl } : {}),
    courtId: booking.courtId,
    sport: booking.sport,
    date: booking.date,
    startTime: timestampToMillis(booking.startTime),
    endTime: timestampToMillis(booking.endTime),
    status: booking.status,
    totalAmount: booking.totalAmount,
    reservationFee: booking.reservationFee,
    remainingAmount: booking.remainingAmount,
    isRemainingPaid: booking.isRemainingPaid,
    ...(booking.paymentScreenshotUrl
      ? { paymentScreenshotUrl: booking.paymentScreenshotUrl }
      : {}),
    paymentStatus: booking.paymentStatus,
    ...(booking.reviewedBy ? { reviewedBy: booking.reviewedBy } : {}),
    ...(booking.reviewedAt
      ? { reviewedAt: timestampToMillis(booking.reviewedAt) }
      : {}),
    ...(booking.rejectionReason
      ? { rejectionReason: booking.rejectionReason }
      : {}),
    ...(booking.remainingPaidAt
      ? { remainingPaidAt: timestampToMillis(booking.remainingPaidAt) }
      : {}),
    ...(booking.isAdminBooking !== undefined
      ? { isAdminBooking: booking.isAdminBooking }
      : {}),
    createdAt: timestampToMillis(booking.createdAt),
    updatedAt: timestampToMillis(booking.updatedAt),
    ...(booking.confirmedAt
      ? { confirmedAt: timestampToMillis(booking.confirmedAt) }
      : {}),
  };
}

/**
 * Computes fractional turf-local start/end hours (`0..24`) for calendar grid slots.
 */
export function toTurfLocalSlotHours(
  startMs: number,
  endMs: number,
  timezone: string,
): { startHour: number; endHour: number } {
  const startParts = getTurfLocalTimeParts(new Date(startMs), timezone);
  const endParts = getTurfLocalTimeParts(new Date(endMs), timezone);
  const endHour =
    endParts.date > startParts.date && endParts.fractionalHour === 0
      ? 24
      : endParts.fractionalHour;

  return {
    startHour: startParts.fractionalHour,
    endHour,
  };
}

/**
 * Fetches a turf document and its bounded list of courts (`limit(50)`).
 */
export async function getTurfWithCourts(turfId: string): Promise<{
  turf: TurfDocument;
  courts: Court[];
}> {
  const db = requireAdminDb();
  const turfRef = db.collection("turfs").doc(turfId);
  const [turfSnap, courtsSnap] = await Promise.all([
    turfRef.get(),
    turfRef.collection("courts").orderBy("displayOrder", "asc").limit(50).get(),
  ]);

  if (!turfSnap.exists) {
    throw new NotFoundError("Turf not found");
  }

  const turf = {
    ...(turfSnap.data() as TurfDocument),
    id: turfSnap.id,
  };
  const courts = courtsSnap.docs.map((doc) => ({
    ...(doc.data() as Court),
    id: doc.id,
  }));

  return { turf, courts };
}

/**
 * Fetches up to 8 turfs by ID using batched `getAll` for Recently Visited reconciliation.
 */
export async function getTurfsByIds(
  ids: string[],
): Promise<PublicTurfProjection[]> {
  const uniqueIds = Array.from(
    new Set(ids.map((id) => id.trim()).filter(Boolean)),
  ).slice(0, MAX_RECENT_TURF_IDS);

  if (uniqueIds.length === 0) {
    return [];
  }

  const db = requireAdminDb();
  const refs = uniqueIds.map((id) => db.collection("turfs").doc(id));
  const snaps = await db.getAll(...refs);

  const projections: PublicTurfProjection[] = [];
  for (const snap of snaps) {
    if (!snap.exists) continue;
    const turf = { ...(snap.data() as TurfDocument), id: snap.id };
    if (turf.status !== "published") {
      projections.push({
        id: turf.id,
        name: turf.name,
        slug: turf.slug,
        status: turf.status,
      });
      continue;
    }

    const courtsSnap = await db
      .collection("turfs")
      .doc(turf.id)
      .collection("courts")
      .orderBy("displayOrder", "asc")
      .limit(50)
      .get();
    const courts = courtsSnap.docs.map((doc) => ({
      ...(doc.data() as Court),
      id: doc.id,
    }));
    projections.push(toPublicTurfProjection(turf, courts));
  }

  return projections;
}

/**
 * Fetches a cursor-paginated page of published turfs (`limit <= 50`).
 */
function isMissingIndexError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: unknown; message?: unknown };
  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";
  return (
    err.code === 9 ||
    err.code === "failed-precondition" ||
    msg.includes("requires an index") ||
    msg.includes("failed_precondition")
  );
}

function toEpochMs(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (
    value &&
    typeof value === "object" &&
    "toMillis" in value &&
    typeof (value as { toMillis?: unknown }).toMillis === "function"
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export async function getPublishedTurfsPage(options: {
  limit?: number;
  cursor?: string | null;
  q?: string | null;
}): Promise<{
  turfs: PublicTurfProjection[];
  nextCursor: string | null;
}> {
  const db = requireAdminDb();
  const pageSize = clampPageSize(options.limit, DEFAULT_PUBLIC_PAGE_SIZE);
  let pageDocs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
  let hasMore = false;

  try {
    let query = db
      .collection("turfs")
      .where("status", "==", "published")
      .orderBy("createdAt", "desc")
      .limit(pageSize + 1);

    if (options.cursor) {
      const cursorSnap = await db.collection("turfs").doc(options.cursor).get();
      if (cursorSnap.exists) {
        query = query.startAfter(cursorSnap);
      }
    }

    const snap = await query.get();
    hasMore = snap.docs.length > pageSize;
    pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
  } catch (err) {
    if (!isMissingIndexError(err)) {
      throw err;
    }

    // Fallback when composite index (status + createdAt) is not deployed yet
    const fallbackSnap = await db
      .collection("turfs")
      .where("status", "==", "published")
      .limit(100)
      .get();

    const sortedDocs = [...fallbackSnap.docs].sort((a, b) => {
      const aCreated = toEpochMs((a.data() as TurfDocument).createdAt);
      const bCreated = toEpochMs((b.data() as TurfDocument).createdAt);
      return bCreated - aCreated;
    });

    let startIdx = 0;
    if (options.cursor) {
      const idx = sortedDocs.findIndex((d) => d.id === options.cursor);
      if (idx >= 0) startIdx = idx + 1;
    }

    const sliced = sortedDocs.slice(startIdx, startIdx + pageSize + 1);
    hasMore = sliced.length > pageSize;
    pageDocs = hasMore ? sliced.slice(0, pageSize) : sliced;
  }
  const search = options.q?.trim().toLowerCase() ?? "";

  const filteredDocs = search
    ? pageDocs.filter((doc) => {
        const data = doc.data() as TurfDocument;
        const nameMatch = data.name?.toLowerCase().includes(search);
        const cityMatch = data.location?.city?.toLowerCase().includes(search);
        const addressMatch = data.location?.address
          ?.toLowerCase()
          .includes(search);
        const sportMatch = data.availableSports?.some((s) =>
          s.toLowerCase().includes(search),
        );
        return Boolean(nameMatch || cityMatch || addressMatch || sportMatch);
      })
    : pageDocs;

  const turfs = await Promise.all(
    filteredDocs.map(async (doc) => {
      const turf = { ...(doc.data() as TurfDocument), id: doc.id };
      const courtsSnap = await db
        .collection("turfs")
        .doc(turf.id)
        .collection("courts")
        .orderBy("displayOrder", "asc")
        .limit(50)
        .get();
      const courts = courtsSnap.docs.map((c) => ({
        ...(c.data() as Court),
        id: c.id,
      }));
      return toPublicTurfProjection(turf, courts);
    }),
  );

  return {
    turfs,
    nextCursor: hasMore ? pageDocs[pageDocs.length - 1].id : null,
  };
}
