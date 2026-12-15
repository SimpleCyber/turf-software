import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  Timestamp,
  writeBatch,
} from "firebase/firestore";
import type { TurfSummaryCard } from "@/app/types";
import { db } from "@/lib/firebase";
import { isE2ETestModeEnabled } from "@/services/apiClient";
import { getTurfsByIds } from "@/services/turfService";
import type {
  PublicTurfProjection,
  RecentTurfEntry,
  SportType,
} from "@/types/firebase";

export const RECENT_TURFS_STORAGE_KEY = "turf_recent_visits_v1";
export const MAX_RECENT_TURFS = 8;

function sanitizeRecentCard(input: TurfSummaryCard): TurfSummaryCard {
  const now = Date.now();
  return {
    turfId: String(input.turfId).trim(),
    slug: String(input.slug).trim().slice(0, 40),
    name: String(input.name).trim().slice(0, 100),
    city: String(input.city || "").trim().slice(0, 80),
    sports: Array.isArray(input.sports)
      ? (input.sports.slice(0, 10) as SportType[])
      : [],
    coverImage: String(input.coverImage || "").trim(),
    minPrice: Number.isFinite(input.minPrice) ? Math.max(0, input.minPrice) : 0,
    ...(input.status ? { status: input.status } : {}),
    visitedAt:
      typeof input.visitedAt === "number" && Number.isFinite(input.visitedAt)
        ? input.visitedAt
        : now,
  };
}

/**
 * Reads guest recently visited turfs from `localStorage` (`turf_recent_visits_v1`),
 * bounded to at most 8 entries sorted newest first.
 */
export function readGuestRecentTurfs(): TurfSummaryCard[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(RECENT_TURFS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const deduped = new Map<string, TurfSummaryCard>();
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const candidate = item as Partial<TurfSummaryCard>;
      if (!candidate.turfId || !candidate.slug || !candidate.name) continue;
      const sanitized = sanitizeRecentCard(candidate as TurfSummaryCard);
      const existing = deduped.get(sanitized.turfId);
      if (!existing || (sanitized.visitedAt ?? 0) > (existing.visitedAt ?? 0)) {
        deduped.set(sanitized.turfId, sanitized);
      }
    }

    return Array.from(deduped.values())
      .sort((a, b) => (b.visitedAt ?? 0) - (a.visitedAt ?? 0))
      .slice(0, MAX_RECENT_TURFS);
  } catch {
    return [];
  }
}

/**
 * Persists a bounded list (<= 8) of recently visited turfs to `localStorage`.
 */
export function writeGuestRecentTurfs(entries: TurfSummaryCard[]): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const bounded = entries
      .map(sanitizeRecentCard)
      .sort((a, b) => (b.visitedAt ?? 0) - (a.visitedAt ?? 0))
      .slice(0, MAX_RECENT_TURFS);
    window.localStorage.setItem(
      RECENT_TURFS_STORAGE_KEY,
      JSON.stringify(bounded),
    );
  } catch {
    // Ignore storage quota or private-browsing errors cleanly
  }
}

/**
 * Clears guest recent visits from `localStorage` after merging into Firestore.
 */
export function clearGuestRecentTurfs(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(RECENT_TURFS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Upserts a single turf visit into guest `localStorage` (max 8 entries).
 */
export function upsertGuestRecentTurf(
  entry: TurfSummaryCard,
): TurfSummaryCard[] {
  const existing = readGuestRecentTurfs().filter(
    (item) => item.turfId !== entry.turfId,
  );
  const next = [
    sanitizeRecentCard({ ...entry, visitedAt: entry.visitedAt ?? Date.now() }),
    ...existing,
  ].slice(0, MAX_RECENT_TURFS);
  writeGuestRecentTurfs(next);
  return next;
}

/**
 * Fetches at most 8 recent turfs from `users/{uid}/recentTurfs` ordered by `visitedAt desc`.
 */
export async function fetchUserRecentTurfs(
  uid: string,
): Promise<TurfSummaryCard[]> {
  if (!uid) return [];

  const q = query(
    collection(db, "users", uid, "recentTurfs"),
    orderBy("visitedAt", "desc"),
    limit(MAX_RECENT_TURFS),
  );
  const snap = await getDocs(q);

  return snap.docs.map((docSnap) => {
    const data = docSnap.data() as RecentTurfEntry;
    const visitedAt =
      typeof data.visitedAt?.toMillis === "function"
        ? data.visitedAt.toMillis()
        : Date.now();
    return sanitizeRecentCard({
      turfId: data.turfId || docSnap.id,
      slug: data.slug,
      name: data.name,
      city: data.city,
      sports: data.sports ?? [],
      coverImage: data.coverImage ?? "",
      minPrice: data.minPrice ?? 0,
      visitedAt,
    });
  });
}

function toFirestoreRecentPayload(entry: TurfSummaryCard): RecentTurfEntry {
  const sanitized = sanitizeRecentCard(entry);
  return {
    turfId: sanitized.turfId,
    slug: sanitized.slug,
    name: sanitized.name,
    city: sanitized.city,
    sports: sanitized.sports,
    coverImage: sanitized.coverImage,
    minPrice: sanitized.minPrice,
    visitedAt: Timestamp.fromMillis(sanitized.visitedAt ?? Date.now()),
  };
}

/**
 * Records a visit to a published turf.
 * - Authenticated users write directly to `users/{uid}/recentTurfs/{turfId}` (bounded by firestore.rules).
 * - Guest users write to `localStorage` (`turf_recent_visits_v1`, max 8).
 */
export async function recordRecentTurfVisit(
  turf: TurfSummaryCard,
  uid?: string | null,
): Promise<void> {
  if (turf.status && turf.status !== "published") {
    return;
  }

  const sanitized = sanitizeRecentCard({
    ...turf,
    visitedAt: turf.visitedAt ?? Date.now(),
  });

  if (!uid || isE2ETestModeEnabled()) {
    upsertGuestRecentTurf(sanitized);
    return;
  }

  try {
    const batch = writeBatch(db);
    const ref = doc(db, "users", uid, "recentTurfs", sanitized.turfId);
    batch.set(ref, toFirestoreRecentPayload(sanitized), { merge: true });
    await batch.commit();
  } catch {
    // Graceful fallback if offline or running under E2E mock auth without Firestore
    upsertGuestRecentTurf(sanitized);
  }
}

/**
 * Merges up to 8 guest `localStorage` recent turf visits into `users/{uid}/recentTurfs`
 * upon sign-in, without scanning `turfs` (SPEC.md §6.1).
 */
export async function mergeGuestRecentTurfsToFirestore(
  uid: string,
): Promise<void> {
  if (!uid || isE2ETestModeEnabled()) return;
  const guestEntries = readGuestRecentTurfs().slice(0, MAX_RECENT_TURFS);
  if (guestEntries.length === 0) {
    return;
  }

  try {
    const batch = writeBatch(db);
    for (const entry of guestEntries) {
      const ref = doc(db, "users", uid, "recentTurfs", entry.turfId);
      batch.set(ref, toFirestoreRecentPayload(entry), { merge: true });
    }
    await batch.commit();
    clearGuestRecentTurfs();
  } catch {
    // Keep local entries if offline/E2E so user does not lose history
  }
}

/**
 * Reconciles cached recent turf cards against live published status via
 * `GET /api/turfs?ids=...` (<= 8 IDs), hiding turfs that became unpublished/suspended.
 */
export async function reconcileRecentTurfs(
  entries: TurfSummaryCard[],
): Promise<TurfSummaryCard[]> {
  const bounded = entries.slice(0, MAX_RECENT_TURFS);
  if (bounded.length === 0) {
    return [];
  }

  const ids = bounded.map((item) => item.turfId);
  let liveProjections: PublicTurfProjection[] = [];

  try {
    liveProjections = await getTurfsByIds(ids);
  } catch {
    // If network/API reconciliation fails temporarily, surface cached published cards
    return bounded;
  }

  const byId = new Map<string, PublicTurfProjection>();
  for (const projection of liveProjections) {
    byId.set(projection.id, projection);
  }

  const reconciled: TurfSummaryCard[] = [];
  for (const entry of bounded) {
    const live = byId.get(entry.turfId);
    if (!live || live.status !== "published") {
      // Automatically hide unpublished or suspended turfs from Recently Visited
      continue;
    }

    reconciled.push({
      turfId: live.id,
      slug: live.slug,
      name: live.name,
      city: live.location.city,
      sports: live.availableSports,
      coverImage: live.images[0] ?? entry.coverImage,
      minPrice: live.minPrice,
      status: live.status,
      visitedAt: entry.visitedAt,
    });
  }

  return reconciled;
}
