# Competitive Research & Feature Proposal Report (R5)

**Project:** `turf-software` Multi-Tenant Sports Turf SaaS Transformation  
**Milestone:** M0 (Pre-Implementation Competitive Research)  
**Scope Alignment:** Satisfies Requirement R5 prior to any out-of-scope feature work; directly informs Requirements R1–R4.

---

## 1. Executive Summary

To transform `turf-software` from a single-tenant booking application into a scalable multi-tenant SaaS platform supporting **100+ sports turfs on a monthly subscription model**, we conducted online competitive research across studio/venue schedulers, Indian sports turf SaaS platforms, and global court/space reservation systems.

### Key Findings
1. **Market Positioning of "Laya" vs. Sports Turf Leaders:** Online research indicates that **"Laya"** appears primarily in adjacent fitness/dance/yoga studio scheduling (*Laya Studio Connect*) and localized resort/venue contexts (plus unrelated *Laya Healthcare*), rather than operating as a mainstream, scaled Indian sports turf marketplace. Benchmarking Laya's lightweight venue/studio registration model alongside Indian sports turf SaaS leaders (**Playo**, **Hudle**, **TurfTown**, **PlaySpots**, **KheloMore**) and global court/space SaaS benchmarks (**CourtReserve**, **Skedda / AllBooked**) provides a complete view of both regional operator ergonomics and enterprise multi-tenant architecture.
2. **Winning Multi-Tenant Pattern:** Successful turf SaaS products isolate every facility under a strict tenant root (`turfId` + unique public `slug`), allow operators to complete self-serve onboarding in an unpublished/draft state before paying, enforce granular staff RBAC (especially separating front-desk booking actions from financial/UPI/QR configuration), and optimize returning player conversion through fast access to previously visited venues rather than generic sport category directories.
3. **Monetization Separation:** Keeping **platform SaaS subscriptions** (via **Dodo Payments** monthly billing + signed webhooks) cleanly decoupled from **customer slot booking payments** (direct turf UPI ID / QR code) avoids payment-aggregator settlement overhead for turf owners while giving the platform predictable recurring SaaS revenue.

---

## 2. Competitive Benchmark Analysis

### 2.1 Laya (Adjacent Studio & Regional Venue Benchmark)
* **Market Positioning:** Laya (*Laya Studio Connect*) targets boutique fitness, dance, and yoga studios with simple client registration, class/slot scheduling, and basic mobile-first management rather than multi-pitch sports turf marketplaces or multi-sport court conflict graphs.
* **Strengths to Adopt:** Low-friction client registration and straightforward booking confirmation UX for non-technical studio/venue owners.
* **Gaps for Sports Turf SaaS:** Lacks multi-sport court resource mapping (e.g., a shared football/cricket turf conflicting with sub-pitches), per-turf UPI/QR advance collection, and multi-tenant SaaS subscription gating.

### 2.2 Indian Sports Turf SaaS & Marketplace Platforms

| Platform | Positioning | Booking & Resource Model | Onboarding & Publishing | Staff RBAC | Monetization & Payments | Player Discovery UX |
|---|---|---|---|---|---|---|
| **Playo (Partner App)** | B2B2C marketplace + multi-venue extranet | Multi-venue hierarchy; real-time court/pitch calendar; ad-hoc rules & add-on rentals | Guided partner onboarding with venue verification before marketplace listing | Role-based staff controls across front desk, managers, and multi-location owners | Marketplace commission + SaaS tooling; integrated digital payments & settlement tracking | High-volume discovery by city, sport, skill level, and community game hosting |
| **Hudle (Hudle Pro)** | Club digitization, racquet sports & automation | Multi-sport court scheduling, memberships, and automated reconciliation | Streamlined digital club setup + optional whitelabel SEO booking pages | Staff permissions with stronger account security (2FA) and finance/reconciliation separation | Direct UPI/online collection, automated GST invoicing, subscription & coupon automation | Venue pages, curated sports hubs, and fast rebooking of played clubs |
| **TurfTown (Venue Manager)** | Mobile-first turf & community booking ecosystem | Fast reception-desk slot grid, coaching batch blocks, walk-in + online sync | Quick venue onboarding connecting directly to local turf community feed | Operational staff roles tailored for reception/ground managers | Partial-payment reservation + balance at venue; community tournament/slot monetization | Local turf feed, match discovery, and instant slot sheets |
| **PlaySpots** | Tier-1 to Tier-3 Indian box cricket & football turfs | Lightweight visual slot layout, quick offline/phone blocking, local tournaments | Low-friction free/lightweight setup built for rapid adoption by local operators | Basic owner vs. ground-staff operational controls | Low-barrier SaaS/booking model tuned for budget-to-mid-sized turfs | City/locality turf search and quick slot availability |
| **KheloMore (Partner App)** | Urban multi-sport hubs (Mumbai, Pune, Bengaluru) | Rapid slot configuration, lean-hour flash offers, pass/membership templates | Zero-complexity self-serve UI designed to get non-tech turf owners live in minutes | Owner + staff scheduling vs. financial settlement visibility | Instant settlement tracking, dynamic promotional passes | Localized venue listings, offers, and repeat-visit convenience |

### 2.3 Global Court & Shared-Space SaaS Benchmarks

| Platform | Positioning | Booking & Resource Model | Onboarding & Publishing | Staff RBAC | Monetization & Payments | Player Discovery UX |
|---|---|---|---|---|---|---|
| **CourtReserve** | Enterprise racquet & sports club SaaS | Deep relational hierarchy (`Organization -> Locations -> Courts -> Time Blocks -> Members`) | Structured club wizard with court-count tier selection | Granular staff hierarchy (front desk vs. coaches vs. billing admins) + member tier privileges | Tiered monthly SaaS subscription scaled by court count (~$159–$549/mo) + optional add-ons | Member-portal first: players jump straight to their home club's booking grid |
| **Skedda / AllBooked** | Best-in-class minimalist space/court scheduler | Clean responsive grid calendar, space-conflict rules, rule-based tags & booking quotas | Self-serve onboarding ("set up in an afternoon") with immediate preview before go-live | Unified email login with **venue switcher** and per-venue permission tiers (`System Admin` vs. `Booking Admin` vs. `User`) | Space-count/feature-gated monthly SaaS tiers (~$99–$199+/mo); Stripe Connect on AllBooked | Clean single-venue URLs (`/venue-slug`), minimal chrome, high mobile/desktop usability |

---

## 3. Cross-Platform Architectural & UX Comparison

### 3.1 Booking Schema & Concurrency Control
* **Industry Standard:** Every tenant owns isolated court/resource records with explicit operating hours, IANA timezone awareness, and atomic overlap checks inside database transactions. Shared physical grounds (e.g., 1 full ground overlapping with 2 half-pitches or conflicting sports) are modeled via explicit `conflictingCourtIds` within the same tenant.
* **Legacy Gap in `turf-software`:** Client-side `getDocs()` overlap checks outside Firestore transactions, unscoped `collection(db, "bookings")` listeners, single-tenant `COURT_IDS` constants, and UTC server assumptions without per-turf timezone normalization.

### 3.2 Self-Serve Onboarding & Draft-to-Published Gate
* **Industry Standard (Skedda, KheloMore, CourtReserve):** Venue creators configure their entire profile (venue details, auto-detected + editable address, sports, court count, facilities, photos, unique URL slug, and payout/contact details) *before* committing to billing, previewing their setup in a `draft`/`unpublished` state and unlocking public booking immediately upon subscription activation.
* **Legacy Gap in `turf-software`:** No self-serve onboarding existed; admins had to be manually whitelisted in `admins/{email}` by a Super Admin (`services/superAdminService.ts`).

### 3.3 Staff RBAC & Multi-Turf Operations
* **Industry Standard (Skedda, CourtReserve, Playo):** A single authenticated user can administer multiple turfs via a header **Venue Switcher**, while the primary venue owner delegates scoped permissions to staff (e.g., allowing desk staff to confirm arrivals without viewing revenue totals or altering UPI/QR payout destinations).
* **Legacy Gap in `turf-software`:** Client-side role elevation in `contexts/AuthContext.tsx` (`updateDoc(doc(db, "users", uid), { role: "admin" })`), no `firestore.rules`, and no granular permission flags separating operational booking tasks from payment/QR authority.

### 3.4 Platform Monetization vs. Customer Booking Flow
* **Industry Standard:** B2B SaaS platforms bill venues monthly via subscription checkout + automated webhooks (`active`, `renewed`, `past_due`/`on_hold`, `cancelled`), avoiding manual screenshot approvals for SaaS fees. Meanwhile, Indian turf operators strongly favor zero-commission direct **UPI ID / QR** advance collection from players.
* **Legacy Gap in `turf-software`:** Manual Super Admin UPI blocking/unblocking via screenshot uploads (`BlockedScreen`, `unblockRequest`, `super_settings`), creating unnecessary operational toil and fraud risk.

### 3.5 Player Home & Discovery UX
* **Industry Standard:** Returning players rarely browse abstract sport category cards ("Football", "Cricket", "Badminton")—they want one-tap access to the **specific turfs they already play at**, followed by fast search by turf name, city, or sport for discovering new venues.
* **Legacy Gap in `turf-software`:** Hardcoded `CATEGORIES` and `TURFS` arrays in `app/constants.ts`, single-turf SEO metadata, and non-semantic clickable `<div>` cards with accessibility barriers (`maximumScale: 1`, low-contrast `text-zinc-400` text, missing dialog ARIA attributes).

---

## 4. Recommended Feature Additions (Post-Core Roadmap)

> **Scope Guardrail:** All items below are **post-core roadmap recommendations** identified from competitive research and should **not** be implemented until core Requirements R1–R4 are complete, tested, and verified.

1. **Dynamic Peak & Weekend Pricing Rules UI (Inspired by Playo & AllBooked)**
   * *Why:* Replace static hourly rates or legacy global multipliers (`PEAK_HOUR_MULTIPLIER`) with configurable per-turf/per-court rules (e.g., weekday evening 18:00–22:00 or weekend morning rates), evaluated deterministically on both the client preview and server booking endpoint.
2. **Recurring Bookings & Coaching Academy Batch Slots (Inspired by TurfTown & CourtReserve)**
   * *Why:* Many Indian turfs generate 30–50% of baseline utilization from weekly football/cricket academies and regular corporate groups. Supporting weekly recurring slot series with atomic conflict detection reduces manual reception work.
3. **Cancellation, Rain-Out & Reschedule Policy Engine (Inspired by Hudle)**
   * *Why:* Outdoor football and box cricket turfs experience seasonal monsoon disruptions. Configurable cancellation cutoff windows and admin-triggered bulk rain-out credit/reschedule workflows cut WhatsApp support friction.
4. **Automated WhatsApp Business API Notifications (Inspired by Playo & TurfTown)**
   * *Why:* Upgrade from manual client-side `wa.me` link redirects to server-triggered WhatsApp Business templates on booking submission, payment approval/rejection, and 2-hour pre-slot reminders.
5. **Multi-Day Availability Picker & Quick-Jump Calendar (Inspired by Skedda)**
   * *Why:* Allow players on `/t/[slug]` to browse a 7-day horizontal date strip and compare court availability across upcoming weekends without reloading the view.

---

## 5. Recommended Feature Removals & Simplifications

To keep the multi-tenant SaaS clean, secure, and cost-efficient for 100+ turfs, the following legacy features and anti-patterns should be **removed or simplified**:

| Legacy Feature / Pattern | Recommended Action | Rationale |
|---|---|---|
| **Manual Super Admin Admin-Creation (`AddAdminForm`, `addAdminByEmail`, `removeAdminRole`)** | **Remove completely** | Replaced by self-serve turf onboarding (`/onboarding`) where any verified user can create and own their turf; eliminates manual bottleneck and privilege risk. |
| **Manual Super Admin Blocking & UPI Unblock Screenshots (`toggleAdminBlock`, `approveUnblockRequest`, `BlockedScreen`, `GlobalConfigForm`, `super_settings`)** | **Remove completely** | Replaced by automated **Dodo Payments** monthly subscriptions and signed webhooks that publish/unpublish turfs deterministically; Super Admin becomes a strictly read-only platform inspector. |
| **Home Page "Turf Categories" (`CATEGORIES`, `CategoryCard` in `app/constants.ts` & `HomeView.tsx`)** | **Remove & replace** | Replaced by **Recently Visited Turfs** (plus searchable Published Turfs directory), directly improving repeat-booking speed for players and eliminating hardcoded single-turf data. |
| **Single-Tenant Hardcoded Constants & Seeding (`TURFS`, `COURT_IDS`, `SPORT_TO_COURT_MAP`, `PRICING`, `lib/init-db.ts`, `"Satav Turf"` strings)** | **Remove / deprecate** | Multi-tenant turfs own their own dynamic courts, pricing defaults, operating hours, slug, and branding. |
| **Unbounded Firestore Listeners & Implicit Read Writes** | **Remove completely** | Remove triple `onSnapshot(collection(db, "users"))` in `app/admin/page.tsx`, unscoped `bookings` listeners in `hooks/useBookings.ts`, full `courts` scans in `syncSymmetricConflicts`, and `setDoc()`-on-read in `settingsService.ts` / `superAdminService.ts`. |
| **Base64 Image Fallbacks in Firestore (`ProfileView`, `PaymentModal`, `AdminSettings`)** | **Remove completely** | All images upload strictly through authenticated `POST /api/upload` (Cloudinary HTTPS URLs), avoiding Firestore 1MB document bloat and inflated read costs. |

---

## 6. Schema & UX Insights Mapped Directly to R1–R4

| Requirement | Competitive & Architectural Insight | Concrete Implementation Design for `turf-software` |
|---|---|---|
| **R1: Multi-Tenant Schema, Security & Cost Optimization** | CourtReserve & Skedda prove that strict tenant-root partitioning prevents cross-tenant leaks and keeps read costs linear as venue count grows to 100+. | • Root every tenant under `turfs/{turfId}` with subcollections `courts`, `members`, `invites`, `bookings`, `bookingHistory`, and `dailyStats/{YYYY-MM-DD}`.<br>• Enforce atomic unique slugs via `turfSlugs/{slug}` using `adminDb.runTransaction`.<br>• Lock down `firestore.rules` (default deny; no direct client writes to `bookings`, `members`, `turfs`; server-only `adminDb` writes) and verify Firebase ID tokens server-side (`requireAuth`).<br>• Replace 365-day booking scans with bounded `dailyStats` reads (`<= 31` or `<= 366` docs) and cursor-paginated queries (`limit <= 25`).<br>• Use `turf.timezone` (`Intl.DateTimeFormat`) and canonical `calculateBookingPrice` on both client preview and server booking transaction. |
| **R2: Self-Serve Onboarding & Sub-Admin RBAC** | KheloMore & Skedda show that allowing full venue setup before billing maximizes conversion, while per-capability RBAC protects payout settings from front-desk tampering. | • `/onboarding` captures turf name, auto-detected + editable location (browser geolocation + `/api/geocode/reverse` with manual fallback), sports, court count, facilities, Cloudinary images, live-checked unique slug, admin email/phone, UPI ID, and QR code.<br>• Onboarding saves `turfs/{turfId}` as `status: "unpublished"` and assigns creator `turf_admin`.<br>• Main `turf_admin` invites sub-admins with explicit flags (`canViewBookings`, `canManageBookings`, `canManageCourts`, `canViewPayments`, `canManageQrUpi`, `canViewAnalytics`, `canManageSettings`, with `canManageSubAdmins` locked to `false`), supporting pending email invites (`turfs/{turfId}/invites/{email}`) claimed on verified sign-in.<br>• Server endpoints strip payment proof/revenue fields when `!canViewPayments` and reject QR/UPI mutations (`403`) when `!canManageQrUpi`. |
| **R3: Super Admin Inspector & Dodo Payments Billing** | Separating platform SaaS billing from venue-to-player UPI payments matches Indian turf operator expectations while keeping SaaS revenue automated. | • Super Admin is verified server-side via `SUPER_ADMIN_EMAILS` and restricted to read-only inspection (`GET /api/super-admin/turfs`, `GET /api/super-admin/summary`).<br>• `POST /api/billing/checkout` initiates a Dodo Payments monthly subscription checkout session using server-only `.env` credentials.<br>• `POST /api/webhooks/dodo` verifies `standardwebhooks` signatures on the raw request body, deduplicates `webhook-id` via `dodoWebhookEvents/{webhookId}`, ignores out-of-order timestamps, and transitions `turf.status` between `"published"` and `"unpublished"`.<br>• Public `POST /api/turfs/[turfId]/bookings` blocks unpublished turfs (`403 TURF_UNPUBLISHED`) while keeping active turfs' customer bookings on each turf's UPI ID / QR flow. |
| **R4: End-User Home Page, UI & Accessibility** | Returning players convert fastest when greeted by recently visited venues; clean semantic HTML and WCAG 2.1 AA compliance improve mobile usability on turf sidelines. | • Replace home categories with **Recently Visited Turfs** (`users/{uid}/recentTurfs` `limit(8)` for signed-in users; `localStorage` for guests, reconciled against live published status) plus paginated Published Turfs discovery.<br>• Preserve the core booking flow on `/t/[slug]` (including `PhoneModal`, sport tabs, hourly grid, `BookingModal`, `PaymentModal` UPI/QR flow, and WhatsApp confirmation).<br>• Remove `maximumScale: 1`, convert clickable `<div>`s into `<button>`/`<Link>`, add `role="dialog"`/`aria-modal="true"` + Escape handling on modals, enforce `>= 4.5:1` text contrast and `44x44px` touch targets, and guarantee zero horizontal overflow at `375px` and `1280px`. |
