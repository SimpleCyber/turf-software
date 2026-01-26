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

const HOLD_DURATION_MS = 5 * 60 * 1000; // 5 minutes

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
): { totalAmount: number; reservationFee: number; remainingAmount: number } {
  const durationHours =
    (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60);

  const baseRate =
    sport === "BADMINTON"
      ? PRICING.BADMINTON_PER_HOUR
      : PRICING.GROUND_PER_HOUR;

  const startHour = startTime.getHours();
  const isPeakHour =
    startHour >= PRICING.PEAK_HOURS.start && startHour < PRICING.PEAK_HOURS.end;

  const rate = isPeakHour ? baseRate * PRICING.PEAK_HOUR_MULTIPLIER : baseRate;
  const totalAmount = Math.round(rate * durationHours);
  const reservationFee = PRICING.RESERVATION_FEE;
  const remainingAmount = totalAmount - reservationFee;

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
): Promise<{ success: boolean; bookingId?: string; error?: string }> {
  try {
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

      const pricing = calculateBookingPrice(sport, startTime, endTime);

      const bookingRef = doc(collection(db, "bookings"));
      const bookingData: Omit<Booking, "id"> = {
        userId,
        userName,
        userPhone,
        courtId,
        sport,
        startTime: Timestamp.fromDate(startTime),
        endTime: Timestamp.fromDate(endTime),
        date: startTime.toISOString().split("T")[0],
        status: "HOLDING",
        totalAmount: pricing.totalAmount,
        reservationFee: pricing.reservationFee,
        remainingAmount: pricing.remainingAmount,
        isRemainingPaid: false,
        holdExpiresAt: Timestamp.fromDate(
          new Date(Date.now() + HOLD_DURATION_MS),
        ),
        createdAt: serverTimestamp() as Timestamp,
        updatedAt: serverTimestamp() as Timestamp,
      };

      transaction.set(bookingRef, bookingData);

      // Add history
      const historyRef = doc(collection(db, "booking_history"));
      transaction.set(historyRef, {
        bookingId: bookingRef.id,
        action: "CREATED",
        newStatus: "HOLDING",
        changedBy: "USER",
        changedByUserId: userId,
        timestamp: serverTimestamp(),
      });

      return { success: true, bookingId: bookingRef.id };
    });

    return result;
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
