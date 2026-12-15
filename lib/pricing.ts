import type {
  Court,
  PublicCourtProjection,
  PublishedTurfProjection,
  SportType,
  TurfDocument,
  TurfPricingDefaults,
} from "@/types/firebase";

/**
 * Maps an uppercase SportType enum to the corresponding lowercase key
 * in `turf.pricingDefaults`.
 */
export function sportToPricingKey(
  sport: SportType,
): keyof TurfPricingDefaults {
  switch (sport) {
    case "CRICKET":
      return "cricket";
    case "FOOTBALL":
      return "football";
    case "BADMINTON":
      return "badminton";
    default:
      return "football";
  }
}

export interface CalculateBookingPriceInput {
  sport: SportType;
  startTime: Date | number;
  endTime: Date | number;
  turf: Pick<TurfDocument | PublishedTurfProjection, "pricingDefaults" | "paymentConfig">;
  court?: Pick<Court | PublicCourtProjection, "pricePerHour" | "sportPrices"> | null;
}

export interface CalculatedBookingPrice {
  hourlyRate: number;
  durationHours: number;
  totalAmount: number;
  reservationFee: number;
  remainingAmount: number;
}

/**
 * Canonical booking price calculation shared identically between client
 * booking previews (`BookingModal`) and server booking creation (`POST /api/turfs/[turfId]/bookings`).
 *
 * Formula (SPEC.md §3.4):
 * - hourlyRate = court.sportPrices[sport] ?? court.pricePerHour ?? turf.pricingDefaults[sportKey]
 * - durationHours = (endTime - startTime) / 3_600_000 (validated in positive 15-min increments)
 * - totalAmount = Math.round(hourlyRate * durationHours)
 * - reservationFee = Math.min(totalAmount, Math.max(0, turf.paymentConfig.advancePaymentAmount))
 * - remainingAmount = Math.max(0, totalAmount - reservationFee)
 */
export function calculateBookingPrice({
  sport,
  startTime,
  endTime,
  turf,
  court,
}: CalculateBookingPriceInput): CalculatedBookingPrice {
  const startMs = typeof startTime === "number" ? startTime : startTime.getTime();
  const endMs = typeof endTime === "number" ? endTime : endTime.getTime();

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    throw new Error("End time must be after start time");
  }

  const durationMinutes = Math.round((endMs - startMs) / (1000 * 60));
  if (durationMinutes <= 0 || durationMinutes % 15 !== 0) {
    throw new Error("Booking duration must be in positive 15-minute increments");
  }

  const sportKey = sportToPricingKey(sport);
  const rawHourlyRate =
    court?.sportPrices?.[sport] ??
    court?.pricePerHour ??
    turf.pricingDefaults[sportKey];

  const hourlyRate = Math.max(0, Number(rawHourlyRate) || 0);
  const durationHours = (endMs - startMs) / (1000 * 60 * 60);
  const totalAmount = Math.round(hourlyRate * durationHours);
  const advanceAmount = Math.max(
    0,
    Number(turf.paymentConfig.advancePaymentAmount) || 0,
  );
  const reservationFee = Math.min(totalAmount, advanceAmount);
  const remainingAmount = Math.max(0, totalAmount - reservationFee);

  return {
    hourlyRate,
    durationHours,
    totalAmount,
    reservationFee,
    remainingAmount,
  };
}
