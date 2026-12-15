import { NextResponse } from "next/server";
import { assertValidRouteId } from "@/app/api/_lib/helpers";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import { NotFoundError, toErrorResponse } from "@/lib/server/errors";
import { requireTurfPermission } from "@/lib/server/rbac";
import { timestampToMillis } from "@/lib/server/turf-queries";
import type { Booking } from "@/types/firebase";

/**
 * GET /api/turfs/[turfId]/bookings/[bookingId]/payment
 *
 * Returns payment screenshot & verification details for a booking inside `turfId`.
 * Explicitly enforces `canViewPayments` (returns 403 Forbidden if missing).
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ turfId: string; bookingId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId, bookingId: rawBookingId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");
    const bookingId = assertValidRouteId(rawBookingId, "bookingId");

    await requireTurfPermission(user.uid, turfId, "canViewPayments");

    const db = requireAdminDb();
    const bookingSnap = await db
      .collection("turfs")
      .doc(turfId)
      .collection("bookings")
      .doc(bookingId)
      .get();

    if (!bookingSnap.exists) {
      throw new NotFoundError("Booking not found");
    }

    const booking = { ...(bookingSnap.data() as Booking), id: bookingSnap.id };

    return NextResponse.json({
      payment: {
        bookingId: booking.id,
        turfId,
        totalAmount: booking.totalAmount,
        reservationFee: booking.reservationFee,
        remainingAmount: booking.remainingAmount,
        isRemainingPaid: booking.isRemainingPaid,
        paymentStatus: booking.paymentStatus,
        paymentScreenshotUrl: booking.paymentScreenshotUrl ?? null,
        reviewedBy: booking.reviewedBy ?? null,
        reviewedAt: booking.reviewedAt
          ? timestampToMillis(booking.reviewedAt)
          : null,
        rejectionReason: booking.rejectionReason ?? null,
        remainingPaidAt: booking.remainingPaidAt
          ? timestampToMillis(booking.remainingPaidAt)
          : null,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
