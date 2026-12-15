import { compressImageToFile } from "@/lib/imageUtils";
import { apiGet, apiPost } from "@/services/apiClient";
import type {
  SportType,
  TurfAdminDetails,
  TurfLocation,
  TurfOperatingHours,
  TurfPaymentConfig,
  TurfPricingDefaults,
} from "@/types/firebase";

export type UploadFolder =
  | "turf_bookings"
  | "turf_images"
  | "turf_qr"
  | "user_avatars";

export interface UploadResponse {
  url: string;
  publicId: string;
}

export interface OnboardingPayload {
  name: string;
  slug: string;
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
}

export interface OnboardingResponse {
  turfId: string;
  slug: string;
  status: "unpublished";
}

export interface ReverseGeocodeResponse {
  address: string;
  city: string;
  state: string;
  country: string;
  postalCode: string;
}

/**
 * Uploads an image file via the authenticated `POST /api/upload` endpoint.
 * Compresses large files client-side before sending `multipart/form-data`.
 * Never falls back to base64 strings for Firestore storage.
 */
export async function uploadImageFile(
  file: File,
  folder: UploadFolder = "turf_images",
): Promise<UploadResponse> {
  const preparedFile = await compressImageToFile(file);
  const formData = new FormData();
  formData.append("file", preparedFile);
  formData.append("folder", folder);

  return apiPost<UploadResponse>("/api/upload", formData, {
    requireAuth: true,
  });
}

/**
 * Uploads a turf gallery photo to Cloudinary (`folder="turf_images"`).
 */
export async function uploadTurfImage(file: File): Promise<string> {
  const result = await uploadImageFile(file, "turf_images");
  return result.url;
}

/**
 * Uploads a turf's setup/booking QR code image to Cloudinary (`folder="turf_qr"`).
 */
export async function uploadTurfQrImage(file: File): Promise<string> {
  const result = await uploadImageFile(file, "turf_qr");
  return result.url;
}

/**
 * Reverse-geocodes GPS coordinates into editable address components via server API.
 */
export async function reverseGeocode(
  lat: number,
  lng: number,
): Promise<ReverseGeocodeResponse> {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
  });
  return apiGet<ReverseGeocodeResponse>(
    `/api/geocode/reverse?${params.toString()}`,
  );
}

/**
 * Submits self-serve turf onboarding to `POST /api/turfs/onboarding`.
 * Creates the turf in `"unpublished"` state until monthly subscription activates.
 */
export async function submitOnboarding(
  payload: OnboardingPayload,
): Promise<OnboardingResponse> {
  return apiPost<OnboardingResponse>("/api/turfs/onboarding", payload, {
    requireAuth: true,
  });
}
