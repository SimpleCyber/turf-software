import { apiGet, apiPatch } from "@/services/apiClient";
import type {
  SportType,
  SubAdminPermissions,
  SubscriptionStatus,
  TenantRole,
  TurfAdminDetails,
  TurfLocation,
  TurfOperatingHours,
  TurfPaymentConfig,
  TurfPricingDefaults,
  TurfStatus,
} from "@/types/firebase";

export interface SerializedTurf {
  id: string;
  name: string;
  slug: string;
  status: TurfStatus;
  ownerUid: string;
  location: TurfLocation;
  availableSports: SportType[];
  courtCount: number;
  facilities: string[];
  images: string[];
  adminDetails: TurfAdminDetails;
  paymentConfig: TurfPaymentConfig;
  operatingHours: TurfOperatingHours;
  timezone: string;
  pricingDefaults: TurfPricingDefaults;
  subscription: {
    provider: "dodo";
    status: SubscriptionStatus;
    productId: string;
    trialEndsAt?: number | null;
    currentPeriodEnd: number | null;
    lastPaymentStatus?: "succeeded" | "failed";
    updatedAt: number;
  };
  createdAt: number;
  updatedAt: number;
  publishedAt?: number | null;
}

export interface TurfSettingsResponse {
  turf: SerializedTurf;
  role: TenantRole;
  permissions: SubAdminPermissions;
}

export interface UpdateTurfSettingsPatch {
  name?: string;
  location?: TurfLocation;
  availableSports?: SportType[];
  facilities?: string[];
  images?: string[];
  adminDetails?: Partial<TurfAdminDetails>;
  operatingHours?: TurfOperatingHours;
  timezone?: string;
  pricingDefaults?: TurfPricingDefaults;
  paymentConfig?: Partial<TurfPaymentConfig>;
}

/**
 * Fetches tenant settings and caller's effective RBAC permissions for `turfId`.
 */
export async function getTurfSettings(
  turfId: string,
): Promise<TurfSettingsResponse> {
  return apiGet<TurfSettingsResponse>(
    `/api/turfs/${encodeURIComponent(turfId)}/settings`,
    { requireAuth: true },
  );
}

/**
 * Updates tenant settings (`canManageSettings` for profile/hours/pricing,
 * `canManageQrUpi` for `paymentConfig`). `slug` is immutable after onboarding.
 */
export async function updateTurfSettings(
  turfId: string,
  patch: UpdateTurfSettingsPatch,
): Promise<SerializedTurf> {
  const data = await apiPatch<{ turf: SerializedTurf }>(
    `/api/turfs/${encodeURIComponent(turfId)}/settings`,
    patch,
    { requireAuth: true },
  );
  return data.turf;
}
