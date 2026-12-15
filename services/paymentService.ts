import { uploadImageFile } from "@/services/onboardingService";
import { getBookingPaymentProof } from "@/services/adminService";

export { getBookingPaymentProof };

/**
 * Uploads a player's UPI payment screenshot via authenticated `POST /api/upload`
 * (`folder="turf_bookings"`) and returns the HTTPS Cloudinary URL.
 * Base64 storage and direct client Firestore/Storage writes have been removed.
 */
export async function uploadPaymentScreenshot(file: File): Promise<string> {
  const result = await uploadImageFile(file, "turf_bookings");
  return result.url;
}
