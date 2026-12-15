import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import type { E2ETestUserOverride } from "@/services/apiClient";
import type {
  PublicTurfProjection,
  PublishedTurfProjection,
  SerializedBooking,
  SuperAdminTurfSummary,
} from "@/types/firebase";

// 1x1 transparent PNG bytes for offline image upload & external img stubs
export const TINY_PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

export const PUBLISHED_TURF_FIXTURE: PublishedTurfProjection = {
  id: "turf-apex",
  name: "Apex Turf Arena",
  slug: "apex-turf-arena",
  status: "published",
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
  facilities: ["Floodlights", "Parking", "Drinking Water"],
  images: ["https://res.cloudinary.com/demo/image/upload/apex-turf.png"],
  paymentConfig: {
    upiId: "apexturf@okaxis",
    qrImageUrl: "https://res.cloudinary.com/demo/image/upload/apex-qr.png",
    advancePaymentAmount: 70,
  },
  adminDetails: {
    phone: "9876543210",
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
  courts: [
    {
      id: "court_1",
      turfId: "turf-apex",
      name: "Ground 1",
      type: "GROUND",
      allowedSports: ["FOOTBALL", "CRICKET"],
      isActive: true,
      pricePerHour: 1200,
      sportPrices: { FOOTBALL: 1500, CRICKET: 1200 },
      conflictingCourtIds: [],
      displayOrder: 1,
    },
    {
      id: "court_2",
      turfId: "turf-apex",
      name: "Ground 2",
      type: "GROUND",
      allowedSports: ["FOOTBALL"],
      isActive: true,
      pricePerHour: 1400,
      sportPrices: { FOOTBALL: 1400 },
      conflictingCourtIds: [],
      displayOrder: 2,
    },
  ],
  minPrice: 1200,
};

export const UNPUBLISHED_TURF_FIXTURE: PublicTurfProjection = {
  id: "turf-draft",
  name: "Green Valley Draft",
  slug: "green-valley-draft",
  status: "unpublished",
};

export const SUPER_ADMIN_TURFS_FIXTURE: SuperAdminTurfSummary[] = [
  {
    id: "turf-apex",
    name: "Apex Turf Arena",
    slug: "apex-turf-arena",
    status: "published",
    subscriptionStatus: "active",
    currentPeriodEnd: Date.UTC(2027, 0, 15),
    ownerEmail: "owner@apexturf.in",
    city: "Bengaluru",
    courtCount: 2,
    createdAt: Date.UTC(2026, 11, 1),
  },
  {
    id: "turf-draft",
    name: "Green Valley Draft",
    slug: "green-valley-draft",
    status: "unpublished",
    subscriptionStatus: "inactive",
    currentPeriodEnd: null,
    ownerEmail: "draft@greenvalley.in",
    city: "Pune",
    courtCount: 1,
    createdAt: Date.UTC(2026, 11, 10),
  },
];

export async function injectE2EUser(
  page: Page,
  user: E2ETestUserOverride | null,
): Promise<void> {
  await page.addInitScript((override) => {
    window.__TURF_E2E_USER__ = override;
  }, user);
}

/**
 * Installs offline asset & API stubs so Playwright tests never hit live
 * Firebase, Cloudinary, QRServer, Nominatim, WhatsApp, or Dodo servers.
 */
export async function installOfflineRoutes(
  page: Page,
  options: {
    turfsBySlug?: Record<string, PublicTurfProjection>;
    publishedList?: PublicTurfProjection[];
    bookingsForAdmin?: SerializedBooking[];
    adminTurfDetails?: Record<string, unknown>;
    onCreateBooking?: (body: Record<string, unknown>) => void;
    onCreateOnboarding?: (body: Record<string, unknown>) => void;
    onInviteSubAdmin?: (body: Record<string, unknown>) => void;
  } = {},
): Promise<void> {
  const bySlug: Record<string, PublicTurfProjection> = {
    "apex-turf-arena": PUBLISHED_TURF_FIXTURE,
    "green-valley-draft": UNPUBLISHED_TURF_FIXTURE,
    ...(options.turfsBySlug ?? {}),
  };

  const publishedList = options.publishedList ?? [PUBLISHED_TURF_FIXTURE];

  // Stub external images / WhatsApp redirects offline
  await page.route(/^https:\/\/res\.cloudinary\.com\/.*/i, (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/png",
      body: TINY_PNG_BYTES,
    }),
  );
  await page.route(/^https:\/\/api\.qrserver\.com\/.*/i, (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/png",
      body: TINY_PNG_BYTES,
    }),
  );
  await page.route(/^https:\/\/(api\.whatsapp\.com|wa\.me)\/.*/i, (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<html><body>WhatsApp Redirect Stub</body></html>",
    }),
  );

  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const pathname = url.pathname;
    const method = req.method().toUpperCase();

    if (pathname === "/api/auth/claim-invites" && method === "POST") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ claimedTurfIds: [] }),
      });
    }

    if (pathname === "/api/users/me/bookings" && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ bookings: [], nextCursor: null }),
      });
    }

    if (pathname === "/api/turfs" && method === "GET") {
      const idsParam = url.searchParams.get("ids");
      if (idsParam !== null) {
        const ids = idsParam.split(",").filter(Boolean);
        const all = Object.values(bySlug);
        const matched = ids
          .map((id) => all.find((t) => t.id === id))
          .filter(Boolean);
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ turfs: matched }),
        });
      }

      const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
      const filtered = q
        ? publishedList.filter(
            (t) =>
              t.name.toLowerCase().includes(q) ||
              (t.status === "published" &&
                t.location.city.toLowerCase().includes(q)),
          )
        : publishedList;

      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ turfs: filtered, nextCursor: null }),
      });
    }

    if (pathname === "/api/turfs/check-slug" && method === "GET") {
      const slug = (url.searchParams.get("slug") ?? "").trim().toLowerCase();
      const taken = slug === "apex-turf-arena";
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          taken
            ? { available: false, slug, reason: "This slug is already taken" }
            : { available: true, slug },
        ),
      });
    }

    if (pathname === "/api/turfs/onboarding" && method === "POST") {
      const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
      options.onCreateOnboarding?.(body);
      const slug = String(body.slug ?? "new-arena");
      bySlug[slug] = {
        id: "turf-new-onboarded",
        name: String(body.name ?? "New Arena"),
        slug,
        status: "unpublished",
      };
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          turfId: "turf-new-onboarded",
          slug,
          status: "unpublished",
        }),
      });
    }

    if (pathname.startsWith("/api/turfs/by-slug/") && method === "GET") {
      const slug = decodeURIComponent(
        pathname.replace("/api/turfs/by-slug/", ""),
      );
      const found = bySlug[slug];
      if (!found) {
        return route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ error: "Turf not found" }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ turf: found }),
      });
    }

    if (pathname.endsWith("/availability") && method === "GET") {
      const date = url.searchParams.get("date") ?? "2099-12-20";
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ date, slots: [] }),
      });
    }

    if (pathname.endsWith("/bookings") && method === "POST") {
      const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
      options.onCreateBooking?.(body);
      const turfId = pathname.split("/")[3] ?? "turf-apex";
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          booking: {
            id: "bk-e2e-1",
            turfId,
            userId: "e2e-player",
            userName: String(body.userName ?? "Player One"),
            userPhone: String(body.userPhone ?? "9876543210"),
            courtId: String(body.courtId ?? "court_1"),
            sport: String(body.sport ?? "FOOTBALL"),
            date: String(body.date ?? "2099-12-20"),
            startTime: Date.UTC(2099, 11, 20, 10, 0),
            endTime: Date.UTC(2099, 11, 20, 11, 0),
            status: "PAYMENT_SUBMITTED",
            totalAmount: 1500,
            reservationFee: 70,
            remainingAmount: 1430,
            isRemainingPaid: false,
            paymentScreenshotUrl: body.paymentScreenshotUrl,
            paymentStatus: "SUBMITTED",
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        }),
      });
    }

    if (pathname.endsWith("/bookings") && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          bookings: options.bookingsForAdmin ?? [],
          nextCursor: null,
          canViewPayments: false,
        }),
      });
    }

    if (pathname.endsWith("/courts") && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ courts: PUBLISHED_TURF_FIXTURE.courts }),
      });
    }

    if (pathname.endsWith("/settings") && method === "GET") {
      const turfId = pathname.split("/")[3] ?? "turf-draft";
      const custom = options.adminTurfDetails?.[turfId] as
        | { turf: Record<string, unknown>; role: string; permissions: Record<string, boolean> }
        | undefined;
      if (custom) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(custom),
        });
      }
      const isDraft = turfId === "turf-draft";
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          turf: {
            id: turfId,
            name: isDraft ? "Green Valley Draft" : "Apex Turf Arena",
            slug: isDraft ? "green-valley-draft" : "apex-turf-arena",
            status: isDraft ? "unpublished" : "published",
            ownerUid: "e2e-owner",
            location: PUBLISHED_TURF_FIXTURE.location,
            availableSports: PUBLISHED_TURF_FIXTURE.availableSports,
            courtCount: 2,
            facilities: PUBLISHED_TURF_FIXTURE.facilities,
            images: PUBLISHED_TURF_FIXTURE.images,
            adminDetails: {
              email: "owner@apexturf.in",
              phone: "9876543210",
            },
            paymentConfig: PUBLISHED_TURF_FIXTURE.paymentConfig,
            operatingHours: PUBLISHED_TURF_FIXTURE.operatingHours,
            timezone: "Asia/Kolkata",
            pricingDefaults: PUBLISHED_TURF_FIXTURE.pricingDefaults,
            subscription: {
              provider: "dodo",
              status: isDraft ? "inactive" : "active",
              productId: "pdt_test",
              currentPeriodEnd: isDraft ? null : Date.UTC(2027, 0, 15),
              lastPaymentStatus: isDraft ? null : "succeeded",
              updatedAt: Date.now(),
            },
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
          role: "turf_admin",
          permissions: {
            canViewBookings: true,
            canManageBookings: true,
            canManageCourts: true,
            canViewPayments: true,
            canManageQrUpi: true,
            canViewAnalytics: true,
            canManageSettings: true,
            canManageSubAdmins: true,
          },
        }),
      });
    }

    if (pathname.endsWith("/analytics") && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          range: "today",
          startDate: "2026-12-15",
          endDate: "2026-12-15",
          canViewPayments: false,
          bookingCount: 3,
          bySport: {
            FOOTBALL: { count: 2 },
            CRICKET: { count: 1 },
          },
          dailySeries: [{ date: "2026-12-15", bookingCount: 3 }],
        }),
      });
    }

    if (pathname.endsWith("/sub-admins") && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          members: [
            {
              uid: "e2e-owner",
              turfId: "turf-draft",
              email: "owner@apexturf.in",
              name: "Turf Owner",
              role: "turf_admin",
              isActive: true,
              permissions: {
                canViewBookings: true,
                canManageBookings: true,
                canManageCourts: true,
                canViewPayments: true,
                canManageQrUpi: true,
                canViewAnalytics: true,
                canManageSettings: true,
                canManageSubAdmins: true,
              },
              invitedBy: "e2e-owner",
              createdAt: Date.now(),
              updatedAt: Date.now(),
            },
          ],
          invites: [],
        }),
      });
    }

    if (pathname.endsWith("/sub-admins") && method === "POST") {
      const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
      options.onInviteSubAdmin?.(body);
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          kind: "invite",
          invite: {
            email: String(body.email ?? "staff@example.com"),
            turfId: "turf-draft",
            turfName: "Green Valley Draft",
            slug: "green-valley-draft",
            role: "sub_admin",
            permissions: body.permissions ?? {},
            invitedBy: "e2e-owner",
            status: "pending",
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
        }),
      });
    }

    if (pathname === "/api/upload" && method === "POST") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          url: "https://res.cloudinary.com/demo/image/upload/e2e-uploaded.png",
        }),
      });
    }

    if (pathname === "/api/super-admin/summary" && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          totalTurfs: 2,
          publishedTurfs: 1,
          unpublishedTurfs: 1,
          suspendedTurfs: 0,
          activeSubscriptions: 1,
        }),
      });
    }

    if (pathname === "/api/super-admin/turfs" && method === "GET") {
      const status = url.searchParams.get("status");
      const filtered = status
        ? SUPER_ADMIN_TURFS_FIXTURE.filter((t) => t.status === status)
        : SUPER_ADMIN_TURFS_FIXTURE;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ turfs: filtered, nextCursor: null }),
      });
    }

    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({}),
    });
  });
}

export async function assertNoA11yOrOverflow(
  page: Page,
  contextLabel: string,
): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  const severe = results.violations.filter(
    (v) => v.impact === "critical" || v.impact === "serious",
  );
  expect(
    severe,
    `[${contextLabel}] Serious/Critical axe violations:\n${JSON.stringify(
      severe.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.map((n) => n.html),
      })),
      null,
      2,
    )}`,
  ).toEqual([]);

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    overflow.scrollWidth,
    `[${contextLabel}] Horizontal overflow detected (${overflow.scrollWidth} > ${overflow.innerWidth})`,
  ).toBeLessThanOrEqual(overflow.innerWidth);
}
