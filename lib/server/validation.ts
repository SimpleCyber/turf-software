import { z } from "zod";
import { isValidTimezone } from "@/lib/server/time";

export const SLUG_REGEX = /^[a-z0-9-]{3,40}$/;
export const UPI_REGEX = /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,}$/;
export const PHONE_10_REGEX = /^\d{10}$/;
export const TIME_HHMM_REGEX = /^([01]\d|2[0-4]):[0-5]\d$/;
export const DATE_YYYYMMDD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const SPORT_VALUES = ["FOOTBALL", "CRICKET", "BADMINTON"] as const;
export const sportNameSchema = z
  .string()
  .trim()
  .min(2, "Sport name must be at least 2 characters")
  .max(24, "Sport name cannot exceed 24 characters")
  .transform((val) => val.toUpperCase());
export const COURT_TYPE_VALUES = ["GROUND", "BADMINTON", "COURT"] as const;

/**
 * Ensures image URLs stored in Firestore are strictly HTTPS URLs and never
 * inline base64 `data:` blobs (SPEC.md §1.3 & §6.2).
 */
export const httpsImageUrlSchema = z
  .string()
  .trim()
  .url("Image must be a valid URL")
  .refine((url) => url.startsWith("https://"), {
    message: "Image URL must use HTTPS (base64 data URIs are not allowed)",
  });

export const optionalHttpsImageUrlSchema = z
  .union([httpsImageUrlSchema, z.literal("")])
  .optional()
  .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined));

export const clearableHttpsImageUrlSchema = z
  .union([httpsImageUrlSchema, z.literal("")])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : "";
  });

export function normalizePhone10(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  return digits;
}

export const phone10Schema = z
  .string()
  .trim()
  .transform(normalizePhone10)
  .refine((digits) => PHONE_10_REGEX.test(digits), {
    message: "Phone number must be exactly 10 digits",
  });

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    SLUG_REGEX,
    "Slug must be 3-40 lowercase letters, numbers, or hyphens",
  );

export const upiIdSchema = z
  .string()
  .trim()
  .regex(UPI_REGEX, "Enter a valid UPI ID (e.g. name@okaxis)");

export const timezoneSchema = z
  .string()
  .trim()
  .refine((tz) => isValidTimezone(tz), {
    message: "Invalid IANA timezone",
  });

export const locationSchema = z.object({
  address: z.string().trim().min(3, "Address is required").max(200),
  city: z.string().trim().min(2, "City is required").max(80),
  state: z.string().trim().max(80).optional(),
  country: z.string().trim().max(80).optional(),
  postalCode: z.string().trim().max(20).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  source: z.enum(["geolocation", "manual"]).default("manual"),
});

export const operatingHoursSchema = z
  .object({
    openHour: z.number().int().min(0).max(23),
    closeHour: z.number().int().min(1).max(24),
  })
  .refine((hours) => hours.closeHour > hours.openHour, {
    message: "Closing hour must be after opening hour",
  });

export const pricingDefaultsSchema = z.object({
  cricket: z.number().min(0).max(100_000),
  football: z.number().min(0).max(100_000),
  badminton: z.number().min(0).max(100_000),
});

export const onboardingSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Turf name must be at least 3 characters")
    .max(80, "Turf name cannot exceed 80 characters"),
  slug: slugSchema,
  location: locationSchema,
  availableSports: z
    .array(sportNameSchema)
    .min(1, "Select at least one sport")
    .max(12),
  courtCount: z.number().int().min(1).max(20),
  facilities: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
  images: z
    .array(httpsImageUrlSchema)
    .min(1, "Upload at least 1 turf image")
    .max(8, "Maximum 8 turf images allowed"),
  adminDetails: z.object({
    email: z.string().trim().toLowerCase().email("Valid admin email required"),
    phone: phone10Schema,
  }),
  paymentConfig: z.object({
    upiId: upiIdSchema,
    qrImageUrl: optionalHttpsImageUrlSchema,
    advancePaymentAmount: z.number().min(0).max(50_000).default(70),
  }),
  operatingHours: operatingHoursSchema.default({ openHour: 6, closeHour: 24 }),
  timezone: timezoneSchema.default("Asia/Kolkata"),
  pricingDefaults: pricingDefaultsSchema,
});

export const subAdminPermissionsSchema = z.object({
  canViewBookings: z.boolean().default(false),
  canManageBookings: z.boolean().default(false),
  canManageCourts: z.boolean().default(false),
  canViewPayments: z.boolean().default(false),
  canManageQrUpi: z.boolean().default(false),
  canViewAnalytics: z.boolean().default(false),
  canManageSettings: z.boolean().default(false),
  canManageSubAdmins: z.boolean().optional(),
});

export const createSubAdminSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email required"),
  name: z.string().trim().min(1).max(80).optional(),
  phone: phone10Schema.optional(),
  permissions: subAdminPermissionsSchema,
});

export const updateSubAdminSchema = z.object({
  targetUid: z.string().trim().min(1).optional(),
  targetEmail: z.string().trim().toLowerCase().email().optional(),
  isActive: z.boolean().optional(),
  permissions: subAdminPermissionsSchema.optional(),
});

export const createCourtSchema = z.object({
  name: z.string().trim().min(2).max(60),
  type: z.enum(COURT_TYPE_VALUES),
  allowedSports: z.array(sportNameSchema).min(1).max(12),
  isActive: z.boolean().default(true),
  pricePerHour: z.number().min(0).max(100_000),
  sportPrices: z
    .record(z.string(), z.number().min(0).max(100_000))
    .optional(),
  conflictingCourtIds: z.array(z.string().trim().min(1)).max(20).optional(),
  displayOrder: z.number().int().min(1).max(100).optional(),
});

export const updateCourtSchema = createCourtSchema.partial();

export const updateSettingsSchema = z.object({
  name: z.string().trim().min(3).max(80).optional(),
  location: locationSchema.optional(),
  availableSports: z.array(sportNameSchema).min(1).max(12).optional(),
  facilities: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
  images: z.array(httpsImageUrlSchema).min(1).max(8).optional(),
  adminDetails: z
    .object({
      email: z.string().trim().toLowerCase().email().optional(),
      phone: phone10Schema.optional(),
    })
    .optional(),
  operatingHours: operatingHoursSchema.optional(),
  timezone: timezoneSchema.optional(),
  pricingDefaults: pricingDefaultsSchema.optional(),
  paymentConfig: z
    .object({
      upiId: upiIdSchema.optional(),
      qrImageUrl: clearableHttpsImageUrlSchema,
      advancePaymentAmount: z.number().min(0).max(50_000).optional(),
    })
    .optional(),
});

export const createBookingSchema = z.object({
  courtId: z.string().trim().min(1, "Court is required"),
  sport: z.enum(SPORT_VALUES),
  date: z.string().regex(DATE_YYYYMMDD_REGEX, "Date must be YYYY-MM-DD"),
  startTime: z.string().regex(TIME_HHMM_REGEX, "Start time must be HH:mm"),
  endTime: z.string().regex(TIME_HHMM_REGEX, "End time must be HH:mm"),
  userName: z.string().trim().min(1).max(80).optional(),
  userPhone: phone10Schema.optional(),
  paymentScreenshotUrl: optionalHttpsImageUrlSchema,
  isAdminBooking: z.boolean().optional(),
});

export const updateBookingActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("APPROVE") }),
  z.object({
    action: z.literal("REJECT"),
    rejectionReason: z.string().trim().max(300).optional(),
  }),
  z.object({ action: z.literal("MARK_REMAINING_PAID") }),
  z.object({ action: z.literal("CANCEL") }),
  z.object({ action: z.literal("COMPLETE") }),
  z.object({ action: z.literal("NO_SHOW") }),
]);
