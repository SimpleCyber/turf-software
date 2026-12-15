import { requireAdminDb } from "@/lib/firebase-admin";
import type { AuthenticatedUser } from "@/lib/server/auth";
import { BadRequestError, ForbiddenError } from "@/lib/server/errors";
import type {
  Booking,
  SerializedBooking,
  SubAdminPermissions,
  TurfMember,
} from "@/types/firebase";

/**
 * Main Turf Admin (creator) receives full permissions across the tenant.
 */
export const ALL_TURF_ADMIN_PERMISSIONS: Readonly<SubAdminPermissions> = {
  canViewBookings: true,
  canManageBookings: true,
  canManageCourts: true,
  canViewPayments: true,
  canManageQrUpi: true,
  canViewAnalytics: true,
  canManageSettings: true,
  canManageSubAdmins: true,
};

/**
 * Baseline permission template for newly created sub-admins.
 */
export const DEFAULT_SUB_ADMIN_PERMISSIONS: Readonly<SubAdminPermissions> = {
  canViewBookings: true,
  canManageBookings: false,
  canManageCourts: false,
  canViewPayments: false,
  canManageQrUpi: false,
  canViewAnalytics: false,
  canManageSettings: false,
  canManageSubAdmins: false,
};

/**
 * Normalizes sub-admin permissions and unconditionally forces
 * `canManageSubAdmins: false` so sub-admins can never escalate or manage peers.
 */
export function sanitizeSubAdminPermissions(
  input?: Partial<SubAdminPermissions> | null,
): SubAdminPermissions {
  return {
    canViewBookings: Boolean(input?.canViewBookings),
    canManageBookings: Boolean(input?.canManageBookings),
    canManageCourts: Boolean(input?.canManageCourts),
    canViewPayments: Boolean(input?.canViewPayments),
    canManageQrUpi: Boolean(input?.canManageQrUpi),
    canViewAnalytics: Boolean(input?.canViewAnalytics),
    canManageSettings: Boolean(input?.canManageSettings),
    canManageSubAdmins: false,
  };
}

/**
 * Checks whether an email belongs to a configured server-side Super Admin.
 * Reads `process.env.SUPER_ADMIN_EMAILS` dynamically (never NEXT_PUBLIC_*).
 */
export function isSuperAdminEmail(
  email: string | null | undefined,
  emailVerified = true,
): boolean {
  if (!emailVerified || !email) {
    return false;
  }

  const normalized = email.trim().toLowerCase();
  if (!normalized) {
    return false;
  }

  const configured = (process.env.SUPER_ADMIN_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  return configured.includes(normalized);
}

/**
 * Enforces read-only platform inspector access for Super Admin endpoints.
 */
export function requireSuperAdmin(user: AuthenticatedUser): void {
  if (!isSuperAdminEmail(user.email, user.emailVerified)) {
    throw new ForbiddenError("Super Admin access required");
  }
}

/**
 * Loads and validates an active membership in `turfs/{turfId}/members/{uid}`.
 * Rejects missing, inactive, or cross-tenant callers with 403 Forbidden.
 */
export async function requireTurfMember(
  uid: string,
  turfId: string,
): Promise<TurfMember> {
  if (!uid || !turfId || turfId.includes("/")) {
    throw new BadRequestError("Invalid turf identifier");
  }

  const db = requireAdminDb();
  const memberSnap = await db
    .collection("turfs")
    .doc(turfId)
    .collection("members")
    .doc(uid)
    .get();

  if (!memberSnap.exists) {
    throw new ForbiddenError("You do not have access to this turf");
  }

  const data = memberSnap.data() as TurfMember;
  if (data.isActive !== true) {
    throw new ForbiddenError("Your turf admin membership is inactive");
  }

  const permissions =
    data.role === "turf_admin"
      ? { ...ALL_TURF_ADMIN_PERMISSIONS }
      : sanitizeSubAdminPermissions(data.permissions);

  return {
    ...data,
    uid: data.uid || uid,
    turfId: data.turfId || turfId,
    permissions,
  };
}

/**
 * Enforces a specific granular permission on `turfs/{turfId}` for the caller.
 */
export async function requireTurfPermission(
  uid: string,
  turfId: string,
  permission: keyof SubAdminPermissions,
): Promise<TurfMember> {
  const member = await requireTurfMember(uid, turfId);

  if (member.role === "turf_admin") {
    return member;
  }

  if (permission === "canManageSubAdmins" || !member.permissions[permission]) {
    throw new ForbiddenError(
      `Missing required permission: ${permission}`,
      "MISSING_PERMISSION",
    );
  }

  return member;
}

/**
 * Enforces primary `turf_admin` role (required for billing and sub-admin CRUD).
 */
export async function requireTurfAdmin(
  uid: string,
  turfId: string,
): Promise<TurfMember> {
  const member = await requireTurfMember(uid, turfId);
  if (member.role !== "turf_admin") {
    throw new ForbiddenError("Primary Turf Admin role required");
  }
  return member;
}

const PAYMENT_SENSITIVE_FIELDS = [
  "paymentScreenshotUrl",
  "paymentStatus",
  "reviewedBy",
  "reviewedAt",
  "rejectionReason",
  "remainingPaidAt",
] as const;

/**
 * Strips sensitive payment proof & review fields from a booking object
 * whenever the caller lacks `canViewPayments` (SPEC.md §3.2).
 */
export function stripBookingPaymentFields<
  T extends Partial<Booking | SerializedBooking>,
>(booking: T, canViewPayments: boolean): T {
  if (canViewPayments) {
    return booking;
  }

  const sanitized = { ...booking };
  for (const field of PAYMENT_SENSITIVE_FIELDS) {
    delete sanitized[field];
  }
  return sanitized;
}
