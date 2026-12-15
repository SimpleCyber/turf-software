import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { BadRequestError, ForbiddenError } from "@/lib/server/errors";
import {
  ALL_TURF_ADMIN_PERMISSIONS,
  isSuperAdminEmail,
  requireSuperAdmin,
  requireTurfAdmin,
  requireTurfMember,
  requireTurfPermission,
  sanitizeSubAdminPermissions,
  stripBookingPaymentFields,
} from "@/lib/server/rbac";
import {
  createTestFirebaseEnvironment,
  type InMemoryFirestore,
} from "../helpers/in-memory-firebase";
import type { SerializedBooking } from "@/types/firebase";

describe("RBAC & tenant isolation helpers", () => {
  const originalSuperAdmins = process.env.SUPER_ADMIN_EMAILS;
  let env: ReturnType<typeof createTestFirebaseEnvironment>;
  let db: InMemoryFirestore;

  beforeEach(() => {
    env = createTestFirebaseEnvironment();
    db = env.db;
    process.env.SUPER_ADMIN_EMAILS = "RootAdmin@Example.com, ops@turfsaas.in";
  });

  afterEach(() => {
    env.reset();
    if (originalSuperAdmins === undefined) {
      delete process.env.SUPER_ADMIN_EMAILS;
    } else {
      process.env.SUPER_ADMIN_EMAILS = originalSuperAdmins;
    }
  });

  afterAll(() => {
    env.teardown();
  });

  describe("isSuperAdminEmail & requireSuperAdmin", () => {
    it("matches configured emails case-insensitively only when verified", () => {
      expect(isSuperAdminEmail("rootadmin@example.com", true)).toBe(true);
      expect(isSuperAdminEmail("  OPS@TURFSAAS.IN ", true)).toBe(true);
      expect(isSuperAdminEmail("rootadmin@example.com", false)).toBe(false);
      expect(isSuperAdminEmail("attacker@example.com", true)).toBe(false);
      expect(isSuperAdminEmail("", true)).toBe(false);
      expect(isSuperAdminEmail(null, true)).toBe(false);
    });

    it("throws ForbiddenError when non-super-admin or unverified calls requireSuperAdmin", () => {
      expect(() =>
        requireSuperAdmin({
          uid: "sa-1",
          email: "ops@turfsaas.in",
          emailVerified: true,
          name: "Ops",
        }),
      ).not.toThrow();

      expect(() =>
        requireSuperAdmin({
          uid: "sa-2",
          email: "ops@turfsaas.in",
          emailVerified: false,
          name: "Ops Unverified",
        }),
      ).toThrow(ForbiddenError);

      expect(() =>
        requireSuperAdmin({
          uid: "user-1",
          email: "player@example.com",
          emailVerified: true,
          name: "Player",
        }),
      ).toThrow(ForbiddenError);
    });
  });

  describe("sanitizeSubAdminPermissions", () => {
    it("unconditionally forces canManageSubAdmins to false", () => {
      const sanitized = sanitizeSubAdminPermissions({
        canViewBookings: true,
        canManageBookings: true,
        canManageCourts: false,
        canViewPayments: true,
        canManageQrUpi: false,
        canViewAnalytics: true,
        canManageSettings: false,
        canManageSubAdmins: true,
      });

      expect(sanitized).toEqual({
        canViewBookings: true,
        canManageBookings: true,
        canManageCourts: false,
        canViewPayments: true,
        canManageQrUpi: false,
        canViewAnalytics: true,
        canManageSettings: false,
        canManageSubAdmins: false,
      });
    });

    it("defaults omitted permissions to false", () => {
      expect(sanitizeSubAdminPermissions(undefined)).toEqual({
        canViewBookings: false,
        canManageBookings: false,
        canManageCourts: false,
        canViewPayments: false,
        canManageQrUpi: false,
        canViewAnalytics: false,
        canManageSettings: false,
        canManageSubAdmins: false,
      });
    });
  });

  describe("requireTurfMember, requireTurfPermission & requireTurfAdmin", () => {
    beforeEach(() => {
      db.seed("turfs/turf-a/members/owner-a", {
        uid: "owner-a",
        turfId: "turf-a",
        email: "ownera@example.com",
        name: "Owner A",
        role: "turf_admin",
        isActive: true,
        permissions: ALL_TURF_ADMIN_PERMISSIONS,
      });

      db.seed("turfs/turf-a/members/sub-a", {
        uid: "sub-a",
        turfId: "turf-a",
        email: "suba@example.com",
        name: "Sub A",
        role: "sub_admin",
        isActive: true,
        permissions: {
          canViewBookings: true,
          canManageBookings: true,
          canManageCourts: false,
          canViewPayments: false,
          canManageQrUpi: false,
          canViewAnalytics: false,
          canManageSettings: false,
          // Even if tampered in DB, server must treat sub_admin canManageSubAdmins as false.
          canManageSubAdmins: true,
        },
      });

      db.seed("turfs/turf-a/members/inactive-a", {
        uid: "inactive-a",
        turfId: "turf-a",
        email: "inactive@example.com",
        name: "Inactive",
        role: "sub_admin",
        isActive: false,
        permissions: { canViewBookings: true },
      });

      db.seed("turfs/turf-b/members/owner-b", {
        uid: "owner-b",
        turfId: "turf-b",
        email: "ownerb@example.com",
        name: "Owner B",
        role: "turf_admin",
        isActive: true,
        permissions: ALL_TURF_ADMIN_PERMISSIONS,
      });
    });

    it("rejects invalid turf identifiers with BadRequestError", async () => {
      await expect(requireTurfMember("owner-a", "")).rejects.toThrow(
        BadRequestError,
      );
      await expect(requireTurfMember("owner-a", "turf-a/evil")).rejects.toThrow(
        BadRequestError,
      );
    });

    it("rejects non-members, inactive members, and cross-tenant admins with ForbiddenError", async () => {
      await expect(requireTurfMember("stranger", "turf-a")).rejects.toThrow(
        ForbiddenError,
      );
      await expect(requireTurfMember("inactive-a", "turf-a")).rejects.toThrow(
        ForbiddenError,
      );
      await expect(requireTurfMember("owner-a", "turf-b")).rejects.toThrow(
        ForbiddenError,
      );
    });

    it("grants turf_admin full permissions and rejects sub_admin from requireTurfAdmin", async () => {
      const admin = await requireTurfAdmin("owner-a", "turf-a");
      expect(admin.role).toBe("turf_admin");
      expect(admin.permissions).toEqual(ALL_TURF_ADMIN_PERMISSIONS);

      await expect(requireTurfAdmin("sub-a", "turf-a")).rejects.toThrow(
        ForbiddenError,
      );
    });

    it("enforces granular sub_admin permissions and blocks canManageSubAdmins", async () => {
      const member = await requireTurfPermission(
        "sub-a",
        "turf-a",
        "canManageBookings",
      );
      expect(member.permissions.canManageSubAdmins).toBe(false);

      await expect(
        requireTurfPermission("sub-a", "turf-a", "canViewPayments"),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        requireTurfPermission("sub-a", "turf-a", "canManageQrUpi"),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        requireTurfPermission("sub-a", "turf-a", "canManageCourts"),
      ).rejects.toThrow(ForbiddenError);
      await expect(
        requireTurfPermission("sub-a", "turf-a", "canManageSubAdmins"),
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe("stripBookingPaymentFields", () => {
    const sampleBooking: SerializedBooking = {
      id: "bk-1",
      turfId: "turf-a",
      userId: "player-1",
      userName: "Aarav",
      userPhone: "9876543210",
      courtId: "court_1",
      sport: "FOOTBALL",
      date: "2026-12-20",
      startTime: 1797768000000,
      endTime: 1797771600000,
      status: "PAYMENT_SUBMITTED",
      totalAmount: 1200,
      reservationFee: 70,
      remainingAmount: 1130,
      isRemainingPaid: false,
      paymentScreenshotUrl: "https://res.cloudinary.com/demo/proof.png",
      paymentStatus: "SUBMITTED",
      reviewedBy: "owner-a",
      reviewedAt: 1797769000000,
      rejectionReason: "blurry screenshot",
      remainingPaidAt: 1797772000000,
      createdAt: 1797767000000,
      updatedAt: 1797767500000,
    };

    it("strips sensitive payment proof & review fields when canViewPayments is false", () => {
      const stripped = stripBookingPaymentFields(sampleBooking, false);
      expect(stripped.paymentScreenshotUrl).toBeUndefined();
      expect(stripped.paymentStatus).toBeUndefined();
      expect(stripped.reviewedBy).toBeUndefined();
      expect(stripped.reviewedAt).toBeUndefined();
      expect(stripped.rejectionReason).toBeUndefined();
      expect(stripped.remainingPaidAt).toBeUndefined();

      // Operational booking data remains intact
      expect(stripped.id).toBe("bk-1");
      expect(stripped.totalAmount).toBe(1200);
      expect(stripped.remainingAmount).toBe(1130);
      expect(stripped.status).toBe("PAYMENT_SUBMITTED");
    });

    it("preserves all fields when canViewPayments is true", () => {
      const full = stripBookingPaymentFields(sampleBooking, true);
      expect(full).toEqual(sampleBooking);
    });
  });
});
