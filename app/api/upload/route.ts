import { v2 as cloudinary } from "cloudinary";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import {
  BadRequestError,
  ServiceUnavailableError,
  toErrorResponse,
} from "@/lib/server/errors";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const ALLOWED_FOLDERS = new Set([
  "turf_bookings",
  "turf_images",
  "turf_qr",
  "user_avatars",
]);

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

function matchesMagicBytes(mimeType: string, buffer: Buffer): boolean {
  switch (mimeType) {
    case "image/jpeg":
      return (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
      );
    case "image/png":
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case "image/webp":
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    default:
      return false;
  }
}

function getCloudinaryCredentials() {
  const cloudName =
    process.env.CLOUDINARY_CLOUD_NAME?.trim() ||
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey =
    process.env.CLOUDINARY_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new ServiceUnavailableError(
      "Cloudinary upload service is not configured",
      "UPLOAD_NOT_CONFIGURED",
    );
  }

  return { cloudName, apiKey, apiSecret };
}

/**
 * POST /api/upload
 *
 * Authenticated multipart image upload to Cloudinary.
 * Enforces `image/jpeg|png|webp` and `<= 5MB`. Never returns or stores base64.
 */
export async function POST(request: Request) {
  try {
    await requireAuth(request);

    const { cloudName, apiKey, apiSecret } = getCloudinaryCredentials();
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
    });

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      throw new BadRequestError(
        "Request must be multipart/form-data with an image file",
        "INVALID_MULTIPART",
      );
    }

    const fileEntry = formData.get("file");
    if (!fileEntry || !(fileEntry instanceof File) || fileEntry.size === 0) {
      throw new BadRequestError("No image file provided", "FILE_REQUIRED");
    }

    if (!ALLOWED_MIME_TYPES.has(fileEntry.type)) {
      throw new BadRequestError(
        "Only JPEG, PNG, and WebP images are allowed",
        "INVALID_FILE_TYPE",
      );
    }

    if (fileEntry.size > MAX_FILE_BYTES) {
      throw new BadRequestError(
        "Image file size must not exceed 5MB",
        "FILE_TOO_LARGE",
      );
    }

    const rawFolder = formData.get("folder");
    const folder =
      typeof rawFolder === "string" && ALLOWED_FOLDERS.has(rawFolder.trim())
        ? rawFolder.trim()
        : "turf_bookings";

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!matchesMagicBytes(fileEntry.type, buffer)) {
      throw new BadRequestError(
        "File contents do not match the declared image type",
        "INVALID_FILE_TYPE",
      );
    }

    const uploadResult = await new Promise<{
      secure_url: string;
      public_id: string;
    }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: "image",
        },
        (err, result) => {
          if (err || !result?.secure_url) {
            reject(
              err || new Error("Cloudinary did not return a secure upload URL"),
            );
            return;
          }
          resolve({
            secure_url: result.secure_url,
            public_id: result.public_id,
          });
        },
      );
      stream.end(buffer);
    });

    return NextResponse.json({
      url: uploadResult.secure_url,
      publicId: uploadResult.public_id,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
