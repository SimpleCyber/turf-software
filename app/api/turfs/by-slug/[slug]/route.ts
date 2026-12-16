import { NextResponse } from "next/server";
import { parseWithSchema } from "@/app/api/_lib/helpers";
import { requireAdminDb } from "@/lib/firebase-admin";
import { NotFoundError, toErrorResponse } from "@/lib/server/errors";
import {
  getTurfWithCourts,
  RESERVED_SLUGS,
  toPublicTurfProjection,
} from "@/lib/server/turf-queries";
import { slugSchema } from "@/lib/server/validation";

/**
 * GET /api/turfs/by-slug/[slug]
 *
 * Resolves a turf's public projection from its immutable slug (`turfSlugs/{slug}`).
 * Returns full safe fields when published, or minimal unavailable metadata when unpublished/suspended.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug: rawSlug } = await context.params;
    const slug = parseWithSchema(slugSchema, rawSlug);

    if (RESERVED_SLUGS.has(slug)) {
      throw new NotFoundError("Turf not found");
    }

    const db = requireAdminDb();
    const slugSnap = await db.collection("turfSlugs").doc(slug).get();
    if (!slugSnap.exists) {
      throw new NotFoundError("Turf not found");
    }

    const turfId = slugSnap.data()?.turfId as string | undefined;
    if (!turfId) {
      throw new NotFoundError("Turf not found");
    }

    const { turf, courts } = await getTurfWithCourts(turfId);
    return NextResponse.json(
      { turf: toPublicTurfProjection(turf, courts) },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
