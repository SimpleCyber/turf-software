import { calculateBookingPrice, sportToPricingKey } from "@/lib/pricing";
import { apiGet, apiPost } from "@/services/apiClient";
import type { SerializedBooking, SportType } from "@/types/firebase";

export { calculateBookingPrice, sportToPricingKey };

export interface CreateBookingInput {
  courtId: string;
  sport: SportType;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  userName?: string;
  userPhone?: string;
  paymentScreenshotUrl?: string;
  isAdminBooking?: boolean;
}

export interface CreateBookingResponse {
  booking: SerializedBooking;
}

export interface UserBookingsPageResponse {
  bookings: SerializedBooking[];
  nextCursor: string | null;
}

/**
 * Creates a booking transactionally on the server (`POST /api/turfs/[turfId]/bookings`).
 * Pricing is always verified/recomputed server-side using `calculateBookingPrice`.
 */
export async function createBooking(
  turfId: string,
  input: CreateBookingInput,
): Promise<CreateBookingResponse> {
  return apiPost<CreateBookingResponse>(
    `/api/turfs/${encodeURIComponent(turfId)}/bookings`,
    input,
    { requireAuth: true },
  );
}

/**
 * Fetches the authenticated user's booking history across all visited turfs
 * using bounded cursor pagination (`limit <= 50`).
 */
export async function getUserBookings(options: {
  limit?: number;
  cursor?: string | null;
} = {}): Promise<UserBookingsPageResponse> {
  const params = new URLSearchParams();
  if (options.limit !== undefined) {
    params.set("limit", String(options.limit));
  }
  if (options.cursor) {
    params.set("cursor", options.cursor);
  }
  const query = params.toString();
  return apiGet<UserBookingsPageResponse>(
    `/api/users/me/bookings${query ? `?${query}` : ""}`,
    { requireAuth: true },
  );
}
