import { Webhook } from "standardwebhooks";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as billingCheckoutPost } from "@/app/api/billing/checkout/route";
import { GET as billingStatusGet } from "@/app/api/billing/status/route";
import { POST as bookingsPost } from "@/app/api/turfs/[turfId]/bookings/route";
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
  "whsec_" + Buffer.from("test-webhook-secret-32-bytes-key!").toString("base64");
const WRONG_WEBHOOK_SECRET =
  "whsec_" + Buffer.from("wrong-webhook-secret-32-bytes-ky!").toString("base64");

const FUTURE_DATE = "2099-12-22";

function makeSignedWebhookRequest(
  payload: Record<string, unknown>,
  options: {
    webhookId?: string;
    timestampMs?: number;
    secret?: string;
    rawBodyOverride?: string;
    omitHeaders?: boolean;
  } = {},
): Request {
  const rawBody = JSON.stringify(payload);
  const webhookId = options.webhookId ?? "wh_evt_1";
  const timestampDate = new Date(options.timestampMs ?? Date.now());
  const signer = new Webhook(options.secret ?? TEST_WEBHOOK_SECRET);
  const signature = signer.sign(webhookId, timestampDate, rawBody);
  const unixSeconds = String(Math.floor(timestampDate.getTime() / 1000));

  const headers = new Headers({
    "content-type": "application/json",
  });
  if (!options.omitHeaders) {
    headers.set("webhook-id", webhookId);
    headers.set("webhook-timestamp", unixSeconds);
    headers.set("webhook-signature", signature);
  }

  return new Request("http://localhost/api/webhooks/dodo", {
    method: "POST",
    headers,
    body: options.rawBodyOverride ?? rawBody,
  });
}

describe("Dodo Payments billing & webhook lifecycle integration", () => {
  const originalEnv = {
    DODO_PAYMENTS_API_KEY: process.env.DODO_PAYMENTS_API_KEY,
    DODO_PAYMENTS_PRODUCT_ID: process.env.DODO_PAYMENTS_PRODUCT_ID,
    DODO_PAYMENTS_WEBHOOK_SECRET: process.env.DODO_PAYMENTS_WEBHOOK_SECRET,
    DODO_PAYMENTS_ENVIRONMENT: process.env.DODO_PAYMENTS_ENVIRONMENT,
  };

  let env: ReturnType<typeof createTestFirebaseEnvironment>;
  let db: InMemoryFirestore;
  let auth: InMemoryAuth;

  let ownerAToken: string;
  let ownerBToken: string;
  let subAdminToken: string;
  let playerToken: string;

  beforeEach(() => {
    env = createTestFirebaseEnvironment();
    db = env.db;
    auth = env.auth;

    process.env.DODO_PAYMENTS_API_KEY = "dodo_test_synthetic_key";
    process.env.DODO_PAYMENTS_PRODUCT_ID = "pdt_test_monthly";
    process.env.DODO_PAYMENTS_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;
    process.env.DODO_PAYMENTS_ENVIRONMENT = "test_mode";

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
    subAdminToken = auth.seedUser({
      uid: "sub-a",
      email: "suba@example.com",
      name: "Sub Admin A",
      emailVerified: true,
    });
    playerToken = auth.seedUser({
      uid: "player-1",
      email: "player1@example.com",
      name: "Player One",
      emailVerified: true,
    });

    seedTurfFixture(db, {
      turfId: "turf-a",
      slug: "turf-a-arena",
      name: "Turf A Arena",
      ownerUid: "owner-a",
      ownerEmail: "ownera@example.com",
      status: "unpublished",
      subscriptionStatus: "inactive",
    });

    seedTurfFixture(db, {
      turfId: "turf-b",
      slug: "turf-b-arena",
      name: "Turf B Arena",
      ownerUid: "owner-b",
      ownerEmail: "ownerb@example.com",
      status: "unpublished",
      subscriptionStatus: "inactive",
    });

    seedSubAdminMember(db, {
      turfId: "turf-a",
      uid: "sub-a",
      email: "suba@example.com",
      turfStatus: "unpublished",
      permissions: {
        canViewBookings: true,
        canManageBookings: true,
        canManageCourts: true,
        canViewPayments: true,
        canManageQrUpi: true,
        canViewAnalytics: true,
        canManageSettings: true,
      },
    });
  });

  afterEach(() => {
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

  describe("POST /api/billing/checkout & GET /api/billing/status", () => {
    it("enforces 401/403 RBAC and creates checkout session for turf_admin", async () => {
      const createMock = vi.fn(async () => ({
        session_id: "cs_test_101",
        checkout_url: "https://checkout.dodopayments.com/session/cs_test_101",
      }));
      setTestDodoClient({
        checkoutSessions: {
          create: createMock,
          retrieve: vi.fn(async () => ({
            id: "cs_test_101",
            payment_status: "succeeded",
          })),
        },
      });

      const unauthRes = await billingCheckoutPost(
        makeJsonRequest("http://localhost/api/billing/checkout", {
          method: "POST",
          body: { turfId: "turf-a" },
        }),
      );
      expect(unauthRes.status).toBe(401);

      const subAdminRes = await billingCheckoutPost(
        makeJsonRequest("http://localhost/api/billing/checkout", {
          method: "POST",
          token: subAdminToken,
          body: { turfId: "turf-a" },
        }),
      );
      expect(subAdminRes.status).toBe(403);

      const crossTenantRes = await billingCheckoutPost(
        makeJsonRequest("http://localhost/api/billing/checkout", {
          method: "POST",
          token: ownerBToken,
          body: { turfId: "turf-a" },
        }),
      );
      expect(crossTenantRes.status).toBe(403);
      expect(createMock).not.toHaveBeenCalled();

      const okRes = await billingCheckoutPost(
        makeJsonRequest("http://localhost/api/billing/checkout", {
          method: "POST",
          token: ownerAToken,
          body: { turfId: "turf-a" },
        }),
      );
      expect(okRes.status).toBe(200);
      expect(await okRes.json()).toEqual({
        checkoutUrl: "https://checkout.dodopayments.com/session/cs_test_101",
        sessionId: "cs_test_101",
      });

      expect(createMock).toHaveBeenCalledTimes(1);
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          product_cart: [{ product_id: "pdt_test_monthly", quantity: 1 }],
          metadata: {
            turfId: "turf-a",
            ownerUid: "owner-a",
            slug: "turf-a-arena",
          },
        }),
      );

      const turfDoc = db.dump("turfs/turf-a") as Record<string, unknown>;
      const sub = turfDoc.subscription as Record<string, unknown>;
      expect(sub.lastCheckoutSessionId).toBe("cs_test_101");
      expect(sub.status).toBe("pending");
    });

    it("enforces 401/403 on GET /api/billing/status and returns current status for active turf members", async () => {
      const unauthStatus = await billingStatusGet(
        makeJsonRequest("http://localhost/api/billing/status?turfId=turf-a"),
      );
      expect(unauthStatus.status).toBe(401);

      const crossStatus = await billingStatusGet(
        makeJsonRequest("http://localhost/api/billing/status?turfId=turf-a", {
          token: ownerBToken,
        }),
      );
      expect(crossStatus.status).toBe(403);

      const periodEndMs = Date.UTC(2027, 0, 15, 0, 0, 0);
      await db.doc("turfs/turf-a").update({
        status: "published",
        "subscription.status": "active",
        "subscription.currentPeriodEnd": InMemoryTimestamp.fromMillis(periodEndMs),
        "subscription.lastPaymentStatus": "succeeded",
      });

      for (const token of [ownerAToken, subAdminToken]) {
        const res = await billingStatusGet(
          makeJsonRequest("http://localhost/api/billing/status?turfId=turf-a", {
            token,
          }),
        );
        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({
          turfId: "turf-a",
          turfStatus: "published",
          subscriptionStatus: "active",
          currentPeriodEnd: periodEndMs,
          lastPaymentStatus: "succeeded",
        });
      }
    });
  });

  describe("POST /api/webhooks/dodo signature, transitions, idempotency & stale guard", () => {
    it("rejects missing headers, tampered payloads, and wrong signing secrets with 401 and zero DB mutations", async () => {
      const payload = {
        type: "subscription.active",
        data: {
          subscription_id: "sub_evil",
          metadata: { turfId: "turf-a" },
        },
      };

      const missingHeadersReq = makeSignedWebhookRequest(payload, {
        webhookId: "wh_missing_hdr",
        omitHeaders: true,
      });
      const tamperedReq = makeSignedWebhookRequest(payload, {
        webhookId: "wh_tampered",
        rawBodyOverride: JSON.stringify({
          type: "subscription.active",
          data: {
            subscription_id: "sub_evil_tamper",
            metadata: { turfId: "turf-a" },
          },
        }),
      });
      const wrongSecretReq = makeSignedWebhookRequest(payload, {
        webhookId: "wh_wrong_sec",
        secret: WRONG_WEBHOOK_SECRET,
      });

      for (const req of [missingHeadersReq, tamperedReq, wrongSecretReq]) {
        const res = await dodoWebhookPost(req);
        expect(res.status).toBe(401);
      }

      expect(db.dump("turfs/turf-a")?.status).toBe("unpublished");
      expect(db.dump("turfSlugs/turf-a-arena")?.status).toBe("unpublished");
      expect(db.dump("dodoWebhookEvents/wh_missing_hdr")).toBeUndefined();
      expect(db.dump("dodoWebhookEvents/wh_tampered")).toBeUndefined();
      expect(db.dump("dodoWebhookEvents/wh_wrong_sec")).toBeUndefined();
    });

    it("activates turf on subscription.active, enables bookings, handles duplicate webhook-id, and ignores stale events", async () => {
      const t1 = Date.now() - 10_000;
      const t2 = t1 + 5_000;
      const staleTime = t1 - 30_000;

      // Booking is blocked before activation
      const beforeBookRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-a/bookings", {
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
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(beforeBookRes.status).toBe(403);
      expect(await beforeBookRes.json()).toMatchObject({
        code: "TURF_UNPUBLISHED",
      });

      // 1. subscription.active transitions turf & slug to published and syncs adminTurfs
      const activeRes = await dodoWebhookPost(
        makeSignedWebhookRequest(
          {
            type: "subscription.active",
            data: {
              subscription_id: "sub_dodo_001",
              customer: { customer_id: "cus_dodo_001" },
              next_billing_date: "2027-01-15T00:00:00.000Z",
              metadata: { turfId: "turf-a" },
            },
          },
          { webhookId: "wh_active_001", timestampMs: t1 },
        ),
      );
      expect(activeRes.status).toBe(200);
      expect(await activeRes.json()).toEqual({
        received: true,
        turfId: "turf-a",
        status: "published",
      });

      const turfAfterActive = db.dump("turfs/turf-a") as Record<
        string,
        unknown
      >;
      expect(turfAfterActive.status).toBe("published");
      expect(turfAfterActive.publishedAt).toBeDefined();
      const subAfterActive = turfAfterActive.subscription as Record<
        string,
        unknown
      >;
      expect(subAfterActive.status).toBe("active");
      expect(subAfterActive.subscriptionId).toBe("sub_dodo_001");
      expect(subAfterActive.customerId).toBe("cus_dodo_001");
      expect(subAfterActive.lastEventTimestamp).toBe(
        Math.floor(t1 / 1000) * 1000,
      );
      expect(db.dump("turfSlugs/turf-a-arena")?.status).toBe("published");
      expect(db.dump("users/owner-a/adminTurfs/turf-a")?.turfStatus).toBe(
        "published",
      );
      expect(db.dump("users/sub-a/adminTurfs/turf-a")?.turfStatus).toBe(
        "published",
      );
      expect(db.dump("dodoWebhookEvents/wh_active_001")?.status).toBe(
        "processed",
      );

      // Booking succeeds immediately after activation!
      const afterBookRes = await bookingsPost(
        makeJsonRequest("http://localhost/api/turfs/turf-a/bookings", {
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
        { params: Promise.resolve({ turfId: "turf-a" }) },
      );
      expect(afterBookRes.status).toBe(201);

      // 2. Duplicate webhook-id is idempotent and does not re-apply
      const dupRes = await dodoWebhookPost(
        makeSignedWebhookRequest(
          {
            type: "subscription.cancelled",
            data: {
              subscription_id: "sub_dodo_001",
              metadata: { turfId: "turf-a" },
            },
          },
          { webhookId: "wh_active_001", timestampMs: t2 },
        ),
      );
      expect(dupRes.status).toBe(200);
      expect(await dupRes.json()).toEqual({ duplicate: true });
      expect(db.dump("turfs/turf-a")?.status).toBe("published");

      // 3. Stale out-of-order event is recorded as ignored without regressing state
      const staleRes = await dodoWebhookPost(
        makeSignedWebhookRequest(
          {
            type: "subscription.cancelled",
            data: {
              subscription_id: "sub_dodo_001",
              metadata: { turfId: "turf-a" },
            },
          },
          { webhookId: "wh_stale_001", timestampMs: staleTime },
        ),
      );
      expect(staleRes.status).toBe(200);
      expect(await staleRes.json()).toEqual({
        received: true,
        ignored: "stale",
      });
      expect(db.dump("dodoWebhookEvents/wh_stale_001")?.status).toBe("ignored");
      expect(db.dump("turfs/turf-a")?.status).toBe("published");
    });

    it("keeps turf published and backfills publishedAt on subscription.renewed", async () => {
      const nowMs = Date.now();
      await db.doc("turfs/turf-b").update({
        status: "published",
        "subscription.status": "active",
        "subscription.subscriptionId": "sub_b_1",
      });
      // Confirm publishedAt is initially absent on fixture
      expect(db.dump("turfs/turf-b")?.publishedAt).toBeUndefined();

      const renewRes = await dodoWebhookPost(
        makeSignedWebhookRequest(
          {
            type: "subscription.renewed",
            data: {
              subscription_id: "sub_b_1",
              next_billing_date: "2027-02-15T00:00:00.000Z",
            },
          },
          { webhookId: "wh_renew_b1", timestampMs: nowMs },
        ),
      );
      expect(renewRes.status).toBe(200);
      expect(await renewRes.json()).toEqual({
        received: true,
        turfId: "turf-b",
        status: "published",
      });

      const turfB = db.dump("turfs/turf-b") as Record<string, unknown>;
      expect(turfB.status).toBe("published");
      expect(turfB.publishedAt).toBeDefined();
      expect(db.dump("turfSlugs/turf-b-arena")?.status).toBe("published");
    });

    it.each([
      ["subscription.cancelled", "cancelled"],
      ["subscription.expired", "expired"],
      ["subscription.on_hold", "on_hold"],
    ] as const)(
      "unpublishes turf and blocks new bookings on %s",
      async (eventType, expectedSubStatus) => {
        const baseMs = Date.now() - 20_000;

        // First activate turf-a
        const actRes = await dodoWebhookPost(
          makeSignedWebhookRequest(
            {
              type: "subscription.active",
              data: {
                subscription_id: "sub_cycle_1",
                metadata: { turfId: "turf-a" },
              },
            },
            { webhookId: `wh_act_${expectedSubStatus}`, timestampMs: baseMs },
          ),
        );
        expect(actRes.status).toBe(200);
        expect(db.dump("turfs/turf-a")?.status).toBe("published");

        // Now deliver deactivating webhook
        const deactRes = await dodoWebhookPost(
          makeSignedWebhookRequest(
            {
              type: eventType,
              data: {
                subscription_id: "sub_cycle_1",
                metadata: { turfId: "turf-a" },
              },
            },
            {
              webhookId: `wh_deact_${expectedSubStatus}`,
              timestampMs: baseMs + 5_000,
            },
          ),
        );
        expect(deactRes.status).toBe(200);
        expect(await deactRes.json()).toEqual({
          received: true,
          turfId: "turf-a",
          status: "unpublished",
        });

        const turfAfter = db.dump("turfs/turf-a") as Record<string, unknown>;
        expect(turfAfter.status).toBe("unpublished");
        expect(
          (turfAfter.subscription as Record<string, unknown>).status,
        ).toBe(expectedSubStatus);
        expect(db.dump("turfSlugs/turf-a-arena")?.status).toBe("unpublished");
        expect(db.dump("users/owner-a/adminTurfs/turf-a")?.turfStatus).toBe(
          "unpublished",
        );

        // Immediately blocks new public bookings with 403 TURF_UNPUBLISHED
        const bookRes = await bookingsPost(
          makeJsonRequest("http://localhost/api/turfs/turf-a/bookings", {
            method: "POST",
            token: playerToken,
            body: {
              courtId: "court_1",
              sport: "FOOTBALL",
              date: FUTURE_DATE,
              startTime: "14:00",
              endTime: "15:00",
              userName: "Player One",
              userPhone: "9876543210",
            },
          }),
          { params: Promise.resolve({ turfId: "turf-a" }) },
        );
        expect(bookRes.status).toBe(403);
        expect(await bookRes.json()).toMatchObject({
          code: "TURF_UNPUBLISHED",
        });
      },
    );
  });
});
