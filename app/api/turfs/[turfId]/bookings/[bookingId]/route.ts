import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import {
  assertValidRouteId,
  getBookingStatsContribution,
  isBookingBlockingSlot,
  parseJsonBody,
  parseWithSchema,
} from "@/app/api/_lib/helpers";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import { applyDailyStatsDelta } from "@/lib/server/daily-stats";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  toErrorResponse,
} from "@/lib/server/errors";
import {
  requireTurfPermission,
  stripBookingPaymentFields,
} from "@/lib/server/rbac";
import { serializeBooking, timestampToMillis } from "@/lib/server/turf-queries";
import { updateBookingActionSchema } from "@/lib/server/validation";
import type {
  Booking,
  BookingHistory,
  BookingHistoryAction,
  Court,
} from "@/types/firebase";

/**
 * GET /api/turfs/[turfId]/bookings/[bookingId]
 *
 * Returns a single tenant-scoped booking, stripping payment fields if the
 * caller lacks `canViewPayments`.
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

    const member = await requireTurfPermission(
      user.uid,
      turfId,
      "canViewBookings",
    );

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
    const canViewPayments = member.permissions.canViewPayments;

    return NextResponse.json({
      booking: stripBookingPaymentFields(
        serializeBooking(booking),
        canViewPayments,
      ),
      canViewPayments,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * PATCH /api/turfs/[turfId]/bookings/[bookingId]
 *
 * Applies transactional admin booking actions (`APPROVE`, `REJECT`,
 * `MARK_REMAINING_PAID`, `CANCEL`, `COMPLETE`, `NO_SHOW`), appends an immutable
 * `bookingHistory` entry, and reconciles `dailyStats` deltas atomically.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ turfId: string; bookingId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId, bookingId: rawBookingId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");
    const bookingId = assertValidRouteId(rawBookingId, "bookingId");

    const member = await requireTurfPermission(
      user.uid,
      turfId,
      "canManageBookings",
    );

    const body = await parseJsonBody(request);
    const parsed = parseWithSchema(updateBookingActionSchema, body);

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);
    const bookingRef = turfRef.collection("bookings").doc(bookingId);
    const historyRef = turfRef.collection("bookingHistory").doc();

    const updatedBooking = await db.runTransaction(async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists) {
        throw new NotFoundError("Booking not found");
      }

      const existing = {
        ...(bookingSnap.data() as Booking),
        id: bookingSnap.id,
      };
      const now = Timestamp.now();
      const next: Booking = {
        ...existing,
        updatedAt: now as unknown as Booking["updatedAt"],
      };

      let historyAction: BookingHistoryAction = "STATUS_CHANGED";
      const metadata: Record<string, unknown> = { action: parsed.action };

      switch (parsed.action) {
        case "APPROVE": {
          if (
            existing.status !== "PAYMENT_SUBMITTED" &&
            existing.status !== "HOLDING"
          ) {
            throw new BadRequestError(
              `Cannot approve booking in status ${existing.status}`,
              "INVALID_STATE_TRANSITION",
            );
          }

          const courtRef = turfRef.collection("courts").doc(existing.courtId);
          const dayBookingsQuery = turfRef
            .collection("bookings")
            .where("date", "==", existing.date)
            .limit(100);

          const [courtSnap, dayBookingsSnap] = await Promise.all([
            tx.get(courtRef),
            tx.get(dayBookingsQuery),
          ]);

          const court = courtSnap.exists ? (courtSnap.data() as Court) : null;
          const courtIdsToCheck = new Set<string>([
            existing.courtId,
            ...(court?.conflictingCourtIds ?? []),
          ]);
          const existingStartMs = timestampToMillis(existing.startTime);
          const existingEndMs = timestampToMillis(existing.endTime);
          const nowMs = Date.now();

          for (const doc of dayBookingsSnap.docs) {
            if (doc.id === existing.id) {
              continue;
            }
            const other = { ...(doc.data() as Booking), id: doc.id };
            if (!courtIdsToCheck.has(other.courtId)) {
              continue;
            }
            if (!isBookingBlockingSlot(other, nowMs)) {
              continue;
            }
            const otherStartMs = timestampToMillis(other.startTime);
            const otherEndMs = timestampToMillis(other.endTime);
            if (existingStartMs < otherEndMs && existingEndMs > otherStartMs) {
              throw new ConflictError(
                "Cannot approve booking because this slot overlaps an existing booking.",
                "SLOT_CONFLICT",
              );
            }
          }

          next.status = "CONFIRMED";
          next.paymentStatus = "APPROVED";
          next.reviewedBy = user.uid;
          next.reviewedAt = now as unknown as Booking["reviewedAt"];
          next.confirmedAt = now as unknown as Booking["confirmedAt"];
          if (next.remainingAmount === 0) {
            next.isRemainingPaid = true;
            next.remainingPaidAt = now as unknown as Booking["remainingPaidAt"];
          }
          historyAction = "ADMIN_CONFIRMED";
          break;
        }
        case "REJECT": {
          if (
            existing.status === "CANCELLED" ||
            existing.status === "COMPLETED"
          ) {
            throw new BadRequestError(
              `Cannot reject booking in status ${existing.status}`,
              "INVALID_STATE_TRANSITION",
            );
          }
          const reason =
            parsed.rejectionReason?.trim() || "Payment rejected by admin";
          next.status = "CANCELLED";
          next.paymentStatus = "REJECTED";
          next.reviewedBy = user.uid;
          next.reviewedAt = now as unknown as Booking["reviewedAt"];
          next.rejectionReason = reason;
          metadata.reason = reason;
          historyAction = "STATUS_CHANGED";
          break;
        }
        case "MARK_REMAINING_PAID": {
          if (
            existing.status !== "CONFIRMED" &&
            existing.status !== "IN_PROGRESS" &&
            existing.status !== "COMPLETED"
          ) {
            throw new BadRequestError(
              `Cannot mark remaining payment collected for status ${existing.status}`,
              "INVALID_STATE_TRANSITION",
            );
          }
          if (existing.isRemainingPaid) {
            throw new BadRequestError(
              "Remaining payment is already marked as collected",
              "ALREADY_PAID",
            );
          }
          next.isRemainingPaid = true;
          next.remainingPaidAt = now as unknown as Booking["remainingPaidAt"];
          historyAction = "REMAINING_PAID";
          break;
        }
        case "CANCEL": {
          if (
            existing.status === "CANCELLED" ||
            existing.status === "COMPLETED"
          ) {
            throw new BadRequestError(
              `Cannot cancel booking in status ${existing.status}`,
              "INVALID_STATE_TRANSITION",
            );
          }
          next.status = "CANCELLED";
          historyAction = "CANCELLED";
          break;
        }
        case "COMPLETE": {
          if (
            existing.status !== "CONFIRMED" &&
            existing.status !== "IN_PROGRESS"
          ) {
            throw new BadRequestError(
              `Cannot complete booking in status ${existing.status}`,
              "INVALID_STATE_TRANSITION",
            );
          }
          next.status = "COMPLETED";
          historyAction = "COMPLETED";
          break;
        }
        case "NO_SHOW": {
          if (
            existing.status !== "CONFIRMED" &&
            existing.status !== "IN_PROGRESS"
          ) {
            throw new BadRequestError(
              `Cannot mark NO_SHOW for booking in status ${existing.status}`,
              "INVALID_STATE_TRANSITION",
            );
          }
          next.status = "NO_SHOW";
          historyAction = "NO_SHOW_MARKED";
          break;
        }
      }

      const beforeContrib = getBookingStatsContribution(existing);
      const afterContrib = getBookingStatsContribution(next);

      const delta = {
        totalRevenueDelta:
          afterContrib.totalRevenue - beforeContrib.totalRevenue,
        collectedPaidDelta:
          afterContrib.collectedPaid - beforeContrib.collectedPaid,
        remainingDueDelta:
          afterContrib.remainingDue - beforeContrib.remainingDue,
        pendingReviewDelta:
          afterContrib.pendingReview - beforeContrib.pendingReview,
        bookingCountDelta:
          afterContrib.bookingCount - beforeContrib.bookingCount,
        sportRevenueDelta:
          afterContrib.sportRevenue - beforeContrib.sportRevenue,
        sportCountDelta: afterContrib.sportCount - beforeContrib.sportCount,
      };

      const hasDelta = Object.values(delta).some((val) => val !== 0);
      if (hasDelta) {
        await applyDailyStatsDelta(
          tx,
          turfId,
          existing.date,
          existing.sport,
          delta,
        );
      }

      const historyDoc: BookingHistory = {
        id: historyRef.id,
        bookingId: existing.id,
        turfId,
        action: historyAction,
        oldStatus: existing.status,
        newStatus: next.status,
        changedBy: "ADMIN",
        changedByUserId: user.uid,
        metadata,
        timestamp: now as unknown as BookingHistory["timestamp"],
      };

      tx.set(bookingRef, next);
      tx.set(historyRef, historyDoc);

      return next;
    });

    return NextResponse.json({
      booking: stripBookingPaymentFields(
        serializeBooking(updatedBooking),
        member.permissions.canViewPayments,
      ),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
