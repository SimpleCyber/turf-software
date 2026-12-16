import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/server/errors";
import {
  clampPageSize,
  DEFAULT_PUBLIC_PAGE_SIZE,
  getPublishedTurfsPage,
  getTurfsByIds,
  MAX_RECENT_TURF_IDS,
} from "@/lib/server/turf-queries";

/**
 * GET /api/turfs
 *
 * - `?ids=id1,id2,...`: returns sanitized public projections for up to 8 turf IDs
 *   (used by Recently Visited reconciliation so unpublished/suspended turfs are hidden).
 * - Otherwise: returns a cursor-paginated page of published turfs (`limit <= 50`).
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawIds = searchParams.get("ids");

    if (rawIds !== null) {
      const ids = rawIds
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
        .slice(0, MAX_RECENT_TURF_IDS);

      const turfs = await getTurfsByIds(ids);
      return NextResponse.json({ turfs });
    }

    const limit = clampPageSize(
      searchParams.get("limit"),
      DEFAULT_PUBLIC_PAGE_SIZE,
    );
    const cursor = searchParams.get("cursor")?.trim() || null;
    const q = searchParams.get("q")?.trim() || null;

    const result = await getPublishedTurfsPage({ limit, cursor, q });
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
