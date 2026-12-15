import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import {
  assertValidRouteId,
  getBookingStatsContribution,
  hasValidTurfAccess,
  isBookingBlockingSlot,
  parseJsonBody,
  parseWithSchema,
} from "@/app/api/_lib/helpers";
import { requireAdminDb } from "@/lib/firebase-admin";
import { calculateBookingPrice } from "@/lib/pricing";
import { requireAuth } from "@/lib/server/auth";
import { applyDailyStatsDelta } from "@/lib/server/daily-stats";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  toErrorResponse,
} from "@/lib/server/errors";
import {
  requireTurfPermission,
  stripBookingPaymentFields,
} from "@/lib/server/rbac";
import {
  DEFAULT_TIMEZONE,
  isPastSlot,
  resolveSlotWindowUtc,
} from "@/lib/server/time";
import {
  clampPageSize,
  DEFAULT_ADMIN_PAGE_SIZE,
  serializeBooking,
  timestampToMillis,
} from "@/lib/server/turf-queries";
import {
  createBookingSchema,
  DATE_YYYYMMDD_REGEX,
} from "@/lib/server/validation";
import type {
  Booking,
  BookingHistory,
  BookingStatus,
  Court,
  TurfDocument,
  User,
} from "@/types/firebase";

const VALID_STATUS_SET = new Set<BookingStatus>([
  "HOLDING",
  "PAYMENT_SUBMITTED",
  "CONFIRMED",
  "IN_PROGRESS",
  "NO_SHOW",
  "CANCELLED",
  "COMPLETED",
]);

/**
 * GET /api/turfs/[turfId]/bookings
 *
 * RBAC-enforced booking list for turf admins/sub-admins with `canViewBookings`.
 * Strips sensitive payment proof/review fields when `!member.permissions.canViewPayments`.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ turfId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");
    const member = await requireTurfPermission(
      user.uid,
      turfId,
      "canViewBookings",
    );

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date")?.trim() || null;
    const statusParam = searchParams.get("status")?.trim() || null;
    const cursor = searchParams.get("cursor")?.trim() || null;
    const pageSize = clampPageSize(
      searchParams.get("limit"),
      DEFAULT_ADMIN_PAGE_SIZE,
    );

    if (dateParam && !DATE_YYYYMMDD_REGEX.test(dateParam)) {
      throw new BadRequestError("Date must be in YYYY-MM-DD format");
    }

    if (statusParam && !VALID_STATUS_SET.has(statusParam as BookingStatus)) {
      throw new BadRequestError("Invalid booking status filter");
    }

    const db = requireAdminDb();
    const bookingsRef = db
      .collection("turfs")
      .doc(turfId)
      .collection("bookings");

    let pageBookings: Booking[] = [];
    let nextCursor: string | null = null;

    if (dateParam) {
      // Single turf-local day query (bounded <= 100 docs, zero composite index needed).
      const snap = await bookingsRef
        .where("date", "==", dateParam)
        .limit(100)
        .get();

      let items = snap.docs
        .map((doc) => ({ ...(doc.data() as Booking), id: doc.id }))
        .sort(
          (a, b) =>
            timestampToMillis(a.startTime) - timestampToMillis(b.startTime) ||
            a.id.localeCompare(b.id),
        );

      if (statusParam) {
        items = items.filter((item) => item.status === statusParam);
      }

      if (cursor) {
        const cursorIndex = items.findIndex((item) => item.id === cursor);
        if (cursorIndex >= 0) {
          items = items.slice(cursorIndex + 1);
        }
      }

      const hasMore = items.length > pageSize;
      pageBookings = hasMore ? items.slice(0, pageSize) : items;
      nextCursor = hasMore ? pageBookings[pageBookings.length - 1].id : null;
    } else {
      let query = statusParam
        ? bookingsRef.where("status", "==", statusParam).limit(pageSize + 1)
        : bookingsRef.orderBy("startTime", "desc").limit(pageSize + 1);

      if (cursor) {
        const cursorSnap = await bookingsRef.doc(cursor).get();
        if (cursorSnap.exists) {
          query = query.startAfter(cursorSnap);
        }
      }

      const snap = await query.get();
      const hasMore = snap.docs.length > pageSize;
      const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
      pageBookings = docs.map((doc) => ({
        ...(doc.data() as Booking),
        id: doc.id,
      }));
      nextCursor = hasMore ? docs[docs.length - 1].id : null;
    }

    // Enrich any bookings missing userPhotoUrl from users/{uid}
    const missingPhotoUids = Array.from(
      new Set(
        pageBookings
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

    const canViewPayments = member.permissions.canViewPayments;
    const bookings = pageBookings.map((booking) => {
      const enriched =
        !booking.userPhotoUrl && booking.userId && userPhotoMap.has(booking.userId)
          ? { ...booking, userPhotoUrl: userPhotoMap.get(booking.userId) }
          : booking;
      return stripBookingPaymentFields(
        serializeBooking(enriched),
        canViewPayments,
      );
    });

    return NextResponse.json({
      bookings,
      nextCursor,
      canViewPayments,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

/**
 * POST /api/turfs/[turfId]/bookings
 *
 * Atomically creates a slot booking inside `adminDb.runTransaction`:
 * - Requires published turf with active subscription (403 TURF_UNPUBLISHED otherwise).
 * - Requires `canManageBookings` when `isAdminBooking === true`.
 * - Enforces turf operating hours, rejects past slots, checks overlaps across
 *   `courtId` + `court.conflictingCourtIds` (409 on conflict), computes canonical
 *   server pricing, writes booking + bookingHistory + dailyStats delta.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ turfId: string }> },
) {
  try {
    const user = await requireAuth(request);
    const { turfId: rawTurfId } = await context.params;
    const turfId = assertValidRouteId(rawTurfId, "turfId");

    const body = await parseJsonBody(request);
    const parsed = parseWithSchema(createBookingSchema, body);

    const isAdminBooking = Boolean(parsed.isAdminBooking);
    if (isAdminBooking) {
      await requireTurfPermission(user.uid, turfId, "canManageBookings");
    }

    const db = requireAdminDb();
    const turfRef = db.collection("turfs").doc(turfId);
    const courtRef = turfRef.collection("courts").doc(parsed.courtId);
    const userRef = db.collection("users").doc(user.uid);
    const dayBookingsQuery = turfRef
      .collection("bookings")
      .where("date", "==", parsed.date)
      .limit(100);

    const createdBooking = await db.runTransaction(async (tx) => {
      // Execute all reads before any writes inside the Firestore transaction.
      const [turfSnap, courtSnap, dayBookingsSnap, userSnap] =
        await Promise.all([
          tx.get(turfRef),
          tx.get(courtRef),
          tx.get(dayBookingsQuery),
          !parsed.userName || !parsed.userPhone
            ? tx.get(userRef)
            : Promise.resolve(null),
        ]);

      if (!turfSnap.exists) {
        throw new NotFoundError("Turf not found");
      }

      const turf = { ...(turfSnap.data() as TurfDocument), id: turfSnap.id };
      if (!hasValidTurfAccess(turf)) {
        throw new ForbiddenError(
          "This turf is not published yet or its 30-day free trial has ended. Active subscription required.",
          "TURF_UNPUBLISHED",
        );
      }

      if (!courtSnap.exists) {
        throw new NotFoundError("Selected court not found");
      }

      const court = { ...(courtSnap.data() as Court), id: courtSnap.id };
      if (!court.isActive) {
        throw new BadRequestError(
          "Selected court is currently inactive",
          "COURT_INACTIVE",
        );
      }

      if (!court.allowedSports?.includes(parsed.sport)) {
        throw new BadRequestError(
          `Selected court does not support ${parsed.sport}`,
          "SPORT_NOT_ALLOWED",
        );
      }

      const timezone = turf.timezone || DEFAULT_TIMEZONE;
      const slotWindow = resolveSlotWindowUtc({
        dateStr: parsed.date,
        startTimeStr: parsed.startTime,
        endTimeStr: parsed.endTime,
        openHour: turf.operatingHours.openHour,
        closeHour: turf.operatingHours.closeHour,
        timezone,
      });

      if (isPastSlot(slotWindow.startTime)) {
        throw new BadRequestError(
          "Cannot book a time slot in the past",
          "PAST_SLOT",
        );
      }

      const courtIdsToCheck = new Set<string>([
        court.id,
        ...(court.conflictingCourtIds ?? []),
      ]);
      const requestedStartMs = slotWindow.startTime.getTime();
      const requestedEndMs = slotWindow.endTime.getTime();
      const nowMs = Date.now();

      for (const existingDoc of dayBookingsSnap.docs) {
        const existing = {
          ...(existingDoc.data() as Booking),
          id: existingDoc.id,
        };
        if (!courtIdsToCheck.has(existing.courtId)) {
          continue;
        }
        if (!isBookingBlockingSlot(existing, nowMs)) {
          continue;
        }

        const existingStartMs = timestampToMillis(existing.startTime);
        const existingEndMs = timestampToMillis(existing.endTime);

        if (
          requestedStartMs < existingEndMs &&
          requestedEndMs > existingStartMs
        ) {
          throw new ConflictError(
            "Selected time slot conflicts with an existing booking",
            "SLOT_CONFLICT",
          );
        }
      }

      const userProfile = userSnap?.exists
        ? (userSnap.data() as Partial<User>)
        : undefined;

      const resolvedName =
        parsed.userName?.trim() ||
        userProfile?.name?.trim() ||
        user.name?.trim() ||
        (isAdminBooking ? "Walk-in Customer" : "");
      const resolvedPhone =
        parsed.userPhone?.trim() || userProfile?.phone?.trim() || "";

      if (!isAdminBooking && (!resolvedName || !resolvedPhone)) {
        throw new BadRequestError(
          "Customer name and 10-digit phone number are required",
          "PHONE_REQUIRED",
        );
      }

      const pricing = calculateBookingPrice({
        sport: parsed.sport,
        startTime: slotWindow.startTime,
        endTime: slotWindow.endTime,
        turf,
        court,
      });

      const now = Timestamp.now();
      const bookingRef = turfRef.collection("bookings").doc();
      const historyRef = turfRef.collection("bookingHistory").doc();

      const status: Booking["status"] = isAdminBooking
        ? "CONFIRMED"
        : parsed.paymentScreenshotUrl || pricing.reservationFee <= 0
          ? "PAYMENT_SUBMITTED"
          : "HOLDING";

      const paymentStatus: Booking["paymentStatus"] = isAdminBooking
        ? "APPROVED"
        : parsed.paymentScreenshotUrl || pricing.reservationFee <= 0
          ? "SUBMITTED"
          : "PENDING";

      const bookingDoc: Booking = {
        id: bookingRef.id,
        turfId,
        userId: user.uid,
        userName: resolvedName || "Walk-in Customer",
        userPhone: resolvedPhone,
        ...(userProfile?.photoURL ? { userPhotoUrl: userProfile.photoURL } : {}),
        courtId: court.id,
        sport: parsed.sport,
        date: parsed.date,
        startTime: Timestamp.fromDate(
          slotWindow.startTime,
        ) as unknown as Booking["startTime"],
        endTime: Timestamp.fromDate(
          slotWindow.endTime,
        ) as unknown as Booking["endTime"],
        status,
        totalAmount: pricing.totalAmount,
        reservationFee: pricing.reservationFee,
        remainingAmount: pricing.remainingAmount,
        isRemainingPaid: isAdminBooking,
        ...(parsed.paymentScreenshotUrl
          ? { paymentScreenshotUrl: parsed.paymentScreenshotUrl }
          : {}),
        paymentStatus,
        ...(isAdminBooking
          ? {
              reviewedBy: user.uid,
              reviewedAt: now as unknown as Booking["reviewedAt"],
              confirmedAt: now as unknown as Booking["confirmedAt"],
              remainingPaidAt: now as unknown as Booking["remainingPaidAt"],
              isAdminBooking: true,
            }
          : {}),
        createdAt: now as unknown as Booking["createdAt"],
        updatedAt: now as unknown as Booking["updatedAt"],
      };

      const contrib = getBookingStatsContribution(bookingDoc);
      if (contrib.bookingCount > 0) {
        // Run dailyStats read+write before booking/history writes so all tx.get precede writes.
        await applyDailyStatsDelta(tx, turfId, parsed.date, parsed.sport, {
          totalRevenueDelta: contrib.totalRevenue,
          collectedPaidDelta: contrib.collectedPaid,
          remainingDueDelta: contrib.remainingDue,
          pendingReviewDelta: contrib.pendingReview,
          bookingCountDelta: contrib.bookingCount,
          sportRevenueDelta: contrib.sportRevenue,
          sportCountDelta: contrib.sportCount,
        });
      }

      const historyDoc: BookingHistory = {
        id: historyRef.id,
        bookingId: bookingRef.id,
        turfId,
        action: isAdminBooking ? "ADMIN_CONFIRMED" : "CREATED",
        newStatus: status,
        changedBy: isAdminBooking ? "ADMIN" : "USER",
        changedByUserId: user.uid,
        metadata: {
          courtId: court.id,
          sport: parsed.sport,
          totalAmount: pricing.totalAmount,
        },
        timestamp: now as unknown as BookingHistory["timestamp"],
      };

      tx.set(bookingRef, bookingDoc);
      tx.set(historyRef, historyDoc);

      return bookingDoc;
    });

    return NextResponse.json(
      { booking: serializeBooking(createdBooking) },
      { status: 201 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
