import { NextResponse } from "next/server";
import { requireAdminDb } from "@/lib/firebase-admin";
import { toErrorResponse } from "@/lib/server/errors";
import { RESERVED_SLUGS } from "@/lib/server/turf-queries";
import { slugSchema } from "@/lib/server/validation";

/**
 * GET /api/turfs/check-slug?slug=...
 *
 * Validates slug format & reserved platform paths, then checks `turfSlugs/{slug}`
 * availability for live onboarding UX.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawSlug = searchParams.get("slug") ?? "";
    const normalized = rawSlug.trim().toLowerCase();

    const parsed = slugSchema.safeParse(normalized);
    if (!parsed.success) {
      return NextResponse.json({
        available: false,
        slug: normalized,
        reason:
          parsed.error.issues[0]?.message ||
          "Slug must be 3-40 lowercase letters, numbers, or hyphens",
      });
    }

    const slug = parsed.data;
    if (RESERVED_SLUGS.has(slug)) {
      return NextResponse.json({
        available: false,
        slug,
        reason: "This slug is reserved by the platform",
      });
    }

    const db = requireAdminDb();
    const slugSnap = await db.collection("turfSlugs").doc(slug).get();

    if (slugSnap.exists) {
      return NextResponse.json({
        available: false,
        slug,
        reason: "This slug is already taken",
      });
    }

    return NextResponse.json({
      available: true,
      slug,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
