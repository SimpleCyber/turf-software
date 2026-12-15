import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as availabilityGet } from "@/app/api/turfs/[turfId]/availability/route";
import { POST as bookingsPost } from "@/app/api/turfs/[turfId]/bookings/route";
import { GET as bySlugGet } from "@/app/api/turfs/by-slug/[slug]/route";
import { GET as checkSlugGet } from "@/app/api/turfs/check-slug/route";
import { POST as onboardingPost } from "@/app/api/turfs/onboarding/route";
import { GET as turfsGet } from "@/app/api/turfs/route";
import { calculateBookingPrice } from "@/lib/pricing";
import { setTestDodoClient } from "@/lib/server/dodo";
import { RESERVED_SLUGS, timestampToMillis } from "@/lib/server/turf-queries";
import { turfLocalSlotToUtc } from "@/lib/server/time";
import type { Court, TurfDocument } from "@/types/firebase";
import {
  buildOnboardingPayload,
  makeJsonRequest,
  seedTurfFixture,
} from "../helpers/api-fixtures";
import {
  createTestFirebaseEnvironment,
  type InMemoryAuth,
  type InMemoryFirestore,
} from "../helpers/in-memory-firebase";

const FUTURE_DATE = "2099-12-20";

describe("Turf onboarding, slug uniqueness, public projection & booking APIs", () => {
  const originalDodoKey = process.env.DODO_PAYMENTS_API_KEY;
  const originalDodoProduct = process.env.DODO_PAYMENTS_PRODUCT_ID;

  let env: ReturnType<typeof createTestFirebaseEnvironment>;
  let db: InMemoryFirestore;
  let auth: InMemoryAuth;

  let ownerToken: string;
  let playerToken: string;
  let player2Token: string;

  beforeEach(() => {
    env = createTestFirebaseEnvironment();
    db = env.db;
    auth = env.auth;

    process.env.DODO_PAYMENTS_PRODUCT_ID = "pdt_test_monthly";
    setTestDodoClient(null);

    ownerToken = auth.seedUser({
      uid: "owner-1",
      email: "owner1@example.com",
      name: "Owner One",
      emailVerified: true,
    });
    playerToken = auth.seedUser({
      uid: "player-1",
      email: "player1@example.com",
      name: "Player One",
      emailVerified: true,
    });
    player2Token = auth.seedUser({
      uid: "player-2",
      email: "player2@example.com",
      name: "Player Two",
      emailVerified: true,
    });
  });

  afterEach(() => {
    setTestDodoClient(null);
    env.reset();
    if (originalDodoKey === undefined) {
      delete process.env.DODO_PAYMENTS_API_KEY;
    } else {
      process.env.DODO_PAYMENTS_API_KEY = originalDodoKey;
    }
    if (originalDodoProduct === undefined) {
      delete process.env.DODO_PAYMENTS_PRODUCT_ID;
    } else {
      process.env.DODO_PAYMENTS_PRODUCT_ID = originalDodoProduct;
    }
  });

  afterAll(() => {
    env.teardown();
  });

  describe("self-serve onboarding & slug uniqueness", () => {
    it("provisions unpublished turf, inactive subscription, atomic slug, courts, turf_admin member, and adminTurfs index", async () => {
      const payload = buildOnboardingPayload({
        slug: "green-field-hub",
        courtCount: 3,
      });

      const res = await onboardingPost(
        makeJsonRequest("http://localhost/api/turfs/onboarding", {
          method: "POST",
          token: ownerToken,
          body: payload,
        }),
      );

      expect(res.status).toBe(201);
      const body = (await res.json()) as {
        turfId: string;
        slug: string;
        status: string;
      };
      expect(body.slug).toBe("green-field-hub");
      expect(body.status).toBe("unpublished");
      expect(body.turfId).toBeTruthy();

      const turf = db.dump(`turfs/${body.turfId}`) as Record<string, unknown>;
      expect(turf.status).toBe("unpublished");
      expect(turf.ownerUid).toBe("owner-1");
      expect((turf.subscription as Record<string, unknown>).status).toBe(
        "inactive",
      );

      const slugDoc = db.dump("turfSlugs/green-field-hub");
      expect(slugDoc?.turfId).toBe(body.turfId);
      expect(slugDoc?.status).toBe("unpublished");

      for (let i = 1; i <= 3; i += 1) {
        const court = db.dump(`turfs/${body.turfId}/courts/court_${i}`);
        expect(court).toBeDefined();
        expect(court?.id).toBe(`court_${i}`);
        expect(court?.isActive).toBe(true);
      }
      expect(db.dump(`turfs/${body.turfId}/courts/court_4`)).toBeUndefined();

      const member = db.dump(`turfs/${body.turfId}/members/owner-1`);
      expect(member?.role).toBe("turf_admin");
      expect(member?.isActive).toBe(true);

      const adminTurf = db.dump(`users/owner-1/adminTurfs/${body.turfId}`);
      expect(adminTurf?.role).toBe("turf_admin");
      expect(adminTurf?.turfStatus).toBe("unpublished");
    });

    it("validates available, taken, reserved, and malformed slugs via check-slug and onboarding", async () => {
      seedTurfFixture(db, {
        turfId: "existing-turf",
        slug: "existing-arena",
        ownerUid: "owner-1",
      });

      const availableRes = await checkSlugGet(
        makeJsonRequest(
          "http://localhost/api/turfs/check-slug?slug=Fresh-Slug-01",
        ),
      );
      expect(availableRes.status).toBe(200);
      expect(await availableRes.json()).toEqual({
        available: true,
        slug: "fresh-slug-01",
      });

      const takenCheckRes = await checkSlugGet(
        makeJsonRequest(
          "http://localhost/api/turfs/check-slug?slug=existing-arena",
        ),
      );
      expect(takenCheckRes.status).toBe(200);
      expect(await takenCheckRes.json()).toMatchObject({
        available: false,
        slug: "existing-arena",
      });

      for (const reserved of ["admin", "super-admin", "api", "webhooks"]) {
        expect(RESERVED_SLUGS.has(reserved)).toBe(true);
        const reservedCheck = await checkSlugGet(
          makeJsonRequest(
            `http://localhost/api/turfs/check-slug?slug=${reserved}`,
          ),
        );
        expect(reservedCheck.status).toBe(200);
        expect(await reservedCheck.json()).toMatchObject({
          available: false,
          slug: reserved,
        });

        const reservedOnboard = await onboardingPost(
          makeJsonRequest("http://localhost/api/turfs/onboarding", {
            method: "POST",
            token: ownerToken,
            body: buildOnboardingPayload({ slug: reserved }),
          }),
        );
        expect(reservedOnboard.status).toBe(400);
        expect(await reservedOnboard.json()).toMatchObject({
          code: "RESERVED_SLUG",
        });
      }

      const invalidFormatCases = ["ab", "Bad_Slug!", "has spaces"];
      for (const badSlug of invalidFormatCases) {
        const checkInvalid = await checkSlugGet(
          makeJsonRequest(
            `http://localhost/api/turfs/check-slug?slug=${encodeURIComponent(badSlug)}`,
          ),
        );
        expect(checkInvalid.status).toBe(200);
        expect(await checkInvalid.json()).toMatchObject({ available: false });

        const onboardInvalid = await onboardingPost(
          makeJsonRequest("http://localhost/api/turfs/onboarding", {
            method: "POST",
            token: ownerToken,
            body: buildOnboardingPayload({ slug: badSlug }),
          }),
        );
        expect(onboardInvalid.status).toBe(400);
      }

      const duplicateOnboard = await onboardingPost(
        makeJsonRequest("http://localhost/api/turfs/onboarding", {
          method: "POST",
          token: ownerToken,
          body: buildOnboardingPayload({ slug: "existing-arena" }),
        }),
      );
      expect(duplicateOnboard.status).toBe(409);
      expect(await duplicateOnboard.json()).toMatchObject({
        code: "SLUG_TAKEN",
      });

      // Concurrent onboarding race on the same slug: only 1 succeeds
      const [raceA, raceB] = await Promise.all([
        onboardingPost(
          makeJsonRequest("http://localhost/api/turfs/onboarding", {
            method: "POST",
            token: ownerToken,
            body: buildOnboardingPayload({ slug: "race-unique-slug" }),
          }),
        ),
        onboardingPost(
          makeJsonRequest("http://localhost/api/turfs/onboarding", {
            method: "POST",
            token: playerToken,
            body: buildOnboardingPayload({ slug: "race-unique-slug" }),
          }),
        ),
      ]);
      const statuses = [raceA.status, raceB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);
    });
  });

  describe("unpublished turf blocking & public projection security", () => {
    it("hides sensitive fields on unpublished slug lookup and blocks availability & bookings with 403 TURF_UNPUBLISHED", async () => {
      seedTurfFixture(db, {
        turfId: "draft-turf",
        slug: "draft-arena",
        name: "Draft Arena",
        ownerUid: "owner-1",
        ownerEmail: "secret-owner@example.com",
        status: "unpublished",
        subscriptionStatus: "inactive",
        customerId: "cus_secret_123",
        subscriptionId: "sub_secret_123",
      });

      const slugRes = await bySlugGet(
        makeJsonRequest("http://localhost/api/turfs/by-slug/draft-arena"),
        { params: Promise.resolve({ slug: "draft-arena" }) },
      );
      expect(slugRes.status).toBe(200);
      const slugBody = (await slugRes.json()) as {
        turf: Record<string, unknown>;
      };
      expect(slugBody.turf).toEqual({
        id: "draft-turf",
        name: "Draft Arena",
        slug: "draft-arena",
        status: "unpublished",
      });
      expect(slugBody.turf).not.toHaveProperty("adminDetails");
      expect(slugBody.turf).not.toHaveProperty("paymentConfig");
      expect(slugBody.turf).not.toHaveProperty("courts");
      expect(slugBody.turf).not.toHaveProperty("subscription");
      expect(slugBody.turf).not.toHaveProperty("ownerUid");

      const availRes = await availabilityGet(
        makeJsonRequest(
          `http://localhost/api/turfs/draft-turf/availability?date=${FUTURE_DATE}`,
        ),
        { params: Promise.resolve({ turfId: "draft-turf" }) },
      );
      expect(availRes.status).toBe(403);
      expect(await availRes.json()).toMatchObject({ code: "TURF_UNPUBLISHED" });

      const bookRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/draft-turf/bookings", {
          method: "POST",
          token: playerToken,
          body: {
            courtId: "court_1",
            sport: "FOOTBALL",
            date: FUTURE_DATE,
            startTime: "10:00",
            endTime: "11:00",
            userName: "Player One",
            userPhone: "9876543210",
          },
        }),
        { params: Promise.resolve({ turfId: "draft-turf" }) },
      );
      expect(bookRes.status).toBe(403);
      expect(await bookRes.json()).toMatchObject({ code: "TURF_UNPUBLISHED" });

      // Also block if status is published but subscription is not active
      seedTurfFixture(db, {
        turfId: "lapsed-turf",
        slug: "lapsed-arena",
        ownerUid: "owner-1",
        status: "published",
        subscriptionStatus: "on_hold",
      });
      const lapsedBookRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/lapsed-turf/bookings", {
          method: "POST",
          token: playerToken,
          body: {
            courtId: "court_1",
            sport: "FOOTBALL",
            date: FUTURE_DATE,
            startTime: "10:00",
            endTime: "11:00",
            userName: "Player One",
            userPhone: "9876543210",
          },
        }),
        { params: Promise.resolve({ turfId: "lapsed-turf" }) },
      );
      expect(lapsedBookRes.status).toBe(403);
      expect(await lapsedBookRes.json()).toMatchObject({
        code: "TURF_UNPUBLISHED",
      });
    });

    it("never leaks adminDetails.email, ownerUid, or Dodo billing IDs in GET /api/turfs or GET /api/turfs/by-slug/[slug]", async () => {
      seedTurfFixture(db, {
        turfId: "pub-turf",
        slug: "pub-arena",
        name: "Public Arena",
        ownerUid: "owner-1",
        ownerEmail: "private-admin-email@example.com",
        status: "published",
        subscriptionStatus: "active",
        subscriptionId: "sub_dodo_live_secret",
        customerId: "cus_dodo_live_secret",
        lastCheckoutSessionId: "cs_dodo_live_secret",
        lastEventTimestamp: 1797320000000,
      });

      seedTurfFixture(db, {
        turfId: "hidden-turf",
        slug: "hidden-arena",
        name: "Hidden Arena",
        ownerUid: "owner-1",
        ownerEmail: "hidden-admin-email@example.com",
        status: "unpublished",
        subscriptionStatus: "inactive",
        subscriptionId: "sub_hidden_secret",
      });

      const listRes = await turfsGet(
        makeJsonRequest("http://localhost/api/turfs"),
      );
      expect(listRes.status).toBe(200);
      const listRaw = await listRes.text();
      const listJson = JSON.parse(listRaw) as {
        turfs: Array<Record<string, unknown>>;
      };

      expect(listJson.turfs.map((t) => t.id)).toEqual(["pub-turf"]);
      expect(listRaw).not.toContain("private-admin-email@example.com");
      expect(listRaw).not.toContain("sub_dodo_live_secret");
      expect(listRaw).not.toContain("cus_dodo_live_secret");
      expect(listRaw).not.toContain("cs_dodo_live_secret");
      expect(listRaw).not.toContain("lastEventTimestamp");
      expect(listRaw).not.toContain("owner-1");

      const idsRes = await turfsGet(
        makeJsonRequest(
          "http://localhost/api/turfs?ids=pub-turf,hidden-turf",
        ),
      );
      expect(idsRes.status).toBe(200);
      const idsRaw = await idsRes.text();
      const idsJson = JSON.parse(idsRaw) as {
        turfs: Array<Record<string, unknown>>;
      };
      expect(idsJson.turfs).toHaveLength(2);
      const hiddenEntry = idsJson.turfs.find((t) => t.id === "hidden-turf");
      expect(hiddenEntry).toEqual({
        id: "hidden-turf",
        name: "Hidden Arena",
        slug: "hidden-arena",
        status: "unpublished",
      });
      expect(idsRaw).not.toContain("private-admin-email@example.com");
      expect(idsRaw).not.toContain("hidden-admin-email@example.com");
      expect(idsRaw).not.toContain("sub_dodo_live_secret");
      expect(idsRaw).not.toContain("cus_dodo_live_secret");
      expect(idsRaw).not.toContain("cs_dodo_live_secret");

      const slugRes = await bySlugGet(
        makeJsonRequest("http://localhost/api/turfs/by-slug/pub-arena"),
        { params: Promise.resolve({ slug: "pub-arena" }) },
      );
      expect(slugRes.status).toBe(200);
      const slugRaw = await slugRes.text();
      const slugJson = JSON.parse(slugRaw) as {
        turf: Record<string, unknown>;
      };

      expect(slugJson.turf.status).toBe("published");
      expect(slugJson.turf.adminDetails).toEqual({ phone: "9876543210" });
      expect(slugJson.turf.paymentConfig).toEqual({
        upiId: "pub-arena@okaxis",
        qrImageUrl: "https://res.cloudinary.com/demo/image/upload/qr.png",
        advancePaymentAmount: 70,
      });
      expect(slugJson.turf).not.toHaveProperty("subscription");
      expect(slugJson.turf).not.toHaveProperty("ownerUid");
      expect(slugRaw).not.toContain("private-admin-email@example.com");
      expect(slugRaw).not.toContain("sub_dodo_live_secret");
      expect(slugRaw).not.toContain("cus_dodo_live_secret");
      expect(slugRaw).not.toContain("cs_dodo_live_secret");
      expect(slugRaw).not.toContain("lastEventTimestamp");
    });
  });

  describe("published booking creation, pricing parity, conflict & concurrency", () => {
    beforeEach(() => {
      seedTurfFixture(db, {
        turfId: "live-turf",
        slug: "live-arena",
        name: "Live Arena",
        ownerUid: "owner-1",
        status: "published",
        subscriptionStatus: "active",
        advancePaymentAmount: 150,
        timezone: "Asia/Kolkata",
        courts: [
          {
            id: "court_1",
            name: "Full Ground",
            type: "GROUND",
            allowedSports: ["FOOTBALL", "CRICKET"],
            isActive: true,
            pricePerHour: 1200,
            sportPrices: { FOOTBALL: 1600, CRICKET: 1200 },
            conflictingCourtIds: ["court_2"],
            displayOrder: 1,
          },
          {
            id: "court_2",
            name: "Half Pitch A",
            type: "COURT",
            allowedSports: ["CRICKET", "BADMINTON"],
            isActive: true,
            pricePerHour: 800,
            conflictingCourtIds: ["court_1"],
            displayOrder: 2,
          },
        ],
      });
    });

    it("creates bookings matching calculateBookingPrice and preserves UPI/QR flow without Dodo credentials", async () => {
      delete process.env.DODO_PAYMENTS_API_KEY;

      // Also verify public projection preserves turf UPI ID & QR image for customer booking flow
      const publicRes = await bySlugGet(
        makeJsonRequest("http://localhost/api/turfs/by-slug/live-arena"),
        { params: Promise.resolve({ slug: "live-arena" }) },
      );
      expect(publicRes.status).toBe(200);
      const publicTurf = (
        (await publicRes.json()) as { turf: Record<string, unknown> }
      ).turf;
      expect(publicTurf.paymentConfig).toEqual({
        upiId: "live-arena@okaxis",
        qrImageUrl: "https://res.cloudinary.com/demo/image/upload/qr.png",
        advancePaymentAmount: 150,
      });

      const turfDoc = db.dump("turfs/live-turf") as unknown as TurfDocument;
      const court1 = db.dump(
        "turfs/live-turf/courts/court_1",
      ) as unknown as Court;
      const startUtc = turfLocalSlotToUtc(FUTURE_DATE, "18:00", "Asia/Kolkata");
      const endUtc = turfLocalSlotToUtc(FUTURE_DATE, "19:30", "Asia/Kolkata");
      const expectedPrice = calculateBookingPrice({
        sport: "FOOTBALL",
        startTime: startUtc,
        endTime: endUtc,
        turf: turfDoc,
        court: court1,
      });
      expect(expectedPrice.totalAmount).toBe(2400);
      expect(expectedPrice.reservationFee).toBe(150);
      expect(expectedPrice.remainingAmount).toBe(2250);

      const res = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/live-turf/bookings", {
          method: "POST",
          token: playerToken,
          body: {
            courtId: "court_1",
            sport: "FOOTBALL",
            date: FUTURE_DATE,
            startTime: "18:00",
            endTime: "19:30",
            userName: "Rohan Verma",
            userPhone: "9876543210",
            paymentScreenshotUrl:
              "https://res.cloudinary.com/demo/image/upload/upi-proof.png",
          },
        }),
        { params: Promise.resolve({ turfId: "live-turf" }) },
      );

      expect(res.status).toBe(201);
      const body = (await res.json()) as { booking: Record<string, unknown> };
      expect(body.booking.totalAmount).toBe(expectedPrice.totalAmount);
      expect(body.booking.reservationFee).toBe(expectedPrice.reservationFee);
      expect(body.booking.remainingAmount).toBe(expectedPrice.remainingAmount);
      expect(body.booking.status).toBe("PAYMENT_SUBMITTED");
      expect(body.booking.paymentStatus).toBe("SUBMITTED");
      expect(body.booking.startTime).toBe(startUtc.getTime());
      expect(body.booking.endTime).toBe(endUtc.getTime());

      // Availability reflects the occupied slot
      const availRes = await availabilityGet(
        makeJsonRequest(
          `http://localhost/api/turfs/live-turf/availability?date=${FUTURE_DATE}`,
        ),
        { params: Promise.resolve({ turfId: "live-turf" }) },
      );
      expect(availRes.status).toBe(200);
      const availBody = (await availRes.json()) as {
        slots: Array<Record<string, unknown>>;
      };
      expect(availBody.slots).toEqual([
        {
          courtId: "court_1",
          sport: "FOOTBALL",
          startHour: 18,
          endHour: 19.5,
          status: "PAYMENT_SUBMITTED",
        },
      ]);

      // Daily stats updated atomically
      const stats = db.dump(`turfs/live-turf/dailyStats/${FUTURE_DATE}`);
      expect(stats?.bookingCount).toBe(1);
      expect(stats?.totalRevenue).toBe(2400);
      expect(stats?.pendingReview).toBe(2400);

      // Turf paymentConfig remains intact
      const storedTurf = db.dump("turfs/live-turf");
      expect(storedTurf?.paymentConfig).toEqual({
        upiId: "live-arena@okaxis",
        qrImageUrl: "https://res.cloudinary.com/demo/image/upload/qr.png",
        advancePaymentAmount: 150,
      });
    });

    it("rejects overlapping slots and conflictingCourtIds overlaps with 409 SLOT_CONFLICT", async () => {
      const firstRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/live-turf/bookings", {
          method: "POST",
          token: playerToken,
          body: {
            courtId: "court_1",
            sport: "FOOTBALL",
            date: FUTURE_DATE,
            startTime: "10:00",
            endTime: "12:00",
            userName: "Player One",
            userPhone: "9876543210",
          },
        }),
        { params: Promise.resolve({ turfId: "live-turf" }) },
      );
      expect(firstRes.status).toBe(201);

      // Same court partial overlap
      const sameCourtOverlap = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/live-turf/bookings", {
          method: "POST",
          token: player2Token,
          body: {
            courtId: "court_1",
            sport: "CRICKET",
            date: FUTURE_DATE,
            startTime: "11:00",
            endTime: "13:00",
            userName: "Player Two",
            userPhone: "9876543211",
          },
        }),
        { params: Promise.resolve({ turfId: "live-turf" }) },
      );
      expect(sameCourtOverlap.status).toBe(409);
      expect(await sameCourtOverlap.json()).toMatchObject({
        code: "SLOT_CONFLICT",
      });

      // Conflicting court overlap (court_2 conflicts with court_1)
      const conflictingCourtRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/live-turf/bookings", {
          method: "POST",
          token: player2Token,
          body: {
            courtId: "court_2",
            sport: "BADMINTON",
            date: FUTURE_DATE,
            startTime: "10:30",
            endTime: "11:30",
            userName: "Player Two",
            userPhone: "9876543211",
          },
        }),
        { params: Promise.resolve({ turfId: "live-turf" }) },
      );
      expect(conflictingCourtRes.status).toBe(409);
      expect(await conflictingCourtRes.json()).toMatchObject({
        code: "SLOT_CONFLICT",
      });

      // Adjacent non-overlapping slot succeeds (12:00 - 13:00)
      const adjacentRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/live-turf/bookings", {
          method: "POST",
          token: player2Token,
          body: {
            courtId: "court_2",
            sport: "BADMINTON",
            date: FUTURE_DATE,
            startTime: "12:00",
            endTime: "13:00",
            userName: "Player Two",
            userPhone: "9876543211",
          },
        }),
        { params: Promise.resolve({ turfId: "live-turf" }) },
      );
      expect(adjacentRes.status).toBe(201);
      const adjacentJson = (await adjacentRes.json()) as {
        booking: { startTime: number; endTime: number; totalAmount: number };
      };
      expect(adjacentJson.booking.totalAmount).toBe(800);
      expect(timestampToMillis(adjacentJson.booking.startTime)).toBe(
        turfLocalSlotToUtc(FUTURE_DATE, "12:00", "Asia/Kolkata").getTime(),
      );
    });

    it("prevents concurrent double-booking races on the exact same slot (1 succeeds, 1 gets 409)", async () => {
      const [res1, res2] = await Promise.all([
        bookingsPost(
          makeJsonRequest("http://localhost/api/turfs/live-turf/bookings", {
            method: "POST",
            token: playerToken,
            body: {
              courtId: "court_1",
              sport: "FOOTBALL",
              date: FUTURE_DATE,
              startTime: "15:00",
              endTime: "16:00",
              userName: "Racer 1",
              userPhone: "9876543210",
            },
          }),
          { params: Promise.resolve({ turfId: "live-turf" }) },
        ),
        bookingsPost(
          makeJsonRequest("http://localhost/api/turfs/live-turf/bookings", {
            method: "POST",
            token: player2Token,
            body: {
              courtId: "court_1",
              sport: "FOOTBALL",
              date: FUTURE_DATE,
              startTime: "15:00",
              endTime: "16:00",
              userName: "Racer 2",
              userPhone: "9876543211",
            },
          }),
          { params: Promise.resolve({ turfId: "live-turf" }) },
        ),
      ]);

      const statuses = [res1.status, res2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const conflictRes = res1.status === 409 ? res1 : res2;
      expect(await conflictRes.json()).toMatchObject({ code: "SLOT_CONFLICT" });

      const bookingsSnap = await db
        .collection("turfs/live-turf/bookings")
        .where("date", "==", FUTURE_DATE)
        .get();
      expect(bookingsSnap.size).toBe(1);
    });
  });
});
