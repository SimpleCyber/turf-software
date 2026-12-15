import { apiGet } from "@/services/apiClient";
import type {
  BookingStatus,
  PublicTurfProjection,
  SportType,
} from "@/types/firebase";

export interface PublishedTurfsPageResponse {
  turfs: PublicTurfProjection[];
  nextCursor: string | null;
}

export interface AvailabilitySlot {
  courtId: string;
  sport: SportType;
  startHour: number;
  endHour: number;
  status: BookingStatus;
  userId?: string;
  userPhotoUrl?: string;
}

export interface TurfAvailabilityResponse {
  date: string;
  slots: AvailabilitySlot[];
}

export interface CheckSlugResponse {
  available: boolean;
  slug: string;
  reason?: string;
}

/**
 * Fetches a cursor-paginated page of published turfs (`limit <= 50`, default 12).
 */
export async function getPublishedTurfs(options: {
  limit?: number;
  cursor?: string | null;
  q?: string | null;
} = {}): Promise<PublishedTurfsPageResponse> {
  const params = new URLSearchParams();
  if (options.limit !== undefined) {
    params.set("limit", String(options.limit));
  }
  if (options.cursor) {
    params.set("cursor", options.cursor);
  }
  if (options.q && options.q.trim()) {
    params.set("q", options.q.trim());
  }

  const query = params.toString();
  return apiGet<PublishedTurfsPageResponse>(
    `/api/turfs${query ? `?${query}` : ""}`,
  );
}

/**
 * Fetches up to 8 public turf projections by ID for Recently Visited reconciliation.
 */
export async function getTurfsByIds(
  ids: string[],
): Promise<PublicTurfProjection[]> {
  const uniqueIds = Array.from(
    new Set(ids.map((id) => id.trim()).filter(Boolean)),
  ).slice(0, 8);

  if (uniqueIds.length === 0) {
    return [];
  }

  const params = new URLSearchParams({ ids: uniqueIds.join(",") });
  const data = await apiGet<{ turfs: PublicTurfProjection[] }>(
    `/api/turfs?${params.toString()}`,
  );
  return data.turfs ?? [];
}

/**
 * Loads a turf projection by its unique URL slug (`/t/[slug]`).
 * Published turfs include active courts and payment config; unpublished/suspended
 * turfs return `{ id, name, slug, status }`.
 */
export async function getTurfBySlug(
  slug: string,
): Promise<PublicTurfProjection> {
  const cleanSlug = slug.trim().toLowerCase();
  const data = await apiGet<{ turf: PublicTurfProjection }>(
    `/api/turfs/by-slug/${encodeURIComponent(cleanSlug)}`,
  );
  return data.turf;
}

/**
 * Fetches booked/blocked time slots for a published turf on a single turf-local date (`YYYY-MM-DD`).
 */
export async function getTurfAvailability(
  turfId: string,
  date: string,
): Promise<TurfAvailabilityResponse> {
  const params = new URLSearchParams({ date });
  return apiGet<TurfAvailabilityResponse>(
    `/api/turfs/${encodeURIComponent(turfId)}/availability?${params.toString()}`,
  );
}

/**
 * Checks whether a candidate turf slug is valid, non-reserved, and available.
 */
export async function checkSlugAvailability(
  slug: string,
): Promise<CheckSlugResponse> {
  const params = new URLSearchParams({ slug: slug.trim().toLowerCase() });
  return apiGet<CheckSlugResponse>(
    `/api/turfs/check-slug?${params.toString()}`,
  );
}
