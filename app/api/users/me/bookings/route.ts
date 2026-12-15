import { NextResponse } from "next/server";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import { toErrorResponse } from "@/lib/server/errors";
import {
  clampPageSize,
  DEFAULT_ADMIN_PAGE_SIZE,
  serializeBooking,
} from "@/lib/server/turf-queries";
import type { Booking, TurfDocument } from "@/types/firebase";

/**
 * GET /api/users/me/bookings?limit=25&cursor=...
 *
 * Returns bounded, cursor-paginated booking history across all turfs for the
 * authenticated player (`collectionGroup("bookings")` filtered by `userId`).
 */
export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    const { searchParams } = new URL(request.url);
    const pageSize = clampPageSize(
      searchParams.get("limit"),
      DEFAULT_ADMIN_PAGE_SIZE,
    );
    const cursor = searchParams.get("cursor")?.trim() || null;

    const db = requireAdminDb();
    let query = db
      .collectionGroup("bookings")
      .where("userId", "==", user.uid)
      .orderBy("startTime", "desc")
      .limit(pageSize + 1);

    if (cursor && cursor.includes(":")) {
      const [cursorTurfId, cursorBookingId] = cursor.split(":", 2);
      if (cursorTurfId && cursorBookingId) {
        const cursorSnap = await db
          .collection("turfs")
          .doc(cursorTurfId)
          .collection("bookings")
          .doc(cursorBookingId)
          .get();
        if (cursorSnap.exists) {
          query = query.startAfter(cursorSnap);
        }
      }
    }

    const snap = await query.get();
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;

    const rawBookings = pageDocs.map((doc) => {
      const data = doc.data() as Booking;
      const turfId = data.turfId || doc.ref.parent.parent?.id || "";
      return { ...data, id: doc.id, turfId };
    });

    const uniqueTurfIds = Array.from(
      new Set(rawBookings.map((b) => b.turfId).filter(Boolean)),
    );

    const turfMetaMap = new Map<string, { name: string; slug: string }>();
    if (uniqueTurfIds.length > 0) {
      const turfRefs = uniqueTurfIds.map((id) => db.collection("turfs").doc(id));
      const turfSnaps = await db.getAll(...turfRefs);
      for (const turfSnap of turfSnaps) {
        if (!turfSnap.exists) continue;
        const turf = turfSnap.data() as TurfDocument;
        turfMetaMap.set(turfSnap.id, { name: turf.name, slug: turf.slug });
      }
    }

    const bookings = rawBookings.map((booking) => {
      const meta = turfMetaMap.get(booking.turfId);
      return serializeBooking(booking, {
        turfName: meta?.name,
        turfSlug: meta?.slug,
      });
    });

    const lastBooking = rawBookings[rawBookings.length - 1];
    const nextCursor =
      hasMore && lastBooking
        ? `${lastBooking.turfId}:${lastBooking.id}`
        : null;

    return NextResponse.json({
      bookings,
      nextCursor,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
