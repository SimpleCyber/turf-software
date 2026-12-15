import { apiDelete, apiGet, apiPatch, apiPost } from "@/services/apiClient";
import type {
  Court,
  CourtType,
  PublicCourtProjection,
  SportType,
  TurfPricingDefaults,
} from "@/types/firebase";

export interface SerializedCourt {
  id: string;
  turfId: string;
  name: string;
  type: CourtType;
  allowedSports: SportType[];
  isActive: boolean;
  pricePerHour: number;
  sportPrices?: Partial<Record<SportType, number>>;
  conflictingCourtIds?: string[];
  displayOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface CreateCourtInput {
  name: string;
  type: CourtType;
  allowedSports: SportType[];
  isActive?: boolean;
  pricePerHour: number;
  sportPrices?: Partial<Record<SportType, number>>;
  conflictingCourtIds?: string[];
  displayOrder?: number;
}

export type UpdateCourtInput = Partial<CreateCourtInput>;

/**
 * Fetches all courts configured for `turfId` (requires active turf membership).
 */
export async function getAdminCourts(
  turfId: string,
): Promise<SerializedCourt[]> {
  const data = await apiGet<{ courts: SerializedCourt[] }>(
    `/api/turfs/${encodeURIComponent(turfId)}/courts`,
    { requireAuth: true },
  );
  return data.courts ?? [];
}

/**
 * Creates a new court inside `turfs/{turfId}/courts` (`canManageCourts`).
 */
export async function createCourt(
  turfId: string,
  input: CreateCourtInput,
): Promise<SerializedCourt> {
  const data = await apiPost<{ court: SerializedCourt }>(
    `/api/turfs/${encodeURIComponent(turfId)}/courts`,
    input,
    { requireAuth: true },
  );
  return data.court;
}

/**
 * Updates a court inside `turfs/{turfId}/courts/{courtId}` (`canManageCourts`).
 * Symmetric conflict updates are handled atomically on the server.
 */
export async function updateCourt(
  turfId: string,
  courtId: string,
  patch: UpdateCourtInput,
): Promise<SerializedCourt> {
  const data = await apiPatch<{ court: SerializedCourt }>(
    `/api/turfs/${encodeURIComponent(turfId)}/courts/${encodeURIComponent(courtId)}`,
    patch,
    { requireAuth: true },
  );
  return data.court;
}

/**
 * Deletes a court inside `turfs/{turfId}/courts/{courtId}` (`canManageCourts`).
 */
export async function deleteCourt(
  turfId: string,
  courtId: string,
): Promise<{ deleted: true; courtId: string }> {
  return apiDelete<{ deleted: true; courtId: string }>(
    `/api/turfs/${encodeURIComponent(turfId)}/courts/${encodeURIComponent(courtId)}`,
    undefined,
    { requireAuth: true },
  );
}

/**
 * Filters active courts that permit a selected sport.
 */
export function getCourtsForSport<
  T extends Pick<
    Court | PublicCourtProjection | SerializedCourt,
    "isActive" | "allowedSports"
  >,
>(courts: T[], sport: string): T[] {
  const sportUpper = sport.toUpperCase() as SportType;
  return courts.filter(
    (court) => court.isActive && court.allowedSports?.includes(sportUpper),
  );
}

/**
 * Resolves the display hourly rate for a court & sport with turf pricing fallback.
 */
export function getCourtHourlyRate(
  court:
    | Pick<
        Court | PublicCourtProjection | SerializedCourt,
        "pricePerHour" | "sportPrices"
      >
    | undefined
    | null,
  sport: string,
  fallbackRates: TurfPricingDefaults,
): number {
  const sportUpper = sport.toUpperCase() as SportType;
  const sportRate = court?.sportPrices?.[sportUpper];
  if (typeof sportRate === "number" && sportRate > 0) {
    return sportRate;
  }
  if (typeof court?.pricePerHour === "number" && court.pricePerHour > 0) {
    return court.pricePerHour;
  }
  if (sportUpper === "BADMINTON") return fallbackRates.badminton;
  if (sportUpper === "CRICKET") return fallbackRates.cricket;
  return fallbackRates.football;
}
