import { expect, test } from "@playwright/test";
import {
  injectE2EUser,
  installOfflineRoutes,
  PUBLISHED_TURF_FIXTURE,
  TINY_PNG_BYTES,
} from "./helpers";

test.describe("Multi-tenant SaaS E2E platform flows", () => {
  test("home displays Recently Visited Turfs (no Turf Categories) and /t/[slug] completes UPI/QR booking", async ({
    page,
  }) => {
    let capturedBookingBody: Record<string, unknown> | null = null;

    await injectE2EUser(page, {
      uid: "e2e-player",
      email: "player@example.com",
      displayName: "Rohan Player",
      phone: "9876543210",
    });

    await page.addInitScript(() => {
      window.localStorage.setItem(
        "turf_recent_visits_v1",
        JSON.stringify([
          {
            turfId: "turf-apex",
            slug: "apex-turf-arena",
            name: "Apex Turf Arena",
            city: "Bengaluru",
            sports: ["FOOTBALL", "CRICKET"],
            coverImage:
              "https://res.cloudinary.com/demo/image/upload/apex-turf.png",
            minPrice: 1200,
            status: "published",
            visitedAt: Date.now(),
          },
        ]),
      );
    });

    await installOfflineRoutes(page, {
      onCreateBooking: (body) => {
        capturedBookingBody = body;
      },
    });

    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "Recently Visited Turfs" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Published Turfs" }),
    ).toBeVisible();
    await expect(page.getByText(/Turf Categories/i)).toHaveCount(0);

    const recentSection = page.locator("section[aria-labelledby='recent-turfs-heading']");
    await expect(recentSection.getByText("Apex Turf Arena")).toBeVisible();

    // Navigate to /t/apex-turf-arena
    await recentSection.getByRole("link", { name: /Apex Turf Arena/i }).click();
    await expect(page).toHaveURL(/\/t\/apex-turf-arena/);
    await expect(
      page.getByRole("heading", { name: "Apex Turf Arena", exact: true }),
    ).toBeVisible();

    // Select Tomorrow so slot selection is deterministic at any clock hour
    const dateSelect = page.locator("#booking-date-select");
    const tomorrowValue = await dateSelect
      .locator("option")
      .nth(1)
      .getAttribute("value");
    expect(tomorrowValue).toBeTruthy();
    await dateSelect.selectOption(tomorrowValue!);

    // Open New Booking modal
    await page.getByRole("button", { name: /Book Slot|New Football booking/i }).click();
    await expect(
      page.getByRole("dialog", { name: "New Booking" }),
    ).toBeVisible();

    // Select 10:00 -> 11:00 inside TimeSelect dropdowns
    await page.getByRole("button", { name: /Start Time/i }).click();
    await page.getByRole("option", { name: "10:00" }).click();
    await page.getByRole("button", { name: /End Time/i }).click();
    await page.getByRole("option", { name: "11:00" }).click();

    await page.getByRole("button", { name: /Pay ₹70 Advance to Book/i }).click();

    // Verify UPI ID & QR payment modal
    const paymentDialog = page.getByRole("dialog", { name: "Advance Payment" });
    await expect(paymentDialog).toBeVisible();
    await expect(paymentDialog.getByText("apexturf@okaxis")).toBeVisible();
    await expect(
      paymentDialog.getByAltText(/Apex Turf Arena UPI Payment QR Code/i),
    ).toBeVisible();

    // Upload payment proof screenshot and confirm booking
    await page.locator("#payment-proof-upload").setInputFiles({
      name: "upi-proof.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BYTES,
    });
    await expect(paymentDialog.getByText("Screenshot Uploaded")).toBeVisible();

    await paymentDialog.getByRole("button", { name: "Confirm Booking" }).click();
    await expect(paymentDialog).toBeHidden();

    expect(capturedBookingBody).toMatchObject({
      courtId: "court_1",
      sport: "FOOTBALL",
      date: tomorrowValue,
      startTime: "10:00",
      endTime: "11:00",
      paymentScreenshotUrl:
        "https://res.cloudinary.com/demo/image/upload/e2e-uploaded.png",
    });
  });

  test("self-serve /onboarding provisions unpublished draft and /t/[slug] blocks public bookings", async ({
    page,
  }) => {
    let submittedOnboarding: Record<string, unknown> | null = null;

    await injectE2EUser(page, {
      uid: "e2e-onboarder",
      email: "founder@newturf.in",
      displayName: "New Founder",
      phone: "9876501234",
    });

    await installOfflineRoutes(page, {
      onCreateOnboarding: (body) => {
        submittedOnboarding = body;
      },
    });

    await page.goto("/onboarding");

    // Fill Section 1: Name & Slug
    await page.locator("#turf-name").fill("Emerald Kick Arena");
    await expect(page.locator("#turf-slug")).toHaveValue("emerald-kick-arena");
    await expect(page.locator("#turf-slug-status")).toContainText(
      /is available/i,
    );
    await page.getByRole("button", { name: /^Next$/i }).click();

    // Section 2: Trigger Auto-Detect Location fallback safely (no live geolocation needed)
    await page.getByRole("button", { name: /Auto-Detect Location/i }).click();
    await page.locator("#turf-address").fill("45 Baner Link Road");
    await page.locator("#turf-city").fill("Pune");
    await page.locator("#turf-state").fill("Maharashtra");
    await page.locator("#turf-postal-code").fill("411045");
    await page.getByRole("button", { name: /^Next$/i }).click();

    // Section 3: Sports & Hourly Pricing
    await page.getByRole("button", { name: "Cricket" }).click();
    await page.getByRole("button", { name: /^Next$/i }).click();

    // Section 4: Upload Turf Photo
    await page.locator("#turf-images-input").setInputFiles({
      name: "turf-cover.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BYTES,
    });
    await expect(page.getByAltText("Uploaded turf photo 1")).toBeVisible();
    await page.getByRole("button", { name: /^Next$/i }).click();

    // Section 5: Hours & Timezone
    await page.getByRole("button", { name: /^Next$/i }).click();

    // Section 6: Admin Contact (Google email is read-only)
    await expect(page.locator("#admin-email")).toHaveValue(
      "owner@turf.in",
    );
    await page.locator("#admin-phone").fill("9876543219");
    await page.getByRole("button", { name: /^Next$/i }).click();

    // Section 7: Customer UPI & QR
    await page.locator("#upi-id").fill("emeraldkick@okicici");
    await page.locator("#qr-upload-input").setInputFiles({
      name: "turf-qr.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BYTES,
    });
    await expect(page.getByAltText("Uploaded booking QR code")).toBeVisible();

    await page.getByRole("button", { name: "Create Turf Draft" }).click();

    await expect(
      page.getByRole("heading", { name: "Turf Published with 30-Day Free Trial" }),
    ).toBeVisible();
    await expect(page.getByText(/30-Day Free Trial Active/i)).toBeVisible();

    expect(submittedOnboarding).toMatchObject({
      name: "Emerald Kick Arena",
      slug: "emerald-kick-arena",
      courtCount: 1,
      paymentConfig: {
        upiId: "emeraldkick@okicici",
        advancePaymentAmount: 100,
      },
    });

    // Navigate to /t/emerald-kick-arena and verify public bookings are blocked
    await page.getByRole("link", { name: "Preview Public URL" }).click();
    await expect(page).toHaveURL(/\/t\/emerald-kick-arena/);
    await expect(
      page.getByText("This turf is currently unavailable for online bookings."),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Book Slot/i }),
    ).toHaveCount(0);
  });

  test("/admin shows BillingStatusBanner & SubAdminManager for turf_admin, and hides payment/QR/team controls for restricted sub_admin", async ({
    page,
  }) => {
    // 1. Primary turf_admin with 2 turfs (draft + published)
    await injectE2EUser(page, {
      uid: "e2e-owner",
      email: "owner@apexturf.in",
      displayName: "Turf Owner",
      adminTurfs: [
        {
          turfId: "turf-draft",
          turfName: "Green Valley Draft",
          slug: "green-valley-draft",
          turfStatus: "unpublished",
          subscriptionStatus: "inactive",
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
        },
        {
          turfId: "turf-apex",
          turfName: "Apex Turf Arena",
          slug: "apex-turf-arena",
          turfStatus: "published",
          subscriptionStatus: "active",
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
        },
      ],
    });

    let invitedSubAdminPayload: Record<string, unknown> | null = null;
    await installOfflineRoutes(page, {
      onInviteSubAdmin: (body) => {
        invitedSubAdminPayload = body;
      },
    });

    await page.goto("/admin?turfId=turf-draft");

    await expect(
      page.getByRole("button", { name: /Activate Monthly Subscription/i }),
    ).toBeVisible();
    await expect(page.locator("#desktop-turf-switcher")).toBeVisible();

    // Open Sub-Admins tab and invite a restricted sub-admin
    await page
      .getByRole("navigation", { name: "Admin dashboard navigation" })
      .getByRole("button", { name: "Sub-Admins" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Sub-Admin Team & Permissions" }),
    ).toBeVisible();

    await page.locator("#subadmin-email").fill("ops-staff@apexturf.in");
    await page.getByRole("button", { name: "Send Sub-Admin Invite" }).click();
    await expect(page.getByText(/Pending invite created/i)).toBeVisible();
    expect(invitedSubAdminPayload).toMatchObject({
      email: "ops-staff@apexturf.in",
      permissions: { canManageSubAdmins: false },
    });

    // 2. Restricted sub_admin context
    const restrictedPerms = {
      canViewBookings: true,
      canManageBookings: true,
      canViewPayments: false,
      canManageQrUpi: false,
      canManageCourts: false,
      canViewAnalytics: true,
      canManageSettings: true,
      canManageSubAdmins: false,
    };

    const subPage = await page.context().newPage();
    await injectE2EUser(subPage, {
      uid: "e2e-subadmin",
      email: "ops-staff@apexturf.in",
      displayName: "Restricted Staff",
      adminTurfs: [
        {
          turfId: "turf-draft",
          turfName: "Green Valley Draft",
          slug: "green-valley-draft",
          turfStatus: "unpublished",
          subscriptionStatus: "inactive",
          role: "sub_admin",
          isActive: true,
          permissions: restrictedPerms,
        },
      ],
    });

    await installOfflineRoutes(subPage, {
      adminTurfDetails: {
        "turf-draft": {
          turf: {
            id: "turf-draft",
            name: "Green Valley Draft",
            slug: "green-valley-draft",
            status: "unpublished",
            ownerUid: "e2e-owner",
            location: PUBLISHED_TURF_FIXTURE.location,
            availableSports: ["FOOTBALL", "CRICKET"],
            courtCount: 2,
            facilities: ["Floodlights"],
            images: PUBLISHED_TURF_FIXTURE.images,
            adminDetails: { email: "owner@apexturf.in", phone: "9876543210" },
            paymentConfig: {
              upiId: "hidden@okaxis",
              advancePaymentAmount: 70,
            },
            operatingHours: { openHour: 6, closeHour: 24 },
            timezone: "Asia/Kolkata",
            pricingDefaults: PUBLISHED_TURF_FIXTURE.pricingDefaults,
            subscription: {
              provider: "dodo",
              status: "inactive",
              productId: "pdt_test",
              currentPeriodEnd: null,
              lastPaymentStatus: null,
              updatedAt: Date.now(),
            },
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
          role: "sub_admin",
          permissions: restrictedPerms,
        },
      },
    });

    await subPage.goto("/admin?turfId=turf-draft");

    await expect(subPage.getByText("Sub-Admin Workspace")).toBeVisible();
    await expect(
      subPage.getByText("Ask the main Turf Admin to activate the subscription."),
    ).toBeVisible();
    await expect(
      subPage.getByRole("button", { name: /Activate Monthly Subscription/i }),
    ).toHaveCount(0);

    // Revenue/payment stats hidden behind notice
    await expect(
      subPage
        .locator(
          "text=/Payment & revenue details require View Payments permission/i >> visible=true",
        )
        .first(),
    ).toBeVisible();
    await expect(subPage.getByText("Total Revenue")).toHaveCount(0);

    // Sub-Admins & Courts tabs are hidden
    const subNav = subPage.getByRole("navigation", {
      name: "Admin dashboard navigation",
    });
    await expect(subNav.getByRole("button", { name: "Sub-Admins" })).toHaveCount(0);
    await expect(
      subNav.getByRole("button", { name: "Grounds & Courts" }),
    ).toHaveCount(0);

    // Settings hides UPI/QR edit inputs
    await subNav.getByRole("button", { name: "Settings" }).click();
    await expect(
      subPage.getByText(
        "QR code and UPI configuration requires Manage QR & UPI permission.",
      ),
    ).toBeVisible();
    await expect(subPage.locator("#settings-upi-id")).toHaveCount(0);
    await expect(subPage.locator("#settings-advance-amount")).toHaveCount(0);

    await subPage.close();
  });

  test("/super-admin acts strictly as read-only inspector with zero admin creation controls", async ({
    page,
  }) => {
    await injectE2EUser(page, {
      uid: "e2e-super",
      email: "super@turfsaas.in",
      displayName: "Platform Inspector",
      isSuperAdmin: true,
      adminTurfs: [],
    });

    await installOfflineRoutes(page);
    await page.goto("/super-admin");

    await expect(
      page.getByRole("heading", { name: /Registered Turfs \(2\)/i }),
    ).toBeVisible();
    await expect(page.getByText("Total Turfs")).toBeVisible();
    await expect(page.getByText("Active Subscriptions")).toBeVisible();
    await expect(
      page.locator("table").getByText("Apex Turf Arena"),
    ).toBeVisible();
    await expect(
      page.locator("table").getByText("Green Valley Draft"),
    ).toBeVisible();

    // Zero forms or manual turf-admin creation buttons/inputs
    await expect(page.locator("form")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /Add Admin|Create Admin|Block/i }),
    ).toHaveCount(0);
  });
});
