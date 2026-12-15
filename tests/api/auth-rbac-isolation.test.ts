import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as claimInvitesPost } from "@/app/api/auth/claim-invites/route";
import { POST as billingCheckoutPost } from "@/app/api/billing/checkout/route";
import { GET as billingStatusGet } from "@/app/api/billing/status/route";
import {
  DELETE as superAdminSummaryDelete,
  GET as superAdminSummaryGet,
  PATCH as superAdminSummaryPatch,
  POST as superAdminSummaryPost,
  PUT as superAdminSummaryPut,
} from "@/app/api/super-admin/summary/route";
import {
  DELETE as superAdminTurfsDelete,
  GET as superAdminTurfsGet,
  PATCH as superAdminTurfsPatch,
  POST as superAdminTurfsPost,
  PUT as superAdminTurfsPut,
} from "@/app/api/super-admin/turfs/route";
import { GET as analyticsGet } from "@/app/api/turfs/[turfId]/analytics/route";
import { GET as bookingPaymentGet } from "@/app/api/turfs/[turfId]/bookings/[bookingId]/payment/route";
import {
  GET as bookingDetailGet,
  PATCH as bookingDetailPatch,
} from "@/app/api/turfs/[turfId]/bookings/[bookingId]/route";
import {
  GET as bookingsGet,
  POST as bookingsPost,
} from "@/app/api/turfs/[turfId]/bookings/route";
import {
  GET as courtsGet,
  POST as courtsPost,
} from "@/app/api/turfs/[turfId]/courts/route";
import {
  GET as settingsGet,
  PATCH as settingsPatch,
} from "@/app/api/turfs/[turfId]/settings/route";
import {
  DELETE as subAdminsDelete,
  GET as subAdminsGet,
  PATCH as subAdminsPatch,
  POST as subAdminsPost,
} from "@/app/api/turfs/[turfId]/sub-admins/route";
import { POST as onboardingPost } from "@/app/api/turfs/onboarding/route";
import { POST as uploadPost } from "@/app/api/upload/route";
import {
  buildOnboardingPayload,
  makeJsonRequest,
  seedSubAdminMember,
  seedTurfFixture,
} from "../helpers/api-fixtures";
import {
  createTestFirebaseEnvironment,
  InMemoryTimestamp,
  type InMemoryAuth,
  type InMemoryFirestore,
} from "../helpers/in-memory-firebase";

const STRIPPED_PAYMENT_KEYS = [
  "paymentScreenshotUrl",
  "paymentStatus",
  "reviewedBy",
  "reviewedAt",
  "rejectionReason",
  "remainingPaidAt",
] as const;

describe("API auth, RBAC & cross-tenant isolation integration", () => {
  const originalSuperAdmins = process.env.SUPER_ADMIN_EMAILS;
  let env: ReturnType<typeof createTestFirebaseEnvironment>;
  let db: InMemoryFirestore;
  let auth: InMemoryAuth;

  let ownerAToken: string;
  let ownerBToken: string;
  let superAdminToken: string;

  beforeEach(() => {
    env = createTestFirebaseEnvironment();
    db = env.db;
    auth = env.auth;
    process.env.SUPER_ADMIN_EMAILS = "super@turfsaas.in";

    ownerAToken = auth.seedUser({
      uid: "owner-a",
      email: "ownera@example.com",
      name: "Owner A",
      emailVerified: true,
    });
    ownerBToken = auth.seedUser({
      uid: "owner-b",
      email: "ownerb@example.com",
      name: "Owner B",
      emailVerified: true,
    });
    superAdminToken = auth.seedUser({
      uid: "super-1",
      email: "super@turfsaas.in",
      name: "Platform Inspector",
      emailVerified: true,
    });

    seedTurfFixture(db, {
      turfId: "turf-a",
      slug: "turf-a-arena",
      name: "Turf A Arena",
      ownerUid: "owner-a",
      ownerEmail: "ownera@example.com",
      status: "published",
      subscriptionStatus: "active",
    });

    seedTurfFixture(db, {
      turfId: "turf-b",
      slug: "turf-b-arena",
      name: "Turf B Arena",
      ownerUid: "owner-b",
      ownerEmail: "ownerb@example.com",
      status: "published",
      subscriptionStatus: "active",
    });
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

  describe("unauthenticated & invalid token enforcement (401)", () => {
    it("rejects unauthenticated requests across all protected routes with 401", async () => {
      const protectedCalls: Array<{
        name: string;
        invoke: () => Promise<Response>;
      }> = [
        {
          name: "POST /api/turfs/onboarding",
          invoke: () =>
            onboardingPost(
              makeJsonRequest("http://localhost/api/turfs/onboarding", {
                method: "POST",
                body: buildOnboardingPayload(),
              }),
            ),
        },
        {
          name: "GET /api/turfs/[turfId]/bookings",
          invoke: () =>
            bookingsGet(
              makeJsonRequest("http://localhost/api/turfs/turf-a/bookings"),
              { params: Promise.resolve({ turfId: "turf-a" }) },
            ),
        },
        {
          name: "GET /api/turfs/[turfId]/courts",
          invoke: () =>
            courtsGet(
              makeJsonRequest("http://localhost/api/turfs/turf-a/courts"),
              { params: Promise.resolve({ turfId: "turf-a" }) },
            ),
        },
        {
          name: "PATCH /api/turfs/[turfId]/settings",
          invoke: () =>
            settingsPatch(
              makeJsonRequest("http://localhost/api/turfs/turf-a/settings", {
                method: "PATCH",
                body: { name: "New Name" },
              }),
              { params: Promise.resolve({ turfId: "turf-a" }) },
            ),
        },
        {
          name: "GET /api/turfs/[turfId]/sub-admins",
          invoke: () =>
            subAdminsGet(
              makeJsonRequest("http://localhost/api/turfs/turf-a/sub-admins"),
              { params: Promise.resolve({ turfId: "turf-a" }) },
            ),
        },
        {
          name: "GET /api/turfs/[turfId]/analytics",
          invoke: () =>
            analyticsGet(
              makeJsonRequest("http://localhost/api/turfs/turf-a/analytics"),
              { params: Promise.resolve({ turfId: "turf-a" }) },
            ),
        },
        {
          name: "POST /api/billing/checkout",
          invoke: () =>
            billingCheckoutPost(
              makeJsonRequest("http://localhost/api/billing/checkout", {
                method: "POST",
                body: { turfId: "turf-a" },
              }),
            ),
        },
        {
          name: "POST /api/upload",
          invoke: () =>
            uploadPost(
              new Request("http://localhost/api/upload", { method: "POST" }),
            ),
        },
        {
          name: "GET /api/super-admin/turfs",
          invoke: () =>
            superAdminTurfsGet(
              makeJsonRequest("http://localhost/api/super-admin/turfs"),
            ),
        },
      ];

      for (const entry of protectedCalls) {
        const res = await entry.invoke();
        expect(res.status, entry.name).toBe(401);
      }
    });

    it("rejects revoked or forged Bearer tokens with 401", async () => {
      auth.revokeUser("owner-a");

      const revokedRes = await settingsGet(
        makeJsonRequest("http://localhost/api/turfs/turf-a/settings", {
          token: ownerAToken,
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(revokedRes.status).toBe(401);

      const forgedRes = await bookingsGet(
        makeJsonRequest("http://localhost/api/turfs/turf-a/bookings", {
          token: "forged-token-123",
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(forgedRes.status).toBe(401);
    });
  });

  describe("cross-tenant isolation (403)", () => {
    it("blocks Turf A turf_admin from accessing or mutating any Turf B endpoints", async () => {
      db.seed("turfs/turf-b/bookings/bk-b1", {
        id: "bk-b1",
        turfId: "turf-b",
        userId: "player-b",
        userName: "Player B",
        userPhone: "9876543211",
        courtId: "court_1",
        sport: "FOOTBALL",
        date: "2099-12-20",
        startTime: InMemoryTimestamp.fromMillis(Date.UTC(2099, 11, 20, 10, 0)),
        endTime: InMemoryTimestamp.fromMillis(Date.UTC(2099, 11, 20, 11, 0)),
        status: "PAYMENT_SUBMITTED",
        totalAmount: 1500,
        reservationFee: 70,
        remainingAmount: 1430,
        isRemainingPaid: false,
        paymentScreenshotUrl: "https://res.cloudinary.com/demo/b.png",
        paymentStatus: "SUBMITTED",
        createdAt: InMemoryTimestamp.now(),
        updatedAt: InMemoryTimestamp.now(),
      });

      const crossTenantCalls: Array<{
        name: string;
        invoke: () => Promise<Response>;
      }> = [
        {
          name: "GET bookings",
          invoke: () =>
            bookingsGet(
              makeJsonRequest("http://localhost/api/turfs/turf-b/bookings", {
                token: ownerAToken,
              }),
              { params: Promise.resolve({ turfId: "turf-b" }) },
            ),
        },
        {
          name: "POST admin booking",
          invoke: () =>
            bookingsPost(
              makeJsonRequest("http://localhost/api/turfs/turf-b/bookings", {
                method: "POST",
                token: ownerAToken,
                body: {
                  courtId: "court_1",
                  sport: "FOOTBALL",
                  date: "2099-12-20",
                  startTime: "16:00",
                  endTime: "17:00",
                  isAdminBooking: true,
                },
              }),
              { params: Promise.resolve({ turfId: "turf-b" }) },
            ),
        },
        {
          name: "GET booking detail",
          invoke: () =>
            bookingDetailGet(
              makeJsonRequest(
                "http://localhost/api/turfs/turf-b/bookings/bk-b1",
                { token: ownerAToken },
              ),
              {
                params: Promise.resolve({
                  turfId: "turf-b",
                  bookingId: "bk-b1",
                }),
              },
            ),
        },
        {
          name: "PATCH booking detail",
          invoke: () =>
            bookingDetailPatch(
              makeJsonRequest(
                "http://localhost/api/turfs/turf-b/bookings/bk-b1",
                {
                  method: "PATCH",
                  token: ownerAToken,
                  body: { action: "APPROVE" },
                },
              ),
              {
                params: Promise.resolve({
                  turfId: "turf-b",
                  bookingId: "bk-b1",
                }),
              },
            ),
        },
        {
          name: "GET booking payment",
          invoke: () =>
            bookingPaymentGet(
              makeJsonRequest(
                "http://localhost/api/turfs/turf-b/bookings/bk-b1/payment",
                { token: ownerAToken },
              ),
              {
                params: Promise.resolve({
                  turfId: "turf-b",
                  bookingId: "bk-b1",
                }),
              },
            ),
        },
        {
          name: "GET courts",
          invoke: () =>
            courtsGet(
              makeJsonRequest("http://localhost/api/turfs/turf-b/courts", {
                token: ownerAToken,
              }),
              { params: Promise.resolve({ turfId: "turf-b" }) },
            ),
        },
        {
          name: "POST courts",
          invoke: () =>
            courtsPost(
              makeJsonRequest("http://localhost/api/turfs/turf-b/courts", {
                method: "POST",
                token: ownerAToken,
                body: {
                  name: "Intruder Court",
                  type: "GROUND",
                  allowedSports: ["FOOTBALL"],
                  pricePerHour: 1000,
                },
              }),
              { params: Promise.resolve({ turfId: "turf-b" }) },
            ),
        },
        {
          name: "GET settings",
          invoke: () =>
            settingsGet(
              makeJsonRequest("http://localhost/api/turfs/turf-b/settings", {
                token: ownerAToken,
              }),
              { params: Promise.resolve({ turfId: "turf-b" }) },
            ),
        },
        {
          name: "PATCH settings",
          invoke: () =>
            settingsPatch(
              makeJsonRequest("http://localhost/api/turfs/turf-b/settings", {
                method: "PATCH",
                token: ownerAToken,
                body: { name: "Hijacked Turf B" },
              }),
              { params: Promise.resolve({ turfId: "turf-b" }) },
            ),
        },
        {
          name: "GET sub-admins",
          invoke: () =>
            subAdminsGet(
              makeJsonRequest("http://localhost/api/turfs/turf-b/sub-admins", {
                token: ownerAToken,
              }),
              { params: Promise.resolve({ turfId: "turf-b" }) },
            ),
        },
        {
          name: "GET analytics",
          invoke: () =>
            analyticsGet(
              makeJsonRequest("http://localhost/api/turfs/turf-b/analytics", {
                token: ownerAToken,
              }),
              { params: Promise.resolve({ turfId: "turf-b" }) },
            ),
        },
        {
          name: "POST billing checkout",
          invoke: () =>
            billingCheckoutPost(
              makeJsonRequest("http://localhost/api/billing/checkout", {
                method: "POST",
                token: ownerAToken,
                body: { turfId: "turf-b" },
              }),
            ),
        },
        {
          name: "GET billing status",
          invoke: () =>
            billingStatusGet(
              makeJsonRequest(
                "http://localhost/api/billing/status?turfId=turf-b",
                { token: ownerAToken },
              ),
            ),
        },
      ];

      for (const entry of crossTenantCalls) {
        const res = await entry.invoke();
        expect(res.status, entry.name).toBe(403);
      }

      // Turf B remained untouched
      expect(db.dump("turfs/turf-b")?.name).toBe("Turf B Arena");
      expect(db.dump("turfs/turf-b/bookings/bk-b1")?.status).toBe(
        "PAYMENT_SUBMITTED",
      );
    });
  });

  describe("sub-admin granular permission enforcement", () => {
    beforeEach(() => {
      db.seed("turfs/turf-a/bookings/bk-a1", {
        id: "bk-a1",
        turfId: "turf-a",
        userId: "player-1",
        userName: "Rohan",
        userPhone: "9988776655",
        courtId: "court_1",
        sport: "FOOTBALL",
        date: "2099-12-20",
        startTime: InMemoryTimestamp.fromMillis(Date.UTC(2099, 11, 20, 8, 0)),
        endTime: InMemoryTimestamp.fromMillis(Date.UTC(2099, 11, 20, 9, 0)),
        status: "CONFIRMED",
        totalAmount: 1500,
        reservationFee: 70,
        remainingAmount: 1430,
        isRemainingPaid: true,
        paymentScreenshotUrl: "https://res.cloudinary.com/demo/proof-a1.png",
        paymentStatus: "APPROVED",
        reviewedBy: "owner-a",
        reviewedAt: InMemoryTimestamp.fromMillis(Date.UTC(2099, 11, 19, 12, 0)),
        rejectionReason: "none",
        remainingPaidAt: InMemoryTimestamp.fromMillis(
          Date.UTC(2099, 11, 20, 9, 5),
        ),
        createdAt: InMemoryTimestamp.now(),
        updatedAt: InMemoryTimestamp.now(),
      });

      db.seed("turfs/turf-a/dailyStats/2099-12-20", {
        date: "2099-12-20",
        turfId: "turf-a",
        totalRevenue: 1500,
        collectedPaid: 1500,
        remainingDue: 0,
        pendingReview: 0,
        bookingCount: 1,
        bySport: {
          FOOTBALL: { revenue: 1500, count: 1 },
        },
        updatedAt: InMemoryTimestamp.now(),
      });
    });

    it("strips all sensitive payment fields on booking list/detail and blocks /payment when canViewPayments is false", async () => {
      const subNoPayToken = auth.seedUser({
        uid: "sub-nopay",
        email: "subnopay@example.com",
        name: "Ops SubAdmin",
      });
      seedSubAdminMember(db, {
        turfId: "turf-a",
        uid: "sub-nopay",
        email: "subnopay@example.com",
        permissions: {
          canViewBookings: true,
          canViewPayments: false,
          canManageBookings: false,
        },
      });

      const listRes = await bookingsGet(
        makeJsonRequest(
          "http://localhost/api/turfs/turf-a/bookings?date=2099-12-20",
          { token: subNoPayToken },
        ),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(listRes.status).toBe(200);
      const listData = (await listRes.json()) as {
        bookings: Array<Record<string, unknown>>;
        canViewPayments: boolean;
      };
      expect(listData.canViewPayments).toBe(false);
      expect(listData.bookings).toHaveLength(1);
      for (const key of STRIPPED_PAYMENT_KEYS) {
        expect(listData.bookings[0]).not.toHaveProperty(key);
      }

      const detailRes = await bookingDetailGet(
        makeJsonRequest("http://localhost/api/turfs/turf-a/bookings/bk-a1", {
          token: subNoPayToken,
        }),
        { params: Promise.resolve({ turfId: "turf-a", bookingId: "bk-a1" }) },
      );
      expect(detailRes.status).toBe(200);
      const detailData = (await detailRes.json()) as {
        booking: Record<string, unknown>;
        canViewPayments: boolean;
      };
      expect(detailData.canViewPayments).toBe(false);
      for (const key of STRIPPED_PAYMENT_KEYS) {
        expect(detailData.booking).not.toHaveProperty(key);
      }
      expect(detailData.booking.id).toBe("bk-a1");
      expect(detailData.booking.userName).toBe("Rohan");

      const paymentRes = await bookingPaymentGet(
        makeJsonRequest(
          "http://localhost/api/turfs/turf-a/bookings/bk-a1/payment",
          { token: subNoPayToken },
        ),
        { params: Promise.resolve({ turfId: "turf-a", bookingId: "bk-a1" }) },
      );
      expect(paymentRes.status).toBe(403);

      // Contrast: primary turf_admin (or sub-admin with canViewPayments: true) sees payment fields
      const ownerDetailRes = await bookingDetailGet(
        makeJsonRequest("http://localhost/api/turfs/turf-a/bookings/bk-a1", {
          token: ownerAToken,
        }),
        { params: Promise.resolve({ turfId: "turf-a", bookingId: "bk-a1" }) },
      );
      expect(ownerDetailRes.status).toBe(200);
      const ownerDetail = (await ownerDetailRes.json()) as {
        booking: Record<string, unknown>;
      };
      expect(ownerDetail.booking.paymentScreenshotUrl).toBe(
        "https://res.cloudinary.com/demo/proof-a1.png",
      );
      expect(ownerDetail.booking.paymentStatus).toBe("APPROVED");

      const ownerPaymentRes = await bookingPaymentGet(
        makeJsonRequest(
          "http://localhost/api/turfs/turf-a/bookings/bk-a1/payment",
          { token: ownerAToken },
        ),
        { params: Promise.resolve({ turfId: "turf-a", bookingId: "bk-a1" }) },
      );
      expect(ownerPaymentRes.status).toBe(200);
    });

    it("omits all revenue fields on GET /analytics when canViewAnalytics is true and canViewPayments is false", async () => {
      const subAnalyticsToken = auth.seedUser({
        uid: "sub-analytics",
        email: "analytics@example.com",
      });
      seedSubAdminMember(db, {
        turfId: "turf-a",
        uid: "sub-analytics",
        email: "analytics@example.com",
        permissions: {
          canViewAnalytics: true,
          canViewPayments: false,
        },
      });

      const subRes = await analyticsGet(
        makeJsonRequest(
          "http://localhost/api/turfs/turf-a/analytics?range=today&date=2099-12-20",
          { token: subAnalyticsToken },
        ),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(subRes.status).toBe(200);
      const subBody = (await subRes.json()) as Record<string, unknown>;
      expect(subBody.canViewPayments).toBe(false);
      expect(subBody.bookingCount).toBe(1);
      expect(subBody).not.toHaveProperty("totalRevenue");
      expect(subBody).not.toHaveProperty("collectedPaid");
      expect(subBody).not.toHaveProperty("remainingDue");
      expect(subBody).not.toHaveProperty("pendingReview");
      expect(subBody.bySport).toEqual({ FOOTBALL: { count: 1 } });
      expect(subBody.dailySeries).toEqual([
        { date: "2099-12-20", bookingCount: 1 },
      ]);

      // Turf admin sees full revenue breakdown
      const ownerRes = await analyticsGet(
        makeJsonRequest(
          "http://localhost/api/turfs/turf-a/analytics?range=today&date=2099-12-20",
          { token: ownerAToken },
        ),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(ownerRes.status).toBe(200);
      const ownerBody = (await ownerRes.json()) as Record<string, unknown>;
      expect(ownerBody.canViewPayments).toBe(true);
      expect(ownerBody.totalRevenue).toBe(1500);
      expect(ownerBody.collectedPaid).toBe(1500);
    });

    it("enforces canManageQrUpi and immutable slug on PATCH /settings", async () => {
      const subSettingsOnlyToken = auth.seedUser({
        uid: "sub-settings",
        email: "settings@example.com",
      });
      seedSubAdminMember(db, {
        turfId: "turf-a",
        uid: "sub-settings",
        email: "settings@example.com",
        permissions: {
          canManageSettings: true,
          canManageQrUpi: false,
        },
      });

      const qrRes = await settingsPatch(
        makeJsonRequest("http://localhost/api/turfs/turf-a/settings", {
          method: "PATCH",
          token: subSettingsOnlyToken,
          body: {
            paymentConfig: { upiId: "hijack@okaxis" },
          },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(qrRes.status).toBe(403);

      const slugRes = await settingsPatch(
        makeJsonRequest("http://localhost/api/turfs/turf-a/settings", {
          method: "PATCH",
          token: subSettingsOnlyToken,
          body: {
            slug: "new-immutable-slug",
          },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(slugRes.status).toBe(400);

      // Allowed non-payment settings update succeeds and syncs adminTurfs turfName
      const okRes = await settingsPatch(
        makeJsonRequest("http://localhost/api/turfs/turf-a/settings", {
          method: "PATCH",
          token: subSettingsOnlyToken,
          body: { name: "Turf A Updated" },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(okRes.status).toBe(200);
      expect(db.dump("users/owner-a/adminTurfs/turf-a")?.turfName).toBe(
        "Turf A Updated",
      );
    });

    it("forbids sub-admins from viewing or mutating /sub-admins and from booking management without canManageBookings", async () => {
      const subToken = auth.seedUser({
        uid: "sub-all-except-admin",
        email: "subother@example.com",
      });
      seedSubAdminMember(db, {
        turfId: "turf-a",
        uid: "sub-all-except-admin",
        email: "subother@example.com",
        permissions: {
          canViewBookings: true,
          canManageBookings: false,
          canManageCourts: true,
          canViewPayments: true,
          canManageQrUpi: true,
          canViewAnalytics: true,
          canManageSettings: true,
          canManageSubAdmins: true, // sanitized to false
        },
      });

      const subAdminEndpoints = [
        () =>
          subAdminsGet(
            makeJsonRequest("http://localhost/api/turfs/turf-a/sub-admins", {
              token: subToken,
            }),
            { params: Promise.resolve({ turfId: "turf-a" }) },
          ),
        () =>
          subAdminsPost(
            makeJsonRequest("http://localhost/api/turfs/turf-a/sub-admins", {
              method: "POST",
              token: subToken,
              body: {
                email: "peer@example.com",
                permissions: { canViewBookings: true },
              },
            }),
            { params: Promise.resolve({ turfId: "turf-a" }) },
          ),
        () =>
          subAdminsPatch(
            makeJsonRequest("http://localhost/api/turfs/turf-a/sub-admins", {
              method: "PATCH",
              token: subToken,
              body: { targetUid: "owner-a", isActive: false },
            }),
            { params: Promise.resolve({ turfId: "turf-a" }) },
          ),
        () =>
          subAdminsDelete(
            makeJsonRequest(
              "http://localhost/api/turfs/turf-a/sub-admins?uid=owner-a",
              { method: "DELETE", token: subToken },
            ),
            { params: Promise.resolve({ turfId: "turf-a" }) },
          ),
      ];

      for (const call of subAdminEndpoints) {
        const res = await call();
        expect(res.status).toBe(403);
      }

      const patchBookingRes = await bookingDetailPatch(
        makeJsonRequest("http://localhost/api/turfs/turf-a/bookings/bk-a1", {
          method: "PATCH",
          token: subToken,
          body: { action: "CANCEL" },
        }),
        { params: Promise.resolve({ turfId: "turf-a", bookingId: "bk-a1" }) },
      );
      expect(patchBookingRes.status).toBe(403);

      const adminBookingRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-a/bookings", {
          method: "POST",
          token: subToken,
          body: {
            courtId: "court_1",
            sport: "FOOTBALL",
            date: "2099-12-20",
            startTime: "16:00",
            endTime: "17:00",
            isAdminBooking: true,
          },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(adminBookingRes.status).toBe(403);
    });
  });

  describe("sub-admin email invite & verified claim flow", () => {
    it("creates pending invite for unregistered email with canManageSubAdmins forced false, and claims only when emailVerified is true", async () => {
      const inviteRes = await subAdminsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-a/sub-admins", {
          method: "POST",
          token: ownerAToken,
          body: {
            email: "  NewStaff@Example.com ",
            name: "New Staff",
            phone: "9876501234",
            permissions: {
              canViewBookings: true,
              canManageBookings: true,
              canManageSubAdmins: true, // must be forced false
            },
          },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );

      expect(inviteRes.status).toBe(201);
      const inviteBody = (await inviteRes.json()) as {
        kind: string;
        invite: {
          email: string;
          status: string;
          permissions: { canManageSubAdmins: boolean; canManageBookings: boolean };
        };
      };
      expect(inviteBody.kind).toBe("invite");
      expect(inviteBody.invite.email).toBe("newstaff@example.com");
      expect(inviteBody.invite.status).toBe("pending");
      expect(inviteBody.invite.permissions.canManageSubAdmins).toBe(false);
      expect(inviteBody.invite.permissions.canManageBookings).toBe(true);

      const storedInvite = db.dump("turfs/turf-a/invites/newstaff@example.com");
      expect(storedInvite).toBeDefined();
      expect(
        (storedInvite?.permissions as Record<string, unknown>)
          ?.canManageSubAdmins,
      ).toBe(false);

      // 1. Unverified sign-in cannot claim the invite (prevents unverified email takeover)
      const unverifiedToken = auth.seedUser({
        uid: "staff-1",
        email: "newstaff@example.com",
        emailVerified: false,
        name: "New Staff",
      });

      const unverifiedClaimRes = await claimInvitesPost(
        makeJsonRequest("http://localhost/api/auth/claim-invites", {
          method: "POST",
          token: unverifiedToken,
        }),
      );
      expect(unverifiedClaimRes.status).toBe(200);
      expect(await unverifiedClaimRes.json()).toEqual({ claimedTurfIds: [] });
      expect(
        db.dump("turfs/turf-a/invites/newstaff@example.com"),
      ).toBeDefined();
      expect(db.dump("turfs/turf-a/members/staff-1")).toBeUndefined();

      // 2. Verified sign-in atomically converts invite -> members/{uid} + adminTurfs/{turfId}
      const verifiedToken = auth.seedUser({
        uid: "staff-1",
        email: "newstaff@example.com",
        emailVerified: true,
        name: "New Staff",
        token: "token-staff-verified",
      });

      const verifiedClaimRes = await claimInvitesPost(
        makeJsonRequest("http://localhost/api/auth/claim-invites", {
          method: "POST",
          token: verifiedToken,
        }),
      );
      expect(verifiedClaimRes.status).toBe(200);
      expect(await verifiedClaimRes.json()).toEqual({
        claimedTurfIds: ["turf-a"],
      });

      expect(
        db.dump("turfs/turf-a/invites/newstaff@example.com"),
      ).toBeUndefined();
      const claimedMember = db.dump("turfs/turf-a/members/staff-1");
      expect(claimedMember?.role).toBe("sub_admin");
      expect(claimedMember?.isActive).toBe(true);
      expect(
        (claimedMember?.permissions as Record<string, unknown>)
          ?.canManageSubAdmins,
      ).toBe(false);
      expect(db.dump("users/staff-1/adminTurfs/turf-a")?.role).toBe(
        "sub_admin",
      );
    });

    it("immediately provisions existing Auth user on POST /sub-admins and forces canManageSubAdmins false", async () => {
      auth.seedUser({
        uid: "existing-user",
        email: "existing@example.com",
        emailVerified: true,
        name: "Existing User",
      });

      const res = await subAdminsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-a/sub-admins", {
          method: "POST",
          token: ownerAToken,
          body: {
            email: "existing@example.com",
            permissions: {
              canViewBookings: true,
              canManageSubAdmins: true,
            },
          },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );

      expect(res.status).toBe(201);
      const data = (await res.json()) as {
        kind: string;
        member: { uid: string; permissions: { canManageSubAdmins: boolean } };
      };
      expect(data.kind).toBe("member");
      expect(data.member.uid).toBe("existing-user");
      expect(data.member.permissions.canManageSubAdmins).toBe(false);
      expect(db.dump("users/existing-user/adminTurfs/turf-a")?.turfId).toBe(
        "turf-a",
      );
    });
  });

  describe("super-admin read-only platform inspector enforcement", () => {
    it("returns 403 for non-super-admins and unverified super-admin emails", async () => {
      const turfsRes = await superAdminTurfsGet(
        makeJsonRequest("http://localhost/api/super-admin/turfs", {
          token: ownerAToken,
        }),
      );
      expect(turfsRes.status).toBe(403);

      const summaryRes = await superAdminSummaryGet(
        makeJsonRequest("http://localhost/api/super-admin/summary", {
          token: ownerBToken,
        }),
      );
      expect(summaryRes.status).toBe(403);

      const unverifiedSuperToken = auth.seedUser({
        uid: "super-unverified",
        email: "super@turfsaas.in",
        emailVerified: false,
      });
      const unverifiedRes = await superAdminTurfsGet(
        makeJsonRequest("http://localhost/api/super-admin/turfs", {
          token: unverifiedSuperToken,
        }),
      );
      expect(unverifiedRes.status).toBe(403);
    });

    it("allows verified Super Admin GET paginated turfs & summary counts, and returns 405 on all write methods", async () => {
      seedTurfFixture(db, {
        turfId: "turf-c",
        slug: "turf-c-draft",
        ownerUid: "owner-a",
        status: "unpublished",
        subscriptionStatus: "inactive",
        createdAtMs: Date.UTC(2026, 11, 2, 10, 0, 0),
      });

      const page1Res = await superAdminTurfsGet(
        makeJsonRequest("http://localhost/api/super-admin/turfs?limit=2", {
          token: superAdminToken,
        }),
      );
      expect(page1Res.status).toBe(200);
      const page1 = (await page1Res.json()) as {
        turfs: Array<{ id: string; status: string }>;
        nextCursor: string | null;
      };
      expect(page1.turfs).toHaveLength(2);
      expect(page1.nextCursor).toBeTruthy();

      const page2Res = await superAdminTurfsGet(
        makeJsonRequest(
          `http://localhost/api/super-admin/turfs?limit=2&cursor=${page1.nextCursor}`,
          { token: superAdminToken },
        ),
      );
      expect(page2Res.status).toBe(200);
      const page2 = (await page2Res.json()) as {
        turfs: Array<{ id: string }>;
        nextCursor: string | null;
      };
      expect(page2.turfs).toHaveLength(1);
      expect(page2.nextCursor).toBeNull();

      const summaryRes = await superAdminSummaryGet(
        makeJsonRequest("http://localhost/api/super-admin/summary", {
          token: superAdminToken,
        }),
      );
      expect(summaryRes.status).toBe(200);
      expect(await summaryRes.json()).toEqual({
        totalTurfs: 3,
        publishedTurfs: 2,
        unpublishedTurfs: 1,
        suspendedTurfs: 0,
        activeSubscriptions: 2,
      });

      const writeResponses = await Promise.all([
        superAdminTurfsPost(),
        superAdminTurfsPut(),
        superAdminTurfsPatch(),
        superAdminTurfsDelete(),
        superAdminSummaryPost(),
        superAdminSummaryPut(),
        superAdminSummaryPatch(),
        superAdminSummaryDelete(),
      ]);
      for (const res of writeResponses) {
        expect(res.status).toBe(405);
      }
    });
  });
});
