import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { requireAuth } from "@/lib/server/auth";
import { applyDailyStatsDelta, getDailyStatsRange } from "@/lib/server/daily-stats";
import { AuthError } from "@/lib/server/errors";
import {
  getPublishedTurfsPage,
  getTurfsByIds,
  toPublicTurfProjection,
} from "@/lib/server/turf-queries";
import {
  createTestFirebaseEnvironment,
  InMemoryTimestamp,
  type InMemoryAuth,
  type InMemoryFirestore,
} from "../helpers/in-memory-firebase";
import type { TurfDocument } from "@/types/firebase";

describe("in-memory Firebase Admin test double integration with lib/server/*", () => {
  let env: ReturnType<typeof createTestFirebaseEnvironment>;
  let db: InMemoryFirestore;
  let auth: InMemoryAuth;

  beforeEach(() => {
    env = createTestFirebaseEnvironment();
    db = env.db;
    auth = env.auth;
  });

  afterEach(() => {
    env.reset();
  });

  afterAll(() => {
    env.teardown();
  });

  it("verifies ID tokens, rejects missing/invalid/revoked tokens, and resolves getUserByEmail", async () => {
    const token = auth.seedUser({
      uid: "u1",
      email: "Owner@Example.com",
      emailVerified: true,
      name: "Owner One",
    });

    const user = await requireAuth(
      new Request("http://localhost/api/test", {
        headers: { authorization: `Bearer ${token}` },
      }),
    );
    expect(user).toEqual({
      uid: "u1",
      email: "owner@example.com",
      emailVerified: true,
      name: "Owner One",
    });

    await expect(
      requireAuth(new Request("http://localhost/api/test")),
    ).rejects.toThrow(AuthError);

    await expect(
      requireAuth(
        new Request("http://localhost/api/test", {
          headers: { authorization: "Bearer bad-token" },
        }),
      ),
    ).rejects.toThrow(AuthError);

    auth.revokeUser("u1");
    await expect(
      requireAuth(
        new Request("http://localhost/api/test", {
          headers: { authorization: `Bearer ${token}` },
        }),
      ),
    ).rejects.toThrow(AuthError);

    const fetched = await auth.getUserByEmail("OWNER@EXAMPLE.COM");
    expect(fetched.uid).toBe("u1");
    await expect(auth.getUserByEmail("missing@example.com")).rejects.toMatchObject({
      code: "auth/user-not-found",
    });
  });

  it("supports transactions, FieldValue sentinels, collectionGroup, count(), getAll, and cursor pagination", async () => {
    // Atomic create + rollback check
    await db.runTransaction(async (tx) => {
      tx.create(db.doc("turfSlugs/alpha-arena"), { slug: "alpha-arena" });
      await applyDailyStatsDelta(
        tx as never,
        "t1",
        "2026-12-20",
        "FOOTBALL",
        {
          totalRevenueDelta: 1200,
          collectedPaidDelta: 70,
          remainingDueDelta: 1130,
          bookingCountDelta: 1,
          sportRevenueDelta: 1200,
          sportCountDelta: 1,
        },
      );
    });

    await expect(
      db.runTransaction(async (tx) => {
        tx.create(db.doc("turfSlugs/alpha-arena"), { slug: "alpha-arena" });
      }),
    ).rejects.toMatchObject({ code: "ALREADY_EXISTS" });

    const stats = await getDailyStatsRange("t1", "2026-12-01", "2026-12-31");
    expect(stats).toHaveLength(1);
    expect(stats[0].totalRevenue).toBe(1200);
    expect(stats[0].bySport.FOOTBALL).toEqual({ revenue: 1200, count: 1 });

    // FieldValue.serverTimestamp + FieldValue.increment via real firebase-admin/firestore
    await db.doc("counters/c1").set({
      hits: 2,
      updatedAt: FieldValue.serverTimestamp(),
    });
    await db.doc("counters/c1").update({
      hits: FieldValue.increment(3),
    });
    expect(db.dump("counters/c1")?.hits).toBe(5);
    expect(db.dump("counters/c1")?.updatedAt).toBeInstanceOf(InMemoryTimestamp);

    // Seed published/unpublished turfs & verify cursor pagination + getTurfsByIds + projection stripping
    const makeTurf = (
      id: string,
      status: TurfDocument["status"],
      createdMs: number,
    ): Record<string, unknown> => ({
      id,
      name: `Turf ${id}`,
      slug: `turf-${id}`,
      status,
      ownerUid: "owner-1",
      location: { address: "MG Road", city: "Pune", source: "manual" },
      availableSports: ["FOOTBALL"],
      courtCount: 1,
      facilities: ["Parking"],
      images: ["https://res.cloudinary.com/demo/turf.jpg"],
      adminDetails: { email: "secret-owner@example.com", phone: "9876543210" },
      paymentConfig: { upiId: "turf@okaxis", advancePaymentAmount: 70 },
      operatingHours: { openHour: 6, closeHour: 23 },
      timezone: "Asia/Kolkata",
      pricingDefaults: { cricket: 1000, football: 1200, badminton: 500 },
      subscription: {
        provider: "dodo",
        status: status === "published" ? "active" : "inactive",
        productId: "pdt_test",
        customerId: "cus_secret",
        subscriptionId: "sub_secret",
        updatedAt: Timestamp.fromMillis(createdMs),
      },
      createdAt: Timestamp.fromMillis(createdMs),
      updatedAt: Timestamp.fromMillis(createdMs),
    });

    db.seed("turfs/t1", makeTurf("t1", "published", 1000));
    db.seed("turfs/t2", makeTurf("t2", "published", 2000));
    db.seed("turfs/t3", makeTurf("t3", "unpublished", 3000));
    db.seed("turfs/t1/courts/c1", {
      id: "c1",
      turfId: "t1",
      name: "Ground 1",
      type: "GROUND",
      allowedSports: ["FOOTBALL"],
      isActive: true,
      pricePerHour: 1200,
      displayOrder: 1,
    });
    db.seed("turfs/t1/invites/new@example.com", {
      email: "new@example.com",
      status: "pending",
      turfId: "t1",
    });

    const page1 = await getPublishedTurfsPage({ limit: 1 });
    expect(page1.turfs).toHaveLength(1);
    expect(page1.turfs[0].id).toBe("t2");
    expect(page1.nextCursor).toBe("t2");

    const page2 = await getPublishedTurfsPage({
      limit: 1,
      cursor: page1.nextCursor,
    });
    expect(page2.turfs).toHaveLength(1);
    expect(page2.turfs[0].id).toBe("t1");
    expect(page2.nextCursor).toBeNull();

    const byIds = await getTurfsByIds(["t1", "t3"]);
    expect(byIds).toHaveLength(2);
    const t1Proj = byIds.find((t) => t.id === "t1");
    expect(t1Proj?.status).toBe("published");
    expect(t1Proj && "subscription" in t1Proj).toBe(false);
    const t3Proj = byIds.find((t) => t.id === "t3");
    expect(t3Proj).toEqual({
      id: "t3",
      name: "Turf t3",
      slug: "turf-t3",
      status: "unpublished",
    });

    // collectionGroup + count()
    const invitesCount = await db
      .collectionGroup("invites")
      .where("email", "==", "new@example.com")
      .where("status", "==", "pending")
      .count()
      .get();
    expect(invitesCount.data().count).toBe(1);

    const proj = toPublicTurfProjection(
      db.dump("turfs/t1") as unknown as TurfDocument,
      [],
    );
    expect("adminDetails" in proj && "email" in proj.adminDetails).toBe(false);
  });
});
