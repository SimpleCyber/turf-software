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

function toEpochMs(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (
    value &&
    typeof value === "object" &&
    "toMillis" in value &&
    typeof (value as { toMillis?: unknown }).toMillis === "function"
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

/**
 * Detects Firestore FAILED_PRECONDITION / missing composite index errors so we
 * can gracefully fall back to an in-memory sorted per-turf query instead of 500.
 */
function isMissingIndexError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: unknown; message?: unknown };
  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";
  return (
    err.code === 9 ||
    err.code === "failed-precondition" ||
    msg.includes("requires an index") ||
    msg.includes("failed_precondition")
  );
}

/**
 * GET /api/users/me/bookings?limit=25&cursor=...
 *
 * Returns bounded, cursor-paginated booking history across all turfs for the
 * authenticated player (`collectionGroup("bookings")` filtered by `userId`,
 * with a per-turf fallback when the collection-group index is not deployed).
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
    let pageDocs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
    let hasMore = false;

    try {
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
      hasMore = snap.docs.length > pageSize;
      pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    } catch (queryError) {
      if (!isMissingIndexError(queryError)) {
        throw queryError;
      }

      // Fallback when the collectionGroup index is not deployed or still building:
      // scan each turf's bookings subcollection for this user and sort in memory.
      const turfsSnap = await db.collection("turfs").limit(100).get();
      const perTurfSnaps = await Promise.all(
        turfsSnap.docs.map((turfDoc) =>
          turfDoc.ref
            .collection("bookings")
            .where("userId", "==", user.uid)
            .get(),
        ),
      );

      const allDocs = perTurfSnaps
        .flatMap((s) => s.docs)
        .sort((a, b) => {
          const aStart = toEpochMs((a.data() as Booking).startTime);
          const bStart = toEpochMs((b.data() as Booking).startTime);
          return bStart - aStart;
        });

      let startIndex = 0;
      if (cursor && cursor.includes(":")) {
        const [, cursorBookingId] = cursor.split(":", 2);
        const idx = allDocs.findIndex((d) => d.id === cursorBookingId);
        if (idx >= 0) startIndex = idx + 1;
      }

      const sliced = allDocs.slice(startIndex, startIndex + pageSize + 1);
      hasMore = sliced.length > pageSize;
      pageDocs = hasMore ? sliced.slice(0, pageSize) : sliced;
    }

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

    const courtNameMap = new Map<string, string>();
    const uniqueCourtPairs = Array.from(
      new Set(
        rawBookings
          .filter((b) => b.turfId && b.courtId)
          .map((b) => `${b.turfId}::${b.courtId}`),
      ),
    );
    if (uniqueCourtPairs.length > 0) {
      const courtRefs = uniqueCourtPairs.map((pair) => {
        const [tId, cId] = pair.split("::");
        return db.collection("turfs").doc(tId).collection("courts").doc(cId);
      });
      const courtSnaps = await db.getAll(...courtRefs);
      for (const cSnap of courtSnaps) {
        if (!cSnap.exists) continue;
        const tId = cSnap.ref.parent.parent?.id || "";
        const cName = (cSnap.data() as { name?: string }).name;
        if (tId && cName) {
          courtNameMap.set(`${tId}::${cSnap.id}`, cName);
        }
      }
    }

    const bookings = rawBookings.map((booking) => {
      const meta = turfMetaMap.get(booking.turfId);
      const courtName = courtNameMap.get(
        `${booking.turfId}::${booking.courtId}`,
      );
      return serializeBooking(booking, {
        turfName: meta?.name,
        turfSlug: meta?.slug,
        courtName,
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
