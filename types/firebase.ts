import type { Timestamp } from "firebase/firestore";

// ============================================
// MULTI-TENANT ENUMS & STATUS TYPES
// ============================================

export type TurfStatus = "unpublished" | "published" | "suspended";

export type SubscriptionStatus =
  | "trialing"
  | "inactive"
  | "pending"
  | "active"
  | "on_hold"
  | "failed"
  | "cancelled"
  | "expired";

export type SportType = "FOOTBALL" | "CRICKET" | "BADMINTON" | (string & {});

export type CourtType = "GROUND" | "BADMINTON" | "COURT";

export type BookingStatus =
  | "HOLDING"
  | "PAYMENT_SUBMITTED"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "NO_SHOW"
  | "CANCELLED"
  | "COMPLETED";

export type PaymentStatus = "PENDING" | "SUBMITTED" | "APPROVED" | "REJECTED";

export type TenantRole = "turf_admin" | "sub_admin";

// ============================================
// COLLECTION: turfs/{turfId}
// ============================================

export interface TurfLocation {
  address: string;
  city: string;
  state?: string;
  country?: string;
  postalCode?: string;
  lat?: number;
  lng?: number;
  source: "geolocation" | "manual";
}

export interface TurfAdminDetails {
  email: string;
  phone: string;
}

export interface TurfPaymentConfig {
  upiId: string;
  qrImageUrl?: string;
  advancePaymentAmount: number;
}

export interface TurfOperatingHours {
  openHour: number; // 0..23
  closeHour: number; // 1..24, > openHour
}

export interface TurfPricingDefaults {
  cricket: number;
  football: number;
  badminton: number;
}

export interface TurfSubscription {
  provider: "dodo";
  status: SubscriptionStatus;
  productId: string;
  customerId?: string;
  subscriptionId?: string;
  lastCheckoutSessionId?: string;
  trialEndsAt?: Timestamp;
  currentPeriodEnd?: Timestamp;
  lastPaymentStatus?: "succeeded" | "failed";
  /** Epoch ms from Dodo webhook-timestamp header to reject stale out-of-order events. */
  lastEventTimestamp?: number;
  updatedAt: Timestamp;
}

export interface TurfDocument {
  id: string;
  name: string;
  /** Lowercase ^[a-z0-9-]{3,40}$, reserved atomically via turfSlugs/{slug}. */
  slug: string;
  /** "unpublished" on onboarding; "published" only while subscription.status === "active". */
  status: TurfStatus;
  ownerUid: string;
  location: TurfLocation;
  availableSports: SportType[];
  courtCount: number;
  facilities: string[];
  images: string[];
  adminDetails: TurfAdminDetails;
  paymentConfig: TurfPaymentConfig;
  operatingHours: TurfOperatingHours;
  /** IANA timezone (default "Asia/Kolkata"), validated via Intl.DateTimeFormat. */
  timezone: string;
  pricingDefaults: TurfPricingDefaults;
  subscription: TurfSubscription;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  publishedAt?: Timestamp;
}

// ============================================
// COLLECTION: turfSlugs/{slug}
// ============================================

export interface TurfSlugDoc {
  slug: string;
  turfId: string;
  ownerUid: string;
  status: TurfStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ============================================
// SUBCOLLECTION: turfs/{turfId}/courts/{courtId}
// ============================================

export interface Court {
  id: string;
  turfId: string;
  name: string;
  type: CourtType;
  allowedSports: SportType[];
  isActive: boolean;
  pricePerHour: number;
  sportPrices?: Partial<Record<SportType, number>>;
  conflictingCourtIds?: string[];
  displayOrder: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ============================================
// SUBCOLLECTION: turfs/{turfId}/members/{uid}
// ============================================

export interface SubAdminPermissions {
  canViewBookings: boolean;
  canManageBookings: boolean;
  canManageCourts: boolean;
  canViewPayments: boolean;
  canManageQrUpi: boolean;
  canViewAnalytics: boolean;
  canManageSettings: boolean;
  /** ALWAYS false for sub_admin; true ONLY for turf_admin. */
  canManageSubAdmins: boolean;
}

export interface TurfMember {
  uid: string;
  turfId: string;
  email: string;
  name: string;
  phone?: string;
  role: TenantRole;
  isActive: boolean;
  permissions: SubAdminPermissions;
  invitedBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ============================================
// SUBCOLLECTION: turfs/{turfId}/invites/{normalizedEmail}
// ============================================

export interface TurfInvite {
  email: string;
  turfId: string;
  turfName: string;
  slug: string;
  name?: string;
  phone?: string;
  role: "sub_admin";
  permissions: SubAdminPermissions;
  invitedBy: string;
  status: "pending";
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ============================================
// COLLECTION: users/{uid} & SUBCOLLECTIONS
// ============================================

/**
 * Multi-tenant player/owner user profile.
 * Intentionally excludes privilege fields (`role`, `isBlocked`, `unblockRequest`).
 */
export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  photoURL?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AdminTurfSummary {
  turfId: string;
  turfName: string;
  slug: string;
  role: TenantRole;
  isActive: boolean;
  turfStatus: TurfStatus;
  updatedAt: Timestamp;
}

export interface RecentTurfEntry {
  turfId: string;
  slug: string;
  name: string;
  city: string;
  sports: SportType[];
  coverImage: string;
  minPrice: number;
  visitedAt: Timestamp;
}

// ============================================
// SUBCOLLECTION: turfs/{turfId}/bookings/{bookingId}
// ============================================

export interface Booking {
  id: string;
  turfId: string;
  userId: string;
  userName: string;
  userPhone: string;
  userPhotoUrl?: string;
  courtId: string;
  courtName?: string;
  sport: SportType;
  /** Local turf date in YYYY-MM-DD (evaluated in turf.timezone). */
  date: string;
  startTime: Timestamp;
  endTime: Timestamp;
  status: BookingStatus;
  totalAmount: number;
  reservationFee: number;
  remainingAmount: number;
  isRemainingPaid: boolean;
  paymentScreenshotUrl?: string;
  paymentStatus: PaymentStatus;
  reviewedBy?: string;
  reviewedAt?: Timestamp;
  rejectionReason?: string;
  remainingPaidAt?: Timestamp;
  isAdminBooking?: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  confirmedAt?: Timestamp;
}

// ============================================
// SUBCOLLECTION: turfs/{turfId}/bookingHistory/{historyId}
// ============================================

export type BookingHistoryAction =
  | "CREATED"
  | "STATUS_CHANGED"
  | "PAYMENT_RECEIVED"
  | "REMAINING_PAID"
  | "ADMIN_CONFIRMED"
  | "NO_SHOW_MARKED"
  | "CANCELLED"
  | "COMPLETED";

export interface BookingHistory {
  id: string;
  bookingId: string;
  turfId: string;
  action: BookingHistoryAction;
  oldStatus?: BookingStatus;
  newStatus?: BookingStatus;
  changedBy: "USER" | "ADMIN" | "SYSTEM";
  changedByUserId?: string;
  metadata?: Record<string, unknown>;
  timestamp: Timestamp;
}

// ============================================
// SUBCOLLECTION: turfs/{turfId}/dailyStats/{YYYY-MM-DD}
// ============================================

export interface DailySportStat {
  revenue: number;
  count: number;
}

export interface DailyStats {
  date: string;
  turfId: string;
  totalRevenue: number;
  collectedPaid: number;
  remainingDue: number;
  pendingReview: number;
  bookingCount: number;
  bySport: Record<string, DailySportStat>;
  updatedAt: Timestamp;
}

// ============================================
// COLLECTION: dodoWebhookEvents/{webhookId}
// ============================================

export interface DodoWebhookEvent {
  webhookId: string;
  eventType: string;
  turfId?: string;
  subscriptionId?: string;
  receivedAt: Timestamp;
  processedAt: Timestamp;
  status: "processed" | "ignored";
}

// ============================================
// API PROJECTION & SERIALIZED DTO TYPES
// ============================================

export interface PublicCourtProjection {
  id: string;
  turfId: string;
  name: string;
  type: CourtType;
  allowedSports: SportType[];
  isActive: boolean;
  pricePerHour: number;
  sportPrices?: Partial<Record<SportType, number>>;
  conflictingCourtIds?: string[];
  displayOrder: number;
}

export interface PublishedTurfProjection {
  id: string;
  name: string;
  slug: string;
  status: "published";
  location: TurfLocation;
  availableSports: SportType[];
  courtCount: number;
  facilities: string[];
  images: string[];
  paymentConfig: TurfPaymentConfig;
  adminDetails: {
    phone: string;
  };
  operatingHours: TurfOperatingHours;
  timezone: string;
  pricingDefaults: TurfPricingDefaults;
  courts: PublicCourtProjection[];
  minPrice: number;
}

export interface UnavailableTurfProjection {
  id: string;
  name: string;
  slug: string;
  status: "unpublished" | "suspended";
}

export type PublicTurfProjection =
  | PublishedTurfProjection
  | UnavailableTurfProjection;

export interface SerializedBooking {
  id: string;
  turfId: string;
  turfName?: string;
  turfSlug?: string;
  userId: string;
  userName: string;
  userPhone: string;
  userPhotoUrl?: string;
  courtId: string;
  courtName?: string;
  sport: SportType;
  date: string;
  startTime: number; // epoch ms
  endTime: number; // epoch ms
  status: BookingStatus;
  totalAmount: number;
  reservationFee: number;
  remainingAmount: number;
  isRemainingPaid: boolean;
  paymentScreenshotUrl?: string;
  paymentStatus?: PaymentStatus;
  reviewedBy?: string;
  reviewedAt?: number;
  rejectionReason?: string;
  remainingPaidAt?: number;
  isAdminBooking?: boolean;
  createdAt: number;
  updatedAt: number;
  confirmedAt?: number;
}

export interface SuperAdminTurfSummary {
  id: string;
  name: string;
  slug: string;
  city: string;
  state?: string;
  address?: string;
  courtCount: number;
  status: TurfStatus;
  subscriptionStatus: SubscriptionStatus;
  currentPeriodEnd: number | null;
  trialEndsAt?: number | null;
  dodoSubscriptionId?: string | null;
  dodoCustomerId?: string | null;
  ownerEmail: string;
  ownerPhone?: string;
  upiId?: string;
  advancePaymentAmount?: number;
  availableSports?: SportType[];
  facilities?: string[];
  openHour?: number;
  closeHour?: number;
  timezone?: string;
  createdAt: number;
}

export interface SuperAdminUserSummary {
  uid: string;
  name: string;
  email: string;
  phone: string;
  photoURL?: string;
  role: string;
  createdAt: number;
}
