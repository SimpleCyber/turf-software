import type {
  BookingStatus,
  PaymentStatus,
  PublicCourtProjection,
  PublicTurfProjection,
  PublishedTurfProjection,
  SportType,
  SubscriptionStatus,
  TurfLocation,
  TurfOperatingHours,
  TurfPaymentConfig,
  TurfPricingDefaults,
  TurfStatus,
} from "@/types/firebase";

export type {
  BookingStatus,
  PaymentStatus,
  PublicCourtProjection,
  PublicTurfProjection,
  PublishedTurfProjection,
  SportType,
  SubscriptionStatus,
  TurfLocation,
  TurfOperatingHours,
  TurfPaymentConfig,
  TurfPricingDefaults,
  TurfStatus,
};

/**
 * Client-side normalized booking representation used across booking grids,
 * history views, and admin review modals.
 */
export type Booking = {
  id: string;
  turfId?: string;
  turfName?: string;
  turfSlug?: string;
  userId?: string;
  userName?: string;
  userPhone?: string;
  userPhotoUrl?: string;
  sport: SportType | string;
  /** Fractional turf-local hour (e.g., 17.5 for 17:30). */
  startTime: number;
  /** Fractional turf-local hour (e.g., 19 for 19:00; 24 for midnight end). */
  endTime: number;
  startTimestamp?: number;
  endTimestamp?: number;
  amount?: number;
  courtId?: string;
  courtName?: string;
  date: string; // YYYY-MM-DD
  status?: BookingStatus | string;
  totalAmount?: number;
  reservationFee?: number;
  remainingAmount?: number;
  isRemainingPaid?: boolean;
  paymentScreenshotUrl?: string;
  paymentStatus?: PaymentStatus;
  rejectionReason?: string;
  isAdminBooking?: boolean;
};

/**
 * Lightweight turf summary used on home discovery cards and recent-visits lists.
 */
export type TurfSummaryCard = {
  turfId: string;
  slug: string;
  name: string;
  city: string;
  sports: SportType[];
  coverImage: string;
  minPrice: number;
  status?: TurfStatus;
  visitedAt?: number;
};
