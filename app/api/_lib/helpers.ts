import { z } from "zod";
import { BadRequestError } from "@/lib/server/errors";
import { timestampToMillis } from "@/lib/server/turf-queries";
import type {
  Booking,
  Court,
  CourtType,
  SportType,
  SubAdminPermissions,
  SubscriptionStatus,
  TenantRole,
  TurfDocument,
  TurfInvite,
  TurfLocation,
  TurfMember,
  TurfOperatingHours,
  TurfPaymentConfig,
  TurfPricingDefaults,
  TurfStatus,
} from "@/types/firebase";

const DEFAULT_HOLD_EXPIRY_MS = 15 * 60 * 1000;

export interface SerializedCourt {
  id: string;
  turfId: string;
  name: string;
  type: CourtType;
  allowedSports: SportType[];
  isActive: boolean;
  pricePerHour: number;
  sportPrices?: Partial<Record<SportType, number>>;
  conflictingCourtIds?: string[];
  displayOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface SerializedTurf {
  id: string;
  name: string;
  slug: string;
  status: TurfStatus;
  ownerUid: string;
  location: TurfLocation;
  availableSports: SportType[];
  courtCount: number;
  facilities: string[];
  images: string[];
  adminDetails: {
    email: string;
    phone: string;
  };
  paymentConfig: TurfPaymentConfig;
  operatingHours: TurfOperatingHours;
  timezone: string;
  pricingDefaults: TurfPricingDefaults;
  subscription: {
    provider: "dodo";
    status: SubscriptionStatus;
    productId: string;
    trialEndsAt?: number | null;
    currentPeriodEnd: number | null;
    lastPaymentStatus: "succeeded" | "failed" | null;
    updatedAt: number;
  };
  createdAt: number;
  updatedAt: number;
  publishedAt?: number;
}

export interface SerializedTurfMember {
  uid: string;
  turfId: string;
  email: string;
  name: string;
  phone?: string;
  role: TenantRole;
  isActive: boolean;
  permissions: SubAdminPermissions;
  invitedBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface SerializedTurfInvite {
  email: string;
  turfId: string;
  turfName: string;
  slug: string;
  name?: string;
  phone?: string;
  role: "sub_admin";
  permissions: SubAdminPermissions;
  invitedBy: string;
  status: "pending";
  createdAt: number;
  updatedAt: number;
}

/**
 * Safely parses a JSON request body, converting malformed JSON into 400 BadRequestError.
 */
export async function parseJsonBody(
  request: Request,
): Promise<Record<string, unknown>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new BadRequestError("Invalid JSON request body", "INVALID_JSON");
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new BadRequestError("Request body must be a JSON object", "INVALID_JSON");
  }

  return raw as Record<string, unknown>;
}

/**
 * Validates input against a Zod schema, surfacing the first validation error cleanly.
 */
export function parseWithSchema<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const message = firstIssue?.message || "Invalid request parameters";
    throw new BadRequestError(message, "VALIDATION_ERROR");
  }
  return result.data;
}

/**
 * Validates a route parameter ID to prevent empty strings or path traversal.
 */
export function assertValidRouteId(value: string, label = "identifier"): string {
  const trimmed = value?.trim();
  if (!trimmed || trimmed.includes("/")) {
    throw new BadRequestError(`Invalid ${label}`, "INVALID_IDENTIFIER");
  }
  return trimmed;
}

export function serializeCourt(court: Court): SerializedCourt {
  return {
    id: court.id,
    turfId: court.turfId,
    name: court.name,
    type: court.type,
    allowedSports: court.allowedSports,
    isActive: court.isActive,
    pricePerHour: court.pricePerHour,
    ...(court.sportPrices ? { sportPrices: court.sportPrices } : {}),
    conflictingCourtIds: court.conflictingCourtIds ?? [],
    displayOrder: court.displayOrder,
    createdAt: timestampToMillis(court.createdAt),
    updatedAt: timestampToMillis(court.updatedAt),
  };
}

export function serializeTurf(turf: TurfDocument): SerializedTurf {
  return {
    id: turf.id,
    name: turf.name,
    slug: turf.slug,
    status: turf.status,
    ownerUid: turf.ownerUid,
    location: turf.location,
    availableSports: turf.availableSports,
    courtCount: turf.courtCount,
    facilities: turf.facilities ?? [],
    images: turf.images ?? [],
    adminDetails: turf.adminDetails,
    paymentConfig: turf.paymentConfig,
    operatingHours: turf.operatingHours,
    timezone: turf.timezone,
    pricingDefaults: turf.pricingDefaults,
    subscription: {
      provider: "dodo",
      status: turf.subscription?.status ?? "inactive",
      productId: turf.subscription?.productId ?? "",
      trialEndsAt: turf.subscription?.trialEndsAt
        ? timestampToMillis(turf.subscription.trialEndsAt)
        : null,
      currentPeriodEnd: turf.subscription?.currentPeriodEnd
        ? timestampToMillis(turf.subscription.currentPeriodEnd)
        : null,
      lastPaymentStatus: turf.subscription?.lastPaymentStatus ?? null,
      updatedAt: timestampToMillis(turf.subscription?.updatedAt),
    },
    createdAt: timestampToMillis(turf.createdAt),
    updatedAt: timestampToMillis(turf.updatedAt),
    ...(turf.publishedAt
      ? { publishedAt: timestampToMillis(turf.publishedAt) }
      : {}),
  };
}

/**
 * Returns true when a turf is published and has either an active paid
 * subscription or an unexpired 30-day free trial.
 */
export function hasValidTurfAccess(
  turf: Pick<TurfDocument, "status" | "subscription">,
  nowMs: number = Date.now(),
): boolean {
  if (turf.status !== "published") return false;
  const subStatus = turf.subscription?.status;
  if (subStatus === "active") return true;
  if (subStatus === "trialing") {
    const trialEndMs = turf.subscription?.trialEndsAt
      ? timestampToMillis(turf.subscription.trialEndsAt)
      : turf.subscription?.currentPeriodEnd
        ? timestampToMillis(turf.subscription.currentPeriodEnd)
        : 0;
    return trialEndMs === 0 || trialEndMs > nowMs;
  }
  return false;
}

export function serializeMember(member: TurfMember): SerializedTurfMember {
  return {
    uid: member.uid,
    turfId: member.turfId,
    email: member.email,
    name: member.name,
    ...(member.phone ? { phone: member.phone } : {}),
    role: member.role,
    isActive: member.isActive,
    permissions: member.permissions,
    invitedBy: member.invitedBy,
    createdAt: timestampToMillis(member.createdAt),
    updatedAt: timestampToMillis(member.updatedAt),
  };
}

export function serializeInvite(invite: TurfInvite): SerializedTurfInvite {
  return {
    email: invite.email,
    turfId: invite.turfId,
    turfName: invite.turfName,
    slug: invite.slug,
    ...(invite.name ? { name: invite.name } : {}),
    ...(invite.phone ? { phone: invite.phone } : {}),
    role: "sub_admin",
    permissions: invite.permissions,
    invitedBy: invite.invitedBy,
    status: "pending",
    createdAt: timestampToMillis(invite.createdAt),
    updatedAt: timestampToMillis(invite.updatedAt),
  };
}

/**
 * Determines whether an existing booking still actively occupies a slot.
 * Excludes CANCELLED, REJECTED, and expired HOLDING reservations.
 */
export function isBookingBlockingSlot(
  booking: Booking & { holdExpiresAt?: unknown },
  nowMs: number = Date.now(),
): boolean {
  const status = booking.status as string;
  if (status === "CANCELLED" || status === "REJECTED") {
    return false;
  }
  if (booking.paymentStatus === "REJECTED") {
    return false;
  }
  if (status === "HOLDING") {
    if (booking.holdExpiresAt) {
      const expiresAtMs = timestampToMillis(booking.holdExpiresAt);
      if (expiresAtMs > 0 && expiresAtMs <= nowMs) {
        return false;
      }
    } else {
      const createdMs = timestampToMillis(booking.createdAt);
      if (createdMs > 0 && nowMs - createdMs > DEFAULT_HOLD_EXPIRY_MS) {
        return false;
      }
    }
  }
  return true;
}

export interface BookingStatsContribution {
  totalRevenue: number;
  collectedPaid: number;
  remainingDue: number;
  pendingReview: number;
  bookingCount: number;
  sportRevenue: number;
  sportCount: number;
}

/**
 * Computes a booking's exact contribution to `dailyStats/{YYYY-MM-DD}` so
 * create/approve/reject/cancel/mark-paid transitions apply exact net deltas.
 */
export function getBookingStatsContribution(
  booking: Pick<
    Booking,
    "status" | "totalAmount" | "reservationFee" | "remainingAmount" | "isRemainingPaid"
  >,
): BookingStatsContribution {
  const total = Math.max(0, Number(booking.totalAmount) || 0);
  const advance = Math.max(0, Number(booking.reservationFee) || 0);
  const remaining = Math.max(
    0,
    Number(booking.remainingAmount ?? Math.max(0, total - advance)) || 0,
  );

  if (booking.status === "PAYMENT_SUBMITTED") {
    return {
      totalRevenue: total,
      collectedPaid: 0,
      remainingDue: 0,
      pendingReview: total,
      bookingCount: 1,
      sportRevenue: total,
      sportCount: 1,
    };
  }

  if (
    booking.status === "CONFIRMED" ||
    booking.status === "IN_PROGRESS" ||
    booking.status === "COMPLETED" ||
    booking.status === "NO_SHOW"
  ) {
    const collectedPaid = booking.isRemainingPaid ? total : advance;
    const remainingDue = booking.isRemainingPaid ? 0 : remaining;
    return {
      totalRevenue: total,
      collectedPaid,
      remainingDue,
      pendingReview: 0,
      bookingCount: 1,
      sportRevenue: total,
      sportCount: 1,
    };
  }

  // HOLDING or CANCELLED do not contribute to confirmed/pending-review stats
  return {
    totalRevenue: 0,
    collectedPaid: 0,
    remainingDue: 0,
    pendingReview: 0,
    bookingCount: 0,
    sportRevenue: 0,
    sportCount: 0,
  };
}
