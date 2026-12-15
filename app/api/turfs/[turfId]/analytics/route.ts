import { NextResponse } from "next/server";
import { assertValidRouteId } from "@/app/api/_lib/helpers";
import { requireAdminDb } from "@/lib/firebase-admin";
import { requireAuth } from "@/lib/server/auth";
import { getDailyStatsRange } from "@/lib/server/daily-stats";
import {
  BadRequestError,
  NotFoundError,
  toErrorResponse,
} from "@/lib/server/errors";
import { requireTurfPermission } from "@/lib/server/rbac";
import {
  DEFAULT_TIMEZONE,
  getTurfLocalDate,
  turfLocalSlotToUtc,
} from "@/lib/server/time";
import { DATE_YYYYMMDD_REGEX } from "@/lib/server/validation";
import type { TurfDocument } from "@/types/firebase";

type AnalyticsRange = "today" | "month" | "year";

function resolveDateRange(
  range: AnalyticsRange,
  anchorDate: string,
): { startDate: string; endDate: string } {
  const [yearStr, monthStr] = anchorDate.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);

  if (range === "today") {
    return { startDate: anchorDate, endDate: anchorDate };
  }

  if (range === "month") {
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return {
      startDate: `${yearStr}-${monthStr}-01`,
      endDate: `${yearStr}-${monthStr}-${String(lastDay).padStart(2, "0")}`,
    };
  }

  return {
    startDate: `${yearStr}-01-01`,
    endDate: `${yearStr}-12-31`,
  };
}

/**
 * GET /api/turfs/[turfId]/analytics?range=today|month|year&date=YYYY-MM-DD
 *
 * Reads bounded pre-aggregated `dailyStats` (`<= 366` docs).
 * Requires `canViewAnalytics`. Omits all revenue fields whenever `!canViewPayments`.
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
      "canViewAnalytics",
    );

    const db = requireAdminDb();
    const turfSnap = await db.collection("turfs").doc(turfId).get();
    if (!turfSnap.exists) {
      throw new NotFoundError("Turf not found");
    }

    const turf = turfSnap.data() as TurfDocument;
    const timezone = turf.timezone || DEFAULT_TIMEZONE;

    const { searchParams } = new URL(request.url);
    const rawRange = (searchParams.get("range")?.trim() ||
      "today") as AnalyticsRange;

    if (rawRange !== "today" && rawRange !== "month" && rawRange !== "year") {
      throw new BadRequestError(
        "range must be one of: today, month, year",
        "INVALID_RANGE",
      );
    }

    const rawDate = searchParams.get("date")?.trim();
    let anchorDate: string;
    if (rawDate) {
      if (!DATE_YYYYMMDD_REGEX.test(rawDate)) {
        throw new BadRequestError("Date must be in YYYY-MM-DD format");
      }
      turfLocalSlotToUtc(rawDate, "00:00", timezone);
      anchorDate = rawDate;
    } else {
      anchorDate = getTurfLocalDate(new Date(), timezone);
    }

    const { startDate, endDate } = resolveDateRange(rawRange, anchorDate);
    const stats = await getDailyStatsRange(turfId, startDate, endDate);
    const canViewPayments = member.permissions.canViewPayments;

    let bookingCount = 0;
    let totalRevenue = 0;
    let collectedPaid = 0;
    let remainingDue = 0;
    let pendingReview = 0;

    const bySportWithRevenue: Record<
      string,
      { count: number; revenue: number }
    > = {};
    const bySportCountsOnly: Record<string, { count: number }> = {};

    for (const day of stats) {
      bookingCount += day.bookingCount ?? 0;
      totalRevenue += day.totalRevenue ?? 0;
      collectedPaid += day.collectedPaid ?? 0;
      remainingDue += day.remainingDue ?? 0;
      pendingReview += day.pendingReview ?? 0;

      const dayBySport = day.bySport ?? {};
      for (const [sport, entry] of Object.entries(dayBySport)) {
        if (!bySportWithRevenue[sport]) {
          bySportWithRevenue[sport] = { count: 0, revenue: 0 };
          bySportCountsOnly[sport] = { count: 0 };
        }
        bySportWithRevenue[sport].count += entry?.count ?? 0;
        bySportWithRevenue[sport].revenue += entry?.revenue ?? 0;
        bySportCountsOnly[sport].count += entry?.count ?? 0;
      }
    }

    if (!canViewPayments) {
      return NextResponse.json({
        range: rawRange,
        startDate,
        endDate,
        canViewPayments: false,
        bookingCount,
        bySport: bySportCountsOnly,
        dailySeries: stats.map((day) => ({
          date: day.date,
          bookingCount: day.bookingCount ?? 0,
        })),
      });
    }

    return NextResponse.json({
      range: rawRange,
      startDate,
      endDate,
      canViewPayments: true,
      bookingCount,
      totalRevenue,
      collectedPaid,
      remainingDue,
      pendingReview,
      bySport: bySportWithRevenue,
      dailySeries: stats.map((day) => ({
        date: day.date,
        bookingCount: day.bookingCount ?? 0,
        totalRevenue: day.totalRevenue ?? 0,
        collectedPaid: day.collectedPaid ?? 0,
        remainingDue: day.remainingDue ?? 0,
        pendingReview: day.pendingReview ?? 0,
      })),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
