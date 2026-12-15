import {
  ALL_TURF_ADMIN_PERMISSIONS,
  sanitizeSubAdminPermissions,
} from "@/lib/server/rbac";
import {
  InMemoryTimestamp,
  type InMemoryFirestore,
} from "./in-memory-firebase";
import type {
  SportType,
  SubAdminPermissions,
  SubscriptionStatus,
  TurfStatus,
} from "@/types/firebase";

export function makeJsonRequest(
  url: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
): Request {
  const headers = new Headers(options.headers);
  if (options.token) {
    headers.set("authorization", `Bearer ${options.token}`);
  }
  if (options.body !== undefined && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  return new Request(url, {
    method: options.method ?? "GET",
    headers,
    ...(options.body !== undefined
      ? { body: JSON.stringify(options.body) }
      : {}),
  });
}

export function buildOnboardingPayload(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    name: "Apex Turf Arena",
    slug: "apex-turf-arena",
    location: {
      address: "12 MG Road, Indiranagar",
      city: "Bengaluru",
      state: "Karnataka",
      country: "India",
      postalCode: "560038",
      lat: 12.9716,
      lng: 77.5946,
      source: "manual",
    },
    availableSports: ["FOOTBALL", "CRICKET"],
    courtCount: 2,
    facilities: ["Floodlights", "Parking"],
    images: ["https://res.cloudinary.com/demo/image/upload/turf1.jpg"],
    adminDetails: {
      email: "owner@apexturf.in",
      phone: "9876543210",
    },
    paymentConfig: {
      upiId: "apexturf@okaxis",
      qrImageUrl: "https://res.cloudinary.com/demo/image/upload/qr1.png",
      advancePaymentAmount: 70,
    },
    operatingHours: {
      openHour: 6,
      closeHour: 24,
    },
    timezone: "Asia/Kolkata",
    pricingDefaults: {
      cricket: 1200,
      football: 1500,
      badminton: 500,
    },
    ...overrides,
  };
}

export interface SeedTurfOptions {
  turfId: string;
  slug: string;
  name?: string;
  ownerUid: string;
  ownerEmail?: string;
  ownerPhone?: string;
  status?: TurfStatus;
  subscriptionStatus?: SubscriptionStatus;
  subscriptionId?: string;
  customerId?: string;
  lastCheckoutSessionId?: string;
  lastEventTimestamp?: number;
  publishedAtMs?: number;
  createdAtMs?: number;
  timezone?: string;
  openHour?: number;
  closeHour?: number;
  advancePaymentAmount?: number;
  courts?: Array<{
    id: string;
    name: string;
    type?: "GROUND" | "BADMINTON" | "COURT";
    allowedSports?: SportType[];
    isActive?: boolean;
    pricePerHour?: number;
    sportPrices?: Partial<Record<SportType, number>>;
    conflictingCourtIds?: string[];
    displayOrder?: number;
  }>;
}

export function seedTurfFixture(
  db: InMemoryFirestore,
  options: SeedTurfOptions,
): void {
  const now = InMemoryTimestamp.fromMillis(
    options.createdAtMs ?? Date.UTC(2026, 11, 1, 10, 0, 0),
  );
  const status = options.status ?? "published";
  const subscriptionStatus =
    options.subscriptionStatus ??
    (status === "published" ? "active" : "inactive");
  const turfName = options.name ?? `Turf ${options.turfId}`;
  const ownerEmail = (options.ownerEmail ?? `${options.ownerUid}@example.com`)
    .trim()
    .toLowerCase();
  const ownerPhone = options.ownerPhone ?? "9876543210";

  const courts = options.courts ?? [
    {
      id: "court_1",
      name: "Ground 1",
      type: "GROUND" as const,
      allowedSports: ["FOOTBALL", "CRICKET"] as SportType[],
      isActive: true,
      pricePerHour: 1200,
      sportPrices: { FOOTBALL: 1500, CRICKET: 1200 },
      conflictingCourtIds: [],
      displayOrder: 1,
    },
  ];

  db.seed(`turfs/${options.turfId}`, {
    id: options.turfId,
    name: turfName,
    slug: options.slug,
    status,
    ownerUid: options.ownerUid,
    location: {
      address: "42 Park Street",
      city: "Pune",
      state: "Maharashtra",
      country: "India",
      source: "manual",
    },
    availableSports: ["FOOTBALL", "CRICKET", "BADMINTON"],
    courtCount: courts.length,
    facilities: ["Floodlights", "Parking"],
    images: ["https://res.cloudinary.com/demo/image/upload/venue.jpg"],
    adminDetails: {
      email: ownerEmail,
      phone: ownerPhone,
    },
    paymentConfig: {
      upiId: `${options.slug}@okaxis`,
      qrImageUrl: "https://res.cloudinary.com/demo/image/upload/qr.png",
      advancePaymentAmount: options.advancePaymentAmount ?? 70,
    },
    operatingHours: {
      openHour: options.openHour ?? 6,
      closeHour: options.closeHour ?? 24,
    },
    timezone: options.timezone ?? "Asia/Kolkata",
    pricingDefaults: {
      cricket: 1200,
      football: 1500,
      badminton: 600,
    },
    subscription: {
      provider: "dodo",
      status: subscriptionStatus,
      productId: "pdt_test_monthly",
      ...(options.subscriptionId
        ? { subscriptionId: options.subscriptionId }
        : {}),
      ...(options.customerId ? { customerId: options.customerId } : {}),
      ...(options.lastCheckoutSessionId
        ? { lastCheckoutSessionId: options.lastCheckoutSessionId }
        : {}),
      ...(options.lastEventTimestamp !== undefined
        ? { lastEventTimestamp: options.lastEventTimestamp }
        : {}),
      updatedAt: now,
    },
    createdAt: now,
    updatedAt: now,
    ...(options.publishedAtMs !== undefined
      ? { publishedAt: InMemoryTimestamp.fromMillis(options.publishedAtMs) }
      : status === "published"
        ? { publishedAt: now }
        : {}),
  });

  db.seed(`turfSlugs/${options.slug}`, {
    slug: options.slug,
    turfId: options.turfId,
    ownerUid: options.ownerUid,
    status,
    createdAt: now,
    updatedAt: now,
  });

  for (let i = 0; i < courts.length; i += 1) {
    const c = courts[i];
    db.seed(`turfs/${options.turfId}/courts/${c.id}`, {
      id: c.id,
      turfId: options.turfId,
      name: c.name,
      type: c.type ?? "GROUND",
      allowedSports: c.allowedSports ?? ["FOOTBALL", "CRICKET"],
      isActive: c.isActive ?? true,
      pricePerHour: c.pricePerHour ?? 1200,
      ...(c.sportPrices ? { sportPrices: c.sportPrices } : {}),
      conflictingCourtIds: c.conflictingCourtIds ?? [],
      displayOrder: c.displayOrder ?? i + 1,
      createdAt: now,
      updatedAt: now,
    });
  }

  db.seed(`turfs/${options.turfId}/members/${options.ownerUid}`, {
    uid: options.ownerUid,
    turfId: options.turfId,
    email: ownerEmail,
    name: "Owner Admin",
    phone: ownerPhone,
    role: "turf_admin",
    isActive: true,
    permissions: { ...ALL_TURF_ADMIN_PERMISSIONS },
    invitedBy: options.ownerUid,
    createdAt: now,
    updatedAt: now,
  });

  db.seed(`users/${options.ownerUid}/adminTurfs/${options.turfId}`, {
    turfId: options.turfId,
    turfName: turfName,
    slug: options.slug,
    role: "turf_admin",
    isActive: true,
    turfStatus: status,
    updatedAt: now,
  });
}

export function seedSubAdminMember(
  db: InMemoryFirestore,
  options: {
    turfId: string;
    uid: string;
    email: string;
    name?: string;
    isActive?: boolean;
    permissions: Partial<SubAdminPermissions>;
    invitedBy?: string;
    slug?: string;
    turfName?: string;
    turfStatus?: TurfStatus;
  },
): void {
  const now = InMemoryTimestamp.now();
  const normalizedEmail = options.email.trim().toLowerCase();
  const isActive = options.isActive ?? true;

  db.seed(`turfs/${options.turfId}/members/${options.uid}`, {
    uid: options.uid,
    turfId: options.turfId,
    email: normalizedEmail,
    name: options.name ?? "Sub Admin",
    role: "sub_admin",
    isActive,
    permissions: sanitizeSubAdminPermissions(options.permissions),
    invitedBy: options.invitedBy ?? "owner-a",
    createdAt: now,
    updatedAt: now,
  });

  db.seed(`users/${options.uid}/adminTurfs/${options.turfId}`, {
    turfId: options.turfId,
    turfName: options.turfName ?? `Turf ${options.turfId}`,
    slug: options.slug ?? options.turfId,
    role: "sub_admin",
    isActive,
    turfStatus: options.turfStatus ?? "published",
    updatedAt: now,
  });
}
