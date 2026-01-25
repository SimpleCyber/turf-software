/**
 * Converts an image URL to a base64 string.
 * This is useful for saving profile pictures directly in Firestore.
 */
export async function urlToBase64(url: string): Promise<string> {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error("Error converting URL to base64:", error);
    return "";
  }
}

/**
 * Converts a File object (from input type="file") to a base64 string.
 */
export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Validates if a string is a base64 image.
 */
export function isBase64Image(str: string): boolean {
  return str.startsWith("data:image/");
}

/**
 * Compresses an image file to a target size (in bytes).
 * Uses canvas to reduce quality iteratively.
 * @param file - The image file to compress
 * @param maxSizeBytes - Maximum size in bytes (default: 700KB)
 * @returns A compressed base64 string
 */
export async function compressImage(
  file: File,
  maxSizeBytes: number = 700 * 1024,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        // Max dimensions to reduce size
        const maxDimension = 800;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = (height / width) * maxDimension;
            width = maxDimension;
          } else {
            width = (width / height) * maxDimension;
            height = maxDimension;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not get canvas context"));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // Start with high quality and reduce
        let quality = 0.9;
        let base64 = canvas.toDataURL("image/jpeg", quality);

        // Iteratively reduce quality until under maxSizeBytes
        while (base64.length > maxSizeBytes && quality > 0.1) {
          quality -= 0.1;
          base64 = canvas.toDataURL("image/jpeg", quality);
        }

        resolve(base64);
      };
      img.onerror = reject;
      img.src = event.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Processes an image file for upload.
 * Compresses if over 700KB, otherwise converts to base64.
 */
export async function processImageForUpload(file: File): Promise<string> {
  const MAX_SIZE = 700 * 1024; // 700KB

  if (file.size > MAX_SIZE) {
    return compressImage(file, MAX_SIZE);
  }

  return fileToBase64(file);
}
