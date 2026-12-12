import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  runTransaction,
  Timestamp,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Booking,
  BookingStatus,
  SportType,
  SPORT_TO_COURT_MAP,
  PRICING,
} from "@/types/firebase";
import { getGlobalSettings } from "./settingsService";

const HOLD_DURATION_MS = 5 * 60 * 1000; // 5 minutes

// Simple utility to remove undefined fields from an object
function sanitizeData(obj: any) {
  const sanitized = { ...obj };
  Object.keys(sanitized).forEach((key) => {
    if (sanitized[key] === undefined) {
      delete sanitized[key];
    }
  });
  return sanitized;
}

// ============================================
// CHECK SLOT AVAILABILITY (Overlap Detection)
// ============================================

export async function checkSlotAvailability(
  courtId: string,
  startTime: Date,
  endTime: Date,
): Promise<{ available: boolean; conflictingBookings: Booking[] }> {
  const bookingsRef = collection(db, "bookings");
  const startTs = Timestamp.fromDate(startTime);
  const endTs = Timestamp.fromDate(endTime);

  console.log(
    `[checkSlotAvailability] Checking: ${courtId} from ${startTime.toLocaleString()} to ${endTime.toLocaleString()}`,
  );

  // Query for potentially overlapping bookings
  // A booking overlaps if: existingStart < newEnd AND existingEnd > newStart
  const q = query(
    bookingsRef,
    where("courtId", "==", courtId),
    where("status", "in", [
      "HOLDING",
      "PAYMENT_SUBMITTED",
      "CONFIRMED",
      "IN_PROGRESS",
    ]),
    where("startTime", "<", endTs),
  );

  const snapshot = await getDocs(q);

  // Client-side filter for the second condition (Firestore limited inequality support across fields)
  const conflictingBookings = snapshot.docs
    .map((doc) => ({ id: doc.id, ...doc.data() }) as Booking)
    .filter((booking) => booking.endTime.toDate() > startTime);

  return {
    available: conflictingBookings.length === 0,
    conflictingBookings,
  };
}

// ============================================
// FIND AVAILABLE COURT
// ============================================

export async function findAvailableCourt(
  sport: SportType,
  startTime: Date,
  endTime: Date,
): Promise<string | null> {
  const eligibleCourts = SPORT_TO_COURT_MAP[sport];

  for (const courtId of eligibleCourts) {
    const { available } = await checkSlotAvailability(
      courtId,
      startTime,
      endTime,
    );
    if (available) {
      return courtId;
    }
  }

  return null;
}

// ============================================
// CALCULATE PRICING
// ============================================

export function calculateBookingPrice(
  sport: SportType,
  startTime: Date,
  endTime: Date,
  settings?: any, // Accept global settings
): { totalAmount: number; reservationFee: number; remainingAmount: number } {
  const durationHours =
    (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60);

  let baseRate =
    sport === "BADMINTON"
      ? settings?.priceBadminton || PRICING.BADMINTON_PER_HOUR
      : sport === "CRICKET"
        ? settings?.priceCricket || PRICING.GROUND_PER_HOUR
        : settings?.priceFootball || PRICING.GROUND_PER_HOUR;

  const startHour = startTime.getHours();
  const isPeakHour =
    startHour >= PRICING.PEAK_HOURS.start && startHour < PRICING.PEAK_HOURS.end;

  const rate = isPeakHour ? baseRate * PRICING.PEAK_HOUR_MULTIPLIER : baseRate;
  const totalAmount = Math.round(rate * durationHours);
  const reservationFee =
    settings?.advancePaymentAmount ?? PRICING.RESERVATION_FEE;
  const remainingAmount = totalAmount - reservationFee;

  console.log(
    `[calculateBookingPrice] ${sport}: ${durationHours}h @ ${rate}/h. Total: ${totalAmount}, Remaining: ${remainingAmount}`,
  );

  return { totalAmount, reservationFee, remainingAmount };
}

// ============================================
// CREATE BOOKING (Transaction)
// ============================================

export async function createBooking(
  userId: string,
  userName: string,
  userPhone: string,
  sport: SportType,
  startTime: Date,
  endTime: Date,
  specificCourtId?: string,
  paymentScreenshot?: string,
  isAdmin?: boolean,
): Promise<{ success: boolean; bookingId?: string; error?: string }> {
  try {
    const now = new Date();
    if (startTime.getTime() < now.getTime() - 60 * 1000) {
      return {
        success: false,
        error: "Cannot book a time slot in the past.",
      };
    }
    if (endTime <= startTime) {
      return {
        success: false,
        error: "End time must be after start time.",
      };
    }
    const endOfDay = new Date(startTime);
    endOfDay.setHours(24, 0, 0, 0);
    if (endTime > endOfDay) {
      return {
        success: false,
        error: "Cannot book ahead of today's date.",
      };
    }

    console.log(
      `[createBooking] Initiating booking for ${userName} (${sport}) at ${startTime.toLocaleString()}${isAdmin ? " [ADMIN]" : ""}`,
    );
    const settings = await getGlobalSettings();
    const result = await runTransaction(db, async (transaction) => {
      // Find court
      let courtId = specificCourtId;

      if (courtId) {
        // Check if the specific court is available
        const { available } = await checkSlotAvailability(
          courtId,
          startTime,
          endTime,
        );
        if (!available) {
          throw new Error(
            "Selected court is not available for this time slot.",
          );
        }
      } else {
        // Auto-assign available court
        const availableCourtId = await findAvailableCourt(
          sport,
          startTime,
          endTime,
        );
        courtId = availableCourtId || undefined;
      }

      if (!courtId) {
        throw new Error("This slot is no longer available.");
      }

      const pricing = calculateBookingPrice(
        sport,
        startTime,
        endTime,
        settings,
      );

      const bookingRef = doc(collection(db, "bookings"));
      const bookingData: Omit<Booking, "id"> = {
        userId,
        userName,
        userPhone,
        courtId,
        sport,
        startTime: Timestamp.fromDate(startTime),
        endTime: Timestamp.fromDate(endTime),
        date: `${startTime.getFullYear()}-${(startTime.getMonth() + 1).toString().padStart(2, "0")}-${startTime.getDate().toString().padStart(2, "0")}`,
        status: isAdmin ? "CONFIRMED" : "PAYMENT_SUBMITTED",
        totalAmount: pricing.totalAmount,
        reservationFee: pricing.reservationFee,
        remainingAmount: pricing.remainingAmount,
        isRemainingPaid: isAdmin || false,
        isAdminBooking: isAdmin || undefined,
        holdExpiresAt: Timestamp.fromDate(
          new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h hold for admin check
        ),
        createdAt: serverTimestamp() as Timestamp,
        updatedAt: serverTimestamp() as Timestamp,
      };

      transaction.set(bookingRef, sanitizeData(bookingData));

      // Create Payment Record
      if (paymentScreenshot && !isAdmin) {
        const paymentRef = doc(collection(db, "payments"));
        const paymentData = {
          bookingId: bookingRef.id,
          userId,
          amount: pricing.reservationFee,
          paymentType: "RESERVATION",
          screenshotUrl: paymentScreenshot, // Base64 string for now
          status: "PENDING",
          createdAt: serverTimestamp(),
        };
        transaction.set(paymentRef, sanitizeData(paymentData));
      }

      // Add history
      const historyRef = doc(collection(db, "booking_history"));
      transaction.set(historyRef, {
        bookingId: bookingRef.id,
        action: isAdmin ? "ADMIN_CONFIRMED" : "CREATED",
        newStatus: isAdmin ? "CONFIRMED" : "PAYMENT_SUBMITTED",
        changedBy: isAdmin ? "ADMIN" : "USER",
        changedByUserId: userId,
        timestamp: serverTimestamp(),
      });

      return { success: true, bookingId: bookingRef.id };
    });

    console.log(`[createBooking] Success! Booking ID: ${result.bookingId}`);
    return result;
  } catch (error: any) {
    console.error(`[createBooking] Error:`, error);
    return { success: false, error: error.message };
  }
}
