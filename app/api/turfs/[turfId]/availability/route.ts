import { NextResponse } from "next/server";
import {
  assertValidRouteId,
  isBookingBlockingSlot,
} from "@/app/api/_lib/helpers";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  toErrorResponse,
} from "@/lib/server/errors";
import {
  DEFAULT_TIMEZONE,
  getTurfLocalDate,
  turfLocalSlotToUtc,
} from "@/lib/server/time";
import {
  timestampToMillis,
  toTurfLocalSlotHours,
} from "@/lib/server/turf-queries";
import { DATE_YYYYMMDD_REGEX } from "@/lib/server/validation";
import type { Booking, TurfDocument } from "@/types/firebase";

/**
 * GET /api/turfs/[turfId]/availability?date=YYYY-MM-DD
 *
 * Returns non-PII occupied slot windows for a published turf on a turf-local date.
 * Rejects unpublished/suspended turfs with 403 TURF_UNPUBLISHED.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ turfId: string }> },
) {
  try {
    const { turfId: rawTurfId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);
    const turfSnap = await turfRef.get();

    if (!turfSnap.exists) {
      throw new NotFoundError("Turf not found");
    }

    const turf = { ...(turfSnap.data() as TurfDocument), id: turfSnap.id };
    if (turf.status !== "published") {
      throw new ForbiddenError(
        "This turf is not published yet. Active subscription required.",
        "TURF_UNPUBLISHED",
      );
    }

    const timezone = turf.timezone || DEFAULT_TIMEZONE;
    const { searchParams } = new URL(request.url);
    const requestedDate = searchParams.get("date")?.trim();

    let resolvedDate: string;
    if (requestedDate) {
      if (!DATE_YYYYMMDD_REGEX.test(requestedDate)) {
        throw new BadRequestError("Date must be in YYYY-MM-DD format");
      }
      // Validate real calendar date (e.g. rejects 2026-02-31)
      turfLocalSlotToUtc(requestedDate, "00:00", timezone);
      resolvedDate = requestedDate;
    } else {
      resolvedDate = getTurfLocalDate(new Date(), timezone);
    }

    const bookingsSnap = await turfRef
      .collection("bookings")
      .where("date", "==", resolvedDate)
      .limit(100)
      .get();

    const nowMs = Date.now();
    let viewerUid: string | null = null;
    try {
      const authUser = await requireAuth(request);
      viewerUid = authUser.uid;
    } catch {
      viewerUid = null;
    }

    const blockingBookings = bookingsSnap.docs
      .map((doc) => ({ ...(doc.data() as Booking), id: doc.id }))
      .filter((booking) => isBookingBlockingSlot(booking, nowMs));

    const missingPhotoUids = Array.from(
      new Set(
        blockingBookings
          .filter((b) => !b.userPhotoUrl && b.userId)
          .map((b) => b.userId),
      ),
    );
    const userPhotoMap = new Map<string, string>();
    if (missingPhotoUids.length > 0) {
      const userRefs = missingPhotoUids.map((uid) =>
        db.collection("users").doc(uid),
      );
      const userSnaps = await db.getAll(...userRefs);
      for (const uSnap of userSnaps) {
        if (!uSnap.exists) continue;
        const photo = (uSnap.data() as { photoURL?: string }).photoURL;
        if (photo) userPhotoMap.set(uSnap.id, photo);
      }
    }

    const slots = blockingBookings.map((booking) => {
      const startMs = timestampToMillis(booking.startTime);
      const endMs = timestampToMillis(booking.endTime);
      const { startHour, endHour } = toTurfLocalSlotHours(
        startMs,
        endMs,
        timezone,
      );
      const userPhotoUrl =
        booking.userPhotoUrl ||
        (booking.userId ? userPhotoMap.get(booking.userId) : undefined);
      return {
        courtId: booking.courtId,
        sport: booking.sport,
        startHour,
        endHour,
        status: booking.status,
        ...(viewerUid && booking.userId === viewerUid ? { userId: viewerUid } : {}),
        ...(userPhotoUrl ? { userPhotoUrl } : {}),
      };
    });

    return NextResponse.json({
      date: resolvedDate,
      slots,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
