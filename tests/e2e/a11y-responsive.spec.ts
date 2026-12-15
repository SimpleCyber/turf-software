import { expect, test } from "@playwright/test";
import {
  assertNoA11yOrOverflow,
  injectE2EUser,
  installOfflineRoutes,
} from "./helpers";

const VIEWPORTS = [
  { name: "mobile", width: 375, height: 812 },
  { name: "desktop", width: 1280, height: 800 },
] as const;

const FULL_PERMS = {
  canViewBookings: true,
  canManageBookings: true,
  canManageCourts: true,
  canViewPayments: true,
  canManageQrUpi: true,
  canViewAnalytics: true,
  canManageSettings: true,
  canManageSubAdmins: true,
};

const ROUTES = [
  {
    path: "/",
    readyHeading: "Published Turfs",
    exact: true,
  },
  {
    path: "/t/apex-turf-arena",
    readyHeading: "Apex Turf Arena",
    exact: true,
  },
  {
    path: "/onboarding",
    readyHeading: "List Your Turf",
    exact: true,
  },
  {
    path: "/admin?turfId=turf-apex",
    readyHeading: "Apex Turf Arena",
    exact: true,
  },
  {
    path: "/super-admin",
    readyHeading: /Registered Turfs/i,
    exact: false,
  },
] as const;

test.describe("Accessibility & responsive overflow audit across primary views", () => {
  for (const vp of VIEWPORTS) {
    for (const route of ROUTES) {
      test(`${route.path} has 0 critical/serious axe violations and no overflow at ${vp.name} (${vp.width}x${vp.height})`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });

        await injectE2EUser(page, {
          uid: "e2e-owner",
          email: "owner@apexturf.in",
          displayName: "Turf Owner",
          phone: "9876543210",
          isSuperAdmin: true,
          adminTurfs: [
            {
              turfId: "turf-apex",
              turfName: "Apex Turf Arena",
              slug: "apex-turf-arena",
              turfStatus: "published",
              subscriptionStatus: "active",
              role: "turf_admin",
              isActive: true,
              permissions: FULL_PERMS,
            },
          ],
        });

        await installOfflineRoutes(page);

        await page.goto(route.path);
        await expect(
          page.getByRole("heading", {
            name: route.readyHeading,
            exact: route.exact,
          }),
        ).toBeVisible();

        await assertNoA11yOrOverflow(page, `${route.path} (${vp.name})`);
      });
    }
  }
});
