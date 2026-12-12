import { Timestamp } from "firebase/firestore";

// ============================================
// ENUMS & CONSTANTS
// ============================================

export type CourtType = "GROUND" | "BADMINTON";
export type SportType = "FOOTBALL" | "CRICKET" | "BADMINTON";

export type BookingStatus =
  | "HOLDING"
  | "PAYMENT_SUBMITTED"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "NO_SHOW"
  | "CANCELLED"
  | "COMPLETED";

export type PaymentStatus = "PENDING" | "SUBMITTED" | "APPROVED" | "REJECTED";
export type AdminRole = "owner" | "staff";

// ============================================
// COLLECTION: users
// ============================================

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string; // Made required for Google Auth
  photoURL?: string; // Base64 string
  isBlocked: boolean;
  role?: "admin" | "user";
  blockedAt?: Timestamp; // When the user was first blocked
  lastPaidMonth?: string; // YYYY-MM
  unblockRequest?: {
    screenshotUrl: string;
    status: "PENDING" | "REJECTED";
    requestedAt: Timestamp;
  };
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ============================================
// COLLECTION: admins
// ============================================

export interface Admin {
  id: string;
  name: string;
  phone: string;
  email?: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: Timestamp;
}

// ============================================
// COLLECTION: courts
// ============================================

export interface Court {
  id: string;
  name: string;
  type: CourtType;
  allowedSports: SportType[];
  isActive: boolean;
  pricePerHour: number;
  sportPrices?: Partial<Record<SportType, number>>;
  peakHourPrice?: number;
  conflictingCourtIds?: string[];
  displayOrder?: number;
  createdAt: Timestamp;
}

export const COURT_IDS = {
  GROUND: "ground",
  BADMINTON_1: "badminton_1",
  BADMINTON_2: "badminton_2",
} as const;

// ============================================
// COLLECTION: bookings
// ============================================

export interface Booking {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  userPhotoURL?: string;
  courtId: string;
  sport: SportType;
  startTime: Timestamp;
  endTime: Timestamp;
  date: string;
  status: BookingStatus;
  totalAmount: number;
  reservationFee: number;
  remainingAmount: number;
  isRemainingPaid: boolean;
  remainingPaidAt?: Timestamp;
  holdExpiresAt?: Timestamp;
  arrivalDeadline?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  confirmedAt?: Timestamp;
  completedAt?: Timestamp;
  isAdminBooking?: boolean;
}

// ============================================
// COLLECTION: payments
// ============================================

export interface Payment {
  id: string;
  bookingId: string;
  userId: string;
  amount: number;
  paymentType: "RESERVATION" | "REMAINING" | "FULL";
  screenshotUrl?: string;
  status: PaymentStatus;
  reviewedBy?: string;
  reviewedAt?: Timestamp;
  rejectionReason?: string;
  createdAt: Timestamp;
}

// ============================================
// COLLECTION: booking_history
// ============================================

export interface BookingHistory {
  id: string;
  bookingId: string;
  action:
    | "CREATED"
    | "STATUS_CHANGED"
    | "PAYMENT_RECEIVED"
    | "REMAINING_PAID"
    | "ADMIN_CONFIRMED"
    | "NO_SHOW_MARKED"
    | "CANCELLED"
    | "COMPLETED";
  oldStatus?: BookingStatus;
  newStatus?: BookingStatus;
  changedBy: "USER" | "ADMIN" | "SYSTEM";
  changedByUserId?: string;
  metadata?: Record<string, unknown>;
  timestamp: Timestamp;
}

// ============================================
// HELPER TYPES & CONSTANTS
// ============================================

export const SPORT_TO_COURT_MAP: Record<SportType, string[]> = {
  FOOTBALL: [COURT_IDS.GROUND],
  CRICKET: [COURT_IDS.GROUND],
  BADMINTON: [COURT_IDS.BADMINTON_1, COURT_IDS.BADMINTON_2],
};

export const PRICING = {
  GROUND_PER_HOUR: 400,
  BADMINTON_PER_HOUR: 300,
  RESERVATION_FEE: 70,
  PEAK_HOUR_MULTIPLIER: 1.5,
  PEAK_HOURS: { start: 17, end: 21 },
} as const;
