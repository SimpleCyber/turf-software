export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_UPLOAD_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates client-selected image files before compressing or sending to `POST /api/upload`.
 * Enforces JPEG/PNG/WebP MIME types and the 5MB upload limit (SPEC.md §4.1).
 */
export function validateImageFile(
  file: File,
  maxBytes: number = MAX_UPLOAD_IMAGE_BYTES,
): ImageValidationResult {
  if (!file) {
    return { valid: false, error: "Please select an image file." };
  }

  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number],
    )
  ) {
    return {
      valid: false,
      error: "Only JPEG, PNG, and WebP images are supported.",
    };
  }

  if (file.size <= 0) {
    return { valid: false, error: "Selected image file is empty." };
  }

  if (file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `Image size must be under ${maxMb} MB.`,
    };
  }

  return { valid: true };
}

/**
 * Validates that a URL is an HTTPS remote URL and never a raw base64 data URI.
 */
export function isHttpsImageUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== "string") {
    return false;
  }
  return url.trim().startsWith("https://");
}

/**
 * Compresses a browser `File` via HTML Canvas to stay comfortably below upload limits
 * before transmitting to `POST /api/upload` (returns a `File`, never stored in Firestore).
 */
export async function compressImageToFile(
  file: File,
  options: { maxDimension?: number; quality?: number; targetBytes?: number } = {},
): Promise<File> {
  // Validate MIME type & non-empty file first; allow oversized images so we can compress them below MAX_UPLOAD_IMAGE_BYTES
  const validation = validateImageFile(file, Number.MAX_SAFE_INTEGER);
  if (!validation.valid) {
    throw new Error(validation.error || "Invalid image file");
  }

  const maxDimension = options.maxDimension ?? 1400;
  const targetBytes = options.targetBytes ?? 900 * 1024;

  if (file.size <= targetBytes) {
    return file;
  }

  return new Promise<File>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height / width) * maxDimension);
            width = maxDimension;
          } else {
            width = Math.round((width / height) * maxDimension);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not initialize image canvas context."));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        const outputType =
          file.type === "image/png" ? "image/png" : "image/jpeg";
        const initialQuality = options.quality ?? 0.85;

        const encode = (q: number, fmt: "image/png" | "image/jpeg") => {
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error("Image compression failed."));
                return;
              }
              if (blob.size > targetBytes && fmt === "image/png") {
                // PNG ignores quality; fall back to JPEG compression to get under limit
                encode(initialQuality, "image/jpeg");
                return;
              }
              if (
                blob.size > targetBytes &&
                fmt === "image/jpeg" &&
                q > 0.35
              ) {
                encode(Math.max(0.35, q - 0.15), "image/jpeg");
                return;
              }
              const ext = fmt === "image/png" ? "png" : "jpg";
              const baseName = file.name.replace(/\.[^.]+$/, "") || "upload";
              const compressed = new File([blob], `${baseName}.${ext}`, {
                type: fmt,
              });
              if (compressed.size > MAX_UPLOAD_IMAGE_BYTES) {
                reject(
                  new Error(
                    "Image is still above 5.0 MB after compression. Please choose a smaller image.",
                  ),
                );
                return;
              }
              resolve(compressed);
            },
            fmt,
            q,
          );
        };

        encode(initialQuality, outputType);
      };
      img.onerror = () => reject(new Error("Failed to decode selected image."));
      img.src = String(event.target?.result ?? "");
    };
    reader.onerror = () => reject(new Error("Failed to read selected file."));
    reader.readAsDataURL(file);
  });
}

/**
 * Converts an image `File` to a temporary data URI purely for transient upload transport
 * when needed; never persist the returned data URI into Firestore.
 */
export async function fileToUploadDataUri(file: File): Promise<string> {
  const compressed = await compressImageToFile(file);
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(compressed);
  });
}
