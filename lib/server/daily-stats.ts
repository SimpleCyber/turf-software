import { Timestamp, type Transaction } from "firebase-admin/firestore";
import { requireAdminDb } from "@/lib/firebase-admin";
import type { DailyStats, SportType } from "@/types/firebase";

export interface DailyStatsDelta {
  totalRevenueDelta?: number;
  collectedPaidDelta?: number;
  remainingDueDelta?: number;
  pendingReviewDelta?: number;
  bookingCountDelta?: number;
  sportRevenueDelta?: number;
  sportCountDelta?: number;
}

/**
 * Applies an atomic delta to `turfs/{turfId}/dailyStats/{date}` inside an
 * existing Firestore transaction so monthly/yearly analytics stay bounded.
 */
export async function applyDailyStatsDelta(
  tx: Transaction,
  turfId: string,
  date: string,
  sport: SportType,
  delta: DailyStatsDelta,
): Promise<void> {
  const db = requireAdminDb();
  const statsRef = db
    .collection("turfs")
    .doc(turfId)
    .collection("dailyStats")
    .doc(date);

  const snap = await tx.get(statsRef);
  const existing = snap.exists ? (snap.data() as DailyStats) : null;
  const existingBySport = existing?.bySport ?? {};
  const currentSport = existingBySport[sport] ?? { revenue: 0, count: 0 };

  const nextStats: Omit<DailyStats, "updatedAt"> & { updatedAt: Timestamp } = {
    date,
    turfId,
    totalRevenue: Math.max(
      0,
      (existing?.totalRevenue ?? 0) + (delta.totalRevenueDelta ?? 0),
    ),
    collectedPaid: Math.max(
      0,
      (existing?.collectedPaid ?? 0) + (delta.collectedPaidDelta ?? 0),
    ),
    remainingDue: Math.max(
      0,
      (existing?.remainingDue ?? 0) + (delta.remainingDueDelta ?? 0),
    ),
    pendingReview: Math.max(
      0,
      (existing?.pendingReview ?? 0) + (delta.pendingReviewDelta ?? 0),
    ),
    bookingCount: Math.max(
      0,
      (existing?.bookingCount ?? 0) + (delta.bookingCountDelta ?? 0),
    ),
    bySport: {
      ...existingBySport,
      [sport]: {
        revenue: Math.max(
          0,
          currentSport.revenue + (delta.sportRevenueDelta ?? 0),
        ),
        count: Math.max(0, currentSport.count + (delta.sportCountDelta ?? 0)),
      },
    },
    updatedAt: Timestamp.now(),
  };

  tx.set(statsRef, nextStats, { merge: true });
}

/**
 * Reads bounded pre-aggregated `dailyStats` documents for a date range
 * (at most 366 documents for a full year, avoiding raw booking scans).
 */
export async function getDailyStatsRange(
  turfId: string,
  startDate: string,
  endDate: string,
): Promise<DailyStats[]> {
  const db = requireAdminDb();
  const snap = await db
    .collection("turfs")
    .doc(turfId)
    .collection("dailyStats")
    .where("date", ">=", startDate)
    .where("date", "<=", endDate)
    .orderBy("date", "asc")
    .limit(366)
    .get();

  return snap.docs.map((doc) => doc.data() as DailyStats);
}
