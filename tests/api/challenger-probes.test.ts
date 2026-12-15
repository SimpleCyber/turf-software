import { v2 as cloudinary } from "cloudinary";
import { Webhook } from "standardwebhooks";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { POST as claimInvitesPost } from "@/app/api/auth/claim-invites/route";
import { GET as billingStatusGet } from "@/app/api/billing/status/route";
import {
  DELETE as superAdminSummaryDelete,
  PATCH as superAdminSummaryPatch,
  POST as superAdminSummaryPost,
  PUT as superAdminSummaryPut,
} from "@/app/api/super-admin/summary/route";
import {
  DELETE as superAdminTurfsDelete,
  PATCH as superAdminTurfsPatch,
  POST as superAdminTurfsPost,
  PUT as superAdminTurfsPut,
} from "@/app/api/super-admin/turfs/route";
import { PATCH as bookingDetailPatch } from "@/app/api/turfs/[turfId]/bookings/[bookingId]/route";
import { POST as bookingsPost } from "@/app/api/turfs/[turfId]/bookings/route";
import { PATCH as courtDetailPatch } from "@/app/api/turfs/[turfId]/courts/[courtId]/route";
import { POST as courtsPost } from "@/app/api/turfs/[turfId]/courts/route";
import { PATCH as settingsPatch } from "@/app/api/turfs/[turfId]/settings/route";
import {
  DELETE as subAdminsDelete,
  PATCH as subAdminsPatch,
  POST as subAdminsPost,
} from "@/app/api/turfs/[turfId]/sub-admins/route";
import { POST as uploadPost } from "@/app/api/upload/route";
import { POST as dodoWebhookPost } from "@/app/api/webhooks/dodo/route";
import { setTestDodoClient } from "@/lib/server/dodo";
import {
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

const TEST_WEBHOOK_SECRET =
  "whsec_" +
  Buffer.from("challenger-webhook-secret-32-byte!").toString("base64");

function makeSignedWebhookRequest(
  payload: Record<string, unknown>,
  options: {
    webhookId: string;
    timestampMs: number;
    secret?: string;
    rawBodyOverride?: string;
  },
): Request {
  const rawBody = options.rawBodyOverride ?? JSON.stringify(payload);
  const tsDate = new Date(options.timestampMs);
  const signer = new Webhook(options.secret ?? TEST_WEBHOOK_SECRET);
  const signature = signer.sign(options.webhookId, tsDate, rawBody);
  const unixSeconds = String(Math.floor(tsDate.getTime() / 1000));

  return new Request("http://localhost/api/webhooks/dodo", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "webhook-id": options.webhookId,
      "webhook-timestamp": unixSeconds,
      "webhook-signature": signature,
    },
    body: rawBody,
  });
}

describe("Gate 2 Challenger Probes: Security, Concurrency, Timezones & Webhooks", () => {
  const originalEnv = {
    DODO_PAYMENTS_API_KEY: process.env.DODO_PAYMENTS_API_KEY,
    DODO_PAYMENTS_PRODUCT_ID: process.env.DODO_PAYMENTS_PRODUCT_ID,
    DODO_PAYMENTS_WEBHOOK_SECRET: process.env.DODO_PAYMENTS_WEBHOOK_SECRET,
    CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
  };

  let env: ReturnType<typeof createTestFirebaseEnvironment>;
  let db: InMemoryFirestore;
  let auth: InMemoryAuth;

  let ownerAToken: string;
  let playerToken: string;
  let player2Token: string;

  beforeEach(() => {
    env = createTestFirebaseEnvironment();
    db = env.db;
    auth = env.auth;

    process.env.DODO_PAYMENTS_API_KEY = "dodo_test_challenger";
    process.env.DODO_PAYMENTS_PRODUCT_ID = "pdt_test_challenger";
    process.env.DODO_PAYMENTS_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;

    ownerAToken = auth.seedUser({
      uid: "owner-a",
      email: "ownera@example.com",
      name: "Owner A",
      emailVerified: true,
    });
    auth.seedUser({
      uid: "owner-b",
      email: "ownerb@example.com",
      name: "Owner B",
      emailVerified: true,
    });
    playerToken = auth.seedUser({
      uid: "player-1",
      email: "player1@example.com",
      name: "Player 1",
      emailVerified: true,
    });
    player2Token = auth.seedUser({
      uid: "player-2",
      email: "player2@example.com",
      name: "Player 2",
      emailVerified: true,
    });

    seedTurfFixture(db, {
      turfId: "turf-a",
      slug: "turf-a-arena",
      name: "Turf A",
      ownerUid: "owner-a",
      ownerEmail: "ownera@example.com",
      status: "published",
      subscriptionStatus: "active",
      timezone: "Asia/Kolkata",
      openHour: 0,
      closeHour: 24,
      courts: [
        {
          id: "court_1",
          name: "Full Ground",
          type: "GROUND",
          allowedSports: ["FOOTBALL", "CRICKET"],
          isActive: true,
          pricePerHour: 1000,
          conflictingCourtIds: ["court_2"],
          displayOrder: 1,
        },
        {
          id: "court_2",
          name: "Half Pitch",
          type: "COURT",
          allowedSports: ["CRICKET", "BADMINTON"],
          isActive: true,
          pricePerHour: 600,
          conflictingCourtIds: ["court_1"],
          displayOrder: 2,
        },
      ],
    });

    seedTurfFixture(db, {
      turfId: "turf-b",
      slug: "turf-b-arena",
      name: "Turf B",
      ownerUid: "owner-b",
      ownerEmail: "ownerb@example.com",
      status: "published",
      subscriptionStatus: "active",
      timezone: "America/New_York",
      openHour: 0,
      closeHour: 24,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    setTestDodoClient(null);
    env.reset();
    for (const [key, val] of Object.entries(originalEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
  });

  afterAll(() => {
    env.teardown();
  });

  describe("1. Security / IDOR / Privilege Escalation Probes", () => {
    it("ignores forged turfId in JSON body of POST /bookings and POST /courts (no cross-tenant write)", async () => {
      const bookRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-a/bookings", {
          method: "POST",
          token: playerToken,
          body: {
            turfId: "turf-b", // Forged tenant ID
            courtId: "court_1",
            sport: "FOOTBALL",
            date: "2099-12-20",
            startTime: "10:00",
            endTime: "11:00",
            userName: "Player 1",
            userPhone: "9876543210",
          },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(bookRes.status).toBe(201);
      const bookJson = (await bookRes.json()) as {
        booking: { id: string; turfId: string };
      };
      expect(bookJson.booking.turfId).toBe("turf-a");
      expect(db.dump(`turfs/turf-b/bookings/${bookJson.booking.id}`)).toBeUndefined();

      const courtRes = await courtsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-a/courts", {
          method: "POST",
          token: ownerAToken,
          body: {
            turfId: "turf-b", // Forged tenant ID
            name: "Court 3",
            type: "COURT",
            allowedSports: ["BADMINTON"],
            pricePerHour: 500,
            conflictingCourtIds: ["court_1", "turf-b-foreign-court"],
          },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(courtRes.status).toBe(201);
      const courtJson = (await courtRes.json()) as {
        court: { id: string; turfId: string; conflictingCourtIds: string[] };
      };
      expect(courtJson.court.turfId).toBe("turf-a");
      expect(courtJson.court.conflictingCourtIds).toEqual(["court_1"]);
      expect(db.dump(`turfs/turf-b/courts/${courtJson.court.id}`)).toBeUndefined();

      // PATCH /courts/[courtId] also filters out foreign court IDs
      const patchCourtRes = await courtDetailPatch(
        makeJsonRequest(
          `http://localhost/api/turfs/turf-a/courts/${courtJson.court.id}`,
          {
            method: "PATCH",
            token: ownerAToken,
            body: {
              conflictingCourtIds: ["turf-b-court-x"],
            },
          },
        ),
        {
          params: Promise.resolve({
            turfId: "turf-a",
            courtId: courtJson.court.id,
          }),
        },
      );
      expect(patchCourtRes.status).toBe(200);
      expect(
        ((await patchCourtRes.json()) as { court: { conflictingCourtIds: string[] } })
          .court.conflictingCourtIds,
      ).toEqual([]);
    });

    it("prevents primary turf_admin self-downgrade/deletion and blocks sub-admin payment leaks on PATCH /bookings/[id]", async () => {
      // Primary turf_admin cannot downgrade or remove themselves via /sub-admins
      const selfPost = await subAdminsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-a/sub-admins", {
          method: "POST",
          token: ownerAToken,
          body: {
            email: "ownera@example.com",
            permissions: { canViewBookings: true },
          },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(selfPost.status).toBe(403);

      const selfPatch = await subAdminsPatch(
        makeJsonRequest("http://localhost/api/turfs/turf-a/sub-admins", {
          method: "PATCH",
          token: ownerAToken,
          body: { targetUid: "owner-a", isActive: false },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(selfPatch.status).toBe(403);

      const selfDelete = await subAdminsDelete(
        makeJsonRequest(
          "http://localhost/api/turfs/turf-a/sub-admins?uid=owner-a",
          { method: "DELETE", token: ownerAToken },
        ),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(selfDelete.status).toBe(403);

      // Sub-admin with canManageBookings=true & canViewPayments=false must NOT receive paymentScreenshotUrl on PATCH
      const opsToken = auth.seedUser({
        uid: "ops-sub",
        email: "ops@example.com",
      });
      seedSubAdminMember(db, {
        turfId: "turf-a",
        uid: "ops-sub",
        email: "ops@example.com",
        permissions: {
          canViewBookings: true,
          canManageBookings: true,
          canViewPayments: false,
        },
      });

      db.seed("turfs/turf-a/bookings/bk-pay-1", {
        id: "bk-pay-1",
        turfId: "turf-a",
        userId: "player-1",
        userName: "Player 1",
        userPhone: "9876543210",
        courtId: "court_1",
        sport: "FOOTBALL",
        date: "2099-12-20",
        startTime: InMemoryTimestamp.fromMillis(Date.UTC(2099, 11, 20, 4, 30)),
        endTime: InMemoryTimestamp.fromMillis(Date.UTC(2099, 11, 20, 5, 30)),
        status: "PAYMENT_SUBMITTED",
        totalAmount: 1000,
        reservationFee: 70,
        remainingAmount: 930,
        isRemainingPaid: false,
        paymentScreenshotUrl: "https://res.cloudinary.com/demo/secret-proof.png",
        paymentStatus: "SUBMITTED",
        createdAt: InMemoryTimestamp.now(),
        updatedAt: InMemoryTimestamp.now(),
      });

      const approveRes = await bookingDetailPatch(
        makeJsonRequest("http://localhost/api/turfs/turf-a/bookings/bk-pay-1", {
          method: "PATCH",
          token: opsToken,
          body: { action: "APPROVE" },
        }),
        { params: Promise.resolve({ turfId: "turf-a", bookingId: "bk-pay-1" }) },
      );
      expect(approveRes.status).toBe(200);
      const approveBody = (await approveRes.json()) as {
        booking: Record<string, unknown>;
      };
      expect(approveBody.booking).not.toHaveProperty("paymentScreenshotUrl");
      expect(approveBody.booking).not.toHaveProperty("paymentStatus");
      expect(approveBody.booking).not.toHaveProperty("reviewedBy");
    });

    it("blocks sub-admin with canManageSettings from clearing/updating paymentConfig even with empty object", async () => {
      const settingsSubToken = auth.seedUser({
        uid: "settings-sub",
        email: "settings-sub@example.com",
      });
      seedSubAdminMember(db, {
        turfId: "turf-a",
        uid: "settings-sub",
        email: "settings-sub@example.com",
        permissions: {
          canManageSettings: true,
          canManageQrUpi: false,
        },
      });

      const res = await settingsPatch(
        makeJsonRequest("http://localhost/api/turfs/turf-a/settings", {
          method: "PATCH",
          token: settingsSubToken,
          body: { paymentConfig: {} },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(res.status).toBe(403);
    });

    it("[REGRESSION] PATCH /api/turfs/[turfId]/settings clears an existing qrImageUrl when given empty string", async () => {
      expect(
        (db.dump("turfs/turf-a")?.paymentConfig as Record<string, unknown>)
          ?.qrImageUrl,
      ).toBe("https://res.cloudinary.com/demo/image/upload/qr.png");

      const res = await settingsPatch(
        makeJsonRequest("http://localhost/api/turfs/turf-a/settings", {
          method: "PATCH",
          token: ownerAToken,
          body: { paymentConfig: { qrImageUrl: "" } },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        turf: { paymentConfig: { qrImageUrl?: string; upiId: string } };
      };
      expect(body.turf.paymentConfig.qrImageUrl).toBeUndefined();
      expect(body.turf.paymentConfig.upiId).toBe("turf-a-arena@okaxis");
      expect(
        (db.dump("turfs/turf-a")?.paymentConfig as Record<string, unknown>)
          ?.qrImageUrl,
      ).toBeUndefined();
    });

    it("blocks unverified claim-invites and rejects all write methods on /api/super-admin/*", async () => {
      db.seed("turfs/turf-a/invites/unverified@example.com", {
        email: "unverified@example.com",
        turfId: "turf-a",
        turfName: "Turf A",
        slug: "turf-a-arena",
        role: "sub_admin",
        permissions: { canViewBookings: true, canManageSubAdmins: false },
        invitedBy: "owner-a",
        status: "pending",
        createdAt: InMemoryTimestamp.now(),
        updatedAt: InMemoryTimestamp.now(),
      });

      const unverifiedToken = auth.seedUser({
        uid: "unverified-user",
        email: "unverified@example.com",
        emailVerified: false,
      });

      const claimRes = await claimInvitesPost(
        makeJsonRequest("http://localhost/api/auth/claim-invites", {
          method: "POST",
          token: unverifiedToken,
        }),
      );
      expect(claimRes.status).toBe(200);
      expect(await claimRes.json()).toEqual({ claimedTurfIds: [] });
      expect(db.dump("turfs/turf-a/members/unverified-user")).toBeUndefined();

      const writes = await Promise.all([
        superAdminSummaryPost(),
        superAdminSummaryPut(),
        superAdminSummaryPatch(),
        superAdminSummaryDelete(),
        superAdminTurfsPost(),
        superAdminTurfsPut(),
        superAdminTurfsPatch(),
        superAdminTurfsDelete(),
      ]);
      for (const r of writes) {
        expect(r.status).toBe(405);
      }
    });

    it("POST /api/upload rejects unauthenticated, >5MB payloads, and non-image MIME types", async () => {
      process.env.CLOUDINARY_CLOUD_NAME = "demo";
      process.env.CLOUDINARY_API_KEY = "123456";
      process.env.CLOUDINARY_API_SECRET = "secret";

      const unauthRes = await uploadPost(
        new Request("http://localhost/api/upload", { method: "POST" }),
      );
      expect(unauthRes.status).toBe(401);

      const oversizedForm = new FormData();
      oversizedForm.append(
        "file",
        new File(
          [new Uint8Array(5 * 1024 * 1024 + 1)],
          "huge.png",
          { type: "image/png" },
        ),
      );
      const oversizedRes = await uploadPost(
        new Request("http://localhost/api/upload", {
          method: "POST",
          headers: { authorization: `Bearer ${playerToken}` },
          body: oversizedForm,
        }),
      );
      expect(oversizedRes.status).toBe(400);
      expect(await oversizedRes.json()).toMatchObject({
        code: "FILE_TOO_LARGE",
      });

      const svgForm = new FormData();
      svgForm.append(
        "file",
        new File(["<svg onload=alert(1)></svg>"], "xss.svg", {
          type: "image/svg+xml",
        }),
      );
      const svgRes = await uploadPost(
        new Request("http://localhost/api/upload", {
          method: "POST",
          headers: { authorization: `Bearer ${playerToken}` },
          body: svgForm,
        }),
      );
      expect(svgRes.status).toBe(400);
      expect(await svgRes.json()).toMatchObject({
        code: "INVALID_FILE_TYPE",
      });
    });

    it("[REGRESSION] POST /api/upload rejects spoofed MIME type (HTML/SVG bytes labeled image/png) via magic-byte verification", async () => {
      process.env.CLOUDINARY_CLOUD_NAME = "demo";
      process.env.CLOUDINARY_API_KEY = "123456";
      process.env.CLOUDINARY_API_SECRET = "secret";

      const uploadSpy = vi
        .spyOn(cloudinary.uploader, "upload_stream")
        .mockImplementation(((_opts: unknown, cb: (err: unknown, res: unknown) => void) => {
          return {
            end: () =>
              cb(null, {
                secure_url: "https://res.cloudinary.com/demo/spoofed.png",
                public_id: "spoofed",
              }),
          } as unknown as ReturnType<typeof cloudinary.uploader.upload_stream>;
        }) as unknown as typeof cloudinary.uploader.upload_stream);

      const spoofedForm = new FormData();
      spoofedForm.append(
        "file",
        new File(["<html><script>alert(1)</script></html>"], "evil.png", {
          type: "image/png",
        }),
      );

      const spoofedRes = await uploadPost(
        new Request("http://localhost/api/upload", {
          method: "POST",
          headers: { authorization: `Bearer ${playerToken}` },
          body: spoofedForm,
        }),
      );

      expect(uploadSpy).not.toHaveBeenCalled();
      expect(spoofedRes.status).toBe(400);
    });
  });

  describe("2. Booking Concurrency, Midnight/Duration, Timezone & DST Edge Probes", () => {
    it("rejects negative duration, same-hour zero duration, and non-15-min increments with 400", async () => {
      const invalidWindows = [
        { startTime: "15:00", endTime: "14:00" },
        { startTime: "14:00", endTime: "14:00" },
        { startTime: "14:00", endTime: "14:10" },
        { startTime: "24:00", endTime: "00:00" },
      ];

      for (const win of invalidWindows) {
        const res = await bookingsPost(
          makeJsonRequest("http://localhost/api/turfs/turf-a/bookings", {
            method: "POST",
            token: playerToken,
            body: {
              courtId: "court_1",
              sport: "FOOTBALL",
              date: "2099-12-20",
              ...win,
              userName: "Player 1",
              userPhone: "9876543210",
            },
          }),
          { params: Promise.resolve({ turfId: "turf-a" }) },
        );
        expect(res.status, `${win.startTime}-${win.endTime}`).toBe(400);
      }
    });

    it("[REGRESSION] rejects 00:00 -> 00:00 zero-duration slots on a 24h turf with 400", async () => {
      const res = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-a/bookings", {
          method: "POST",
          token: playerToken,
          body: {
            courtId: "court_1",
            sport: "FOOTBALL",
            date: "2099-12-20",
            startTime: "00:00",
            endTime: "00:00",
            userName: "Player 1",
            userPhone: "9876543210",
          },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );

      expect(res.status).toBe(400);
    });

    it("[REGRESSION] returns 400 (not 500) on America/New_York DST spring-forward nonexistent hour (01:00 -> 02:00)", async () => {
      // 2099-03-08 is the second Sunday of March (America/New_York springs forward 02:00 -> 03:00).
      const res = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-b/bookings", {
          method: "POST",
          token: playerToken,
          body: {
            courtId: "court_1",
            sport: "FOOTBALL",
            date: "2099-03-08",
            startTime: "01:00",
            endTime: "02:00",
            userName: "Player 1",
            userPhone: "9876543210",
          },
        }),
        { params: Promise.resolve({ turfId: "turf-b" }) },
      );

      expect(res.status).toBe(400);
    });

    it("enforces past-slot rejection accurately in Asia/Kolkata (+05:30) vs America/New_York (-05:00) at the same UTC instant", async () => {
      vi.useFakeTimers();
      // 2099-12-20T18:45:00Z:
      // - Asia/Kolkata:    2099-12-21 00:15
      // - America/New_York: 2099-12-20 13:45
      vi.setSystemTime(new Date("2099-12-20T18:45:00.000Z"));

      // In IST, 2099-12-20 23:00-24:00 is already in the past -> 400 PAST_SLOT
      const istPastRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-a/bookings", {
          method: "POST",
          token: playerToken,
          body: {
            courtId: "court_1",
            sport: "FOOTBALL",
            date: "2099-12-20",
            startTime: "23:00",
            endTime: "00:00",
            userName: "Player 1",
            userPhone: "9876543210",
          },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(istPastRes.status).toBe(400);
      expect(await istPastRes.json()).toMatchObject({ code: "PAST_SLOT" });

      // In NY, 2099-12-20 13:00-14:00 is 45m in the past -> 400 PAST_SLOT
      const nyPastRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-b/bookings", {
          method: "POST",
          token: playerToken,
          body: {
            courtId: "court_1",
            sport: "FOOTBALL",
            date: "2099-12-20",
            startTime: "13:00",
            endTime: "14:00",
            userName: "Player 1",
            userPhone: "9876543210",
          },
        }),
        { params: Promise.resolve({ turfId: "turf-b" }) },
      );
      expect(nyPastRes.status).toBe(400);
      expect(await nyPastRes.json()).toMatchObject({ code: "PAST_SLOT" });

      // In NY, 2099-12-20 14:00-15:00 is 15m in the future -> 201
      const nyFutureRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-b/bookings", {
          method: "POST",
          token: playerToken,
          body: {
            courtId: "court_1",
            sport: "FOOTBALL",
            date: "2099-12-20",
            startTime: "14:00",
            endTime: "15:00",
            userName: "Player 1",
            userPhone: "9876543210",
          },
        }),
        { params: Promise.resolve({ turfId: "turf-b" }) },
      );
      expect(nyFutureRes.status).toBe(201);
    });

    it("serializes concurrent conflictingCourtIds multi-court booking races (only 1 succeeds, other gets 409)", async () => {
      const [r1, r2] = await Promise.all([
        bookingsPost(
          makeJsonRequest("http://localhost/api/turfs/turf-a/bookings", {
            method: "POST",
            token: playerToken,
            body: {
              courtId: "court_1",
              sport: "FOOTBALL",
              date: "2099-12-25",
              startTime: "18:00",
              endTime: "19:00",
              userName: "Racer 1",
              userPhone: "9876543210",
            },
          }),
          { params: Promise.resolve({ turfId: "turf-a" }) },
        ),
        bookingsPost(
          makeJsonRequest("http://localhost/api/turfs/turf-a/bookings", {
            method: "POST",
            token: player2Token,
            body: {
              courtId: "court_2", // Conflicts with court_1
              sport: "BADMINTON",
              date: "2099-12-25",
              startTime: "18:00",
              endTime: "19:00",
              userName: "Racer 2",
              userPhone: "9876543211",
            },
          }),
          { params: Promise.resolve({ turfId: "turf-a" }) },
        ),
      ]);

      expect([r1.status, r2.status].sort((a, b) => a - b)).toEqual([201, 409]);
    });

    it("[REGRESSION] rejects approving an expired HOLDING booking after another player booked the slot with 409", async () => {
      const slotStart = InMemoryTimestamp.fromMillis(
        Date.UTC(2099, 11, 26, 10, 0),
      );
      const slotEnd = InMemoryTimestamp.fromMillis(
        Date.UTC(2099, 11, 26, 11, 0),
      );
      const expiredHoldMs = Date.now() - 20 * 60 * 1000;

      // Seed an expired HOLDING booking from 20 minutes ago
      db.seed("turfs/turf-a/bookings/bk-expired-hold", {
        id: "bk-expired-hold",
        turfId: "turf-a",
        userId: "player-1",
        userName: "Old Holder",
        userPhone: "9876543210",
        courtId: "court_1",
        sport: "FOOTBALL",
        date: "2099-12-26",
        startTime: slotStart,
        endTime: slotEnd,
        status: "HOLDING",
        totalAmount: 1000,
        reservationFee: 70,
        remainingAmount: 930,
        isRemainingPaid: false,
        paymentStatus: "PENDING",
        createdAt: InMemoryTimestamp.fromMillis(expiredHoldMs),
        updatedAt: InMemoryTimestamp.fromMillis(expiredHoldMs),
      });

      // Because hold expired, player-2 legitimately books the same slot (15:30-16:30 IST = 10:00-11:00 UTC)
      const newBookRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-a/bookings", {
          method: "POST",
          token: player2Token,
          body: {
            courtId: "court_1",
            sport: "FOOTBALL",
            date: "2099-12-26",
            startTime: "15:30",
            endTime: "16:30",
            userName: "Player 2",
            userPhone: "9876543211",
          },
        }),
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(newBookRes.status).toBe(201);

      // Now admin calls APPROVE on the expired HOLDING booking
      const approveExpiredRes = await bookingDetailPatch(
        makeJsonRequest(
          "http://localhost/api/turfs/turf-a/bookings/bk-expired-hold",
          {
            method: "PATCH",
            token: ownerAToken,
            body: { action: "APPROVE" },
          },
        ),
        {
          params: Promise.resolve({
            turfId: "turf-a",
            bookingId: "bk-expired-hold",
          }),
        },
      );

      expect(approveExpiredRes.status).toBe(409);
    });
  });

  describe("3. Dodo Webhook Replay, Out-of-Order & Metadata Fallback Probes", () => {
    it("handles subscription.active -> stale subscription.on_hold -> payment.failed (no cancel) -> subscriptionId fallback", async () => {
      const tActive = Date.now() - 10_000;
      const tStaleHold = tActive - 60_000;
      const tPayFail = tActive + 2_000;
      const tCancelNoMeta = tActive + 4_000;

      // 1. Activate with metadata.turfId
      const activeRes = await dodoWebhookPost(
        makeSignedWebhookRequest(
          {
            type: "subscription.active",
            data: {
              subscription_id: "sub_probe_1",
              metadata: { turfId: "turf-a" },
            },
          },
          { webhookId: "wh_p_1", timestampMs: tActive },
        ),
      );
      expect(activeRes.status).toBe(200);
      expect(db.dump("turfs/turf-a")?.status).toBe("published");

      // 2. Older subscription.on_hold arrives out-of-order -> ignored as stale
      const staleHoldRes = await dodoWebhookPost(
        makeSignedWebhookRequest(
          {
            type: "subscription.on_hold",
            data: {
              subscription_id: "sub_probe_1",
              metadata: { turfId: "turf-a" },
            },
          },
          { webhookId: "wh_p_2", timestampMs: tStaleHold },
        ),
      );
      expect(staleHoldRes.status).toBe(200);
      expect(await staleHoldRes.json()).toEqual({
        received: true,
        ignored: "stale",
      });
      expect(db.dump("turfs/turf-a")?.status).toBe("published");

      // 3. payment.failed without subscription.cancelled -> sets lastPaymentStatus=failed, leaves turf published
      const payFailRes = await dodoWebhookPost(
        makeSignedWebhookRequest(
          {
            type: "payment.failed",
            data: {
              subscription_id: "sub_probe_1",
              metadata: { turfId: "turf-a" },
            },
          },
          { webhookId: "wh_p_3", timestampMs: tPayFail },
        ),
      );
      expect(payFailRes.status).toBe(200);
      const afterPayFail = db.dump("turfs/turf-a") as {
        status: string;
        subscription: { status: string; lastPaymentStatus: string };
      };
      expect(afterPayFail.status).toBe("published");
      expect(afterPayFail.subscription.status).toBe("active");
      expect(afterPayFail.subscription.lastPaymentStatus).toBe("failed");

      // 4. subscription.cancelled with NO metadata.turfId -> falls back to subscriptionId lookup
      const noMetaCancelRes = await dodoWebhookPost(
        makeSignedWebhookRequest(
          {
            type: "subscription.cancelled",
            data: {
              subscription_id: "sub_probe_1",
            },
          },
          { webhookId: "wh_p_4", timestampMs: tCancelNoMeta },
        ),
      );
      expect(noMetaCancelRes.status).toBe(200);
      expect(await noMetaCancelRes.json()).toEqual({
        received: true,
        turfId: "turf-a",
        status: "unpublished",
      });
      expect(db.dump("turfs/turf-a")?.status).toBe("unpublished");
      expect(db.dump("turfSlugs/turf-a-arena")?.status).toBe("unpublished");
    });

    it("rejects malformed JSON payload even if signed with the valid webhook secret", async () => {
      const badJsonReq = makeSignedWebhookRequest(
        {},
        {
          webhookId: "wh_bad_json",
          timestampMs: Date.now(),
          rawBodyOverride: "{not-valid-json",
        },
      );
      const res = await dodoWebhookPost(badJsonReq);
      expect(res.status).toBe(401);
    });

    it("[REGRESSION] GET /api/billing/status reconciliation syncs adminTurfs.turfStatus when publishing turf", async () => {
      await db.doc("turfs/turf-a").update({
        status: "unpublished",
        "subscription.status": "pending",
        "subscription.subscriptionId": "sub_reconcile_1",
      });
      await db.doc("users/owner-a/adminTurfs/turf-a").update({
        turfStatus: "unpublished",
      });

      setTestDodoClient({
        checkoutSessions: {
          create: vi.fn(),
          retrieve: vi.fn(),
        },
        subscriptions: {
          retrieve: vi.fn(async () => ({
            subscription_id: "sub_reconcile_1",
            status: "active",
            next_billing_date: "2099-02-01T00:00:00.000Z",
          })),
        },
      });

      const res = await billingStatusGet(
        makeJsonRequest("http://localhost/api/billing/status?turfId=turf-a", {
          token: ownerAToken,
        }),
      );
      expect(res.status).toBe(200);
      expect(db.dump("turfs/turf-a")?.status).toBe("published");
      expect(db.dump("turfSlugs/turf-a-arena")?.status).toBe("published");
      expect(db.dump("users/owner-a/adminTurfs/turf-a")?.turfStatus).toBe(
        "published",
      );
    });
  });
});
