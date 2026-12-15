"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  ImagePlus,
  Loader2,
  LogIn,
  MapPin,
  Plus,
  QrCode,
  ShieldAlert,
  Trash2,
  Upload,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { ApiError } from "@/services/apiClient";
import {
  reverseGeocode,
  submitOnboarding,
  uploadTurfImage,
  uploadTurfQrImage,
  type OnboardingResponse,
} from "@/services/onboardingService";
import { checkSlugAvailability } from "@/services/turfService";
import HourSelect from "@/components/HourSelect";
import type { SportType } from "@/types/firebase";

const PRESET_FACILITIES = [
  "Floodlights",
  "Parking",
  "Washrooms",
  "Drinking Water",
  "Changing Room",
  "Equipment Rental",
  "Seating Area",
  "First Aid",
] as const;

const SPORTS_OPTIONS: ReadonlyArray<{ value: SportType; label: string }> = [
  { value: "FOOTBALL", label: "Football" },
  { value: "CRICKET", label: "Cricket" },
  { value: "BADMINTON", label: "Badminton" },
];

const TIMEZONE_OPTIONS = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
] as const;

type WizardStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const WIZARD_STEPS: ReadonlyArray<{ step: WizardStep; title: string }> = [
  { step: 1, title: "Turf Name & URL" },
  { step: 2, title: "Turf Location" },
  { step: 3, title: "Sports & Pricing" },
  { step: 4, title: "Facilities & Photos" },
  { step: 5, title: "Hours & Timezone" },
  { step: 6, title: "Admin Contact" },
  { step: 7, title: "UPI & QR Setup" },
];

const SLUG_REGEX = /^[a-z0-9-]{3,40}$/;
const UPI_REGEX = /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,}$/;
const PHONE_10_REGEX = /^\d{10}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function slugifyTurfName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

type SlugStatus = "idle" | "checking" | "available" | "unavailable" | "invalid";

interface FormErrors {
  name?: string;
  slug?: string;
  address?: string;
  city?: string;
  availableSports?: string;
  pricing?: string;
  images?: string;
  adminEmail?: string;
  adminPhone?: string;
  upiId?: string;
  operatingHours?: string;
  submit?: string;
}

export default function OnboardingWizard() {
  const { user, userData, loading: authLoading, loginWithGoogle, refreshAuthData } =
    useAuth();

  // Multi-step wizard state (1..5) so users complete one focused chunk at a time
  const [currentStep, setCurrentStep] = useState<WizardStep>(1);

  // Turf identity & slug
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugStatus, setSlugStatus] = useState<SlugStatus>("idle");
  const [slugMessage, setSlugMessage] = useState("");

  // Location
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("");
  const [country, setCountry] = useState("India");
  const [postalCode, setPostalCode] = useState("");
  const [lat, setLat] = useState<number | undefined>(undefined);
  const [lng, setLng] = useState<number | undefined>(undefined);
  const [locationSource, setLocationSource] = useState<"geolocation" | "manual">(
    "manual",
  );
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [locationFeedback, setLocationFeedback] = useState<string>("");

  // Sports & pricing (courts/grounds are configured after onboarding in Admin)
  const [availableSports, setAvailableSports] = useState<SportType[]>([
    "FOOTBALL",
  ]);
  const [priceFootball, setPriceFootball] = useState<number>(800);
  const [priceCricket, setPriceCricket] = useState<number>(800);
  const [priceBadminton, setPriceBadminton] = useState<number>(400);

  // Facilities & images
  const [facilities, setFacilities] = useState<string[]>([
    "Floodlights",
    "Parking",
  ]);
  const [customFacility, setCustomFacility] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [imageError, setImageError] = useState("");

  // Operating hours & timezone
  const [openHour, setOpenHour] = useState<number>(6);
  const [closeHour, setCloseHour] = useState<number>(23);
  const [timezone, setTimezone] = useState<string>("Asia/Kolkata");

  // Admin & UPI/QR config
  const [adminPhone, setAdminPhone] = useState<string | null>(null);
  const [upiId, setUpiId] = useState("");
  const [qrImageUrl, setQrImageUrl] = useState("");
  const [uploadingQr, setUploadingQr] = useState(false);
  const [qrError, setQrError] = useState("");

  // Form submission & auth state
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState("");
  const [createdResult, setCreatedResult] =
    useState<OnboardingResponse | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const qrInputRef = useRef<HTMLInputElement>(null);
  const slugCheckSeqRef = useRef(0);
  const lastCheckedSlugRef = useRef("");
  const slugTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasAutoDetectedRef = useRef(false);

  // Admin email comes directly from the signed-in Google account; phone syncs once loaded
  const effectiveAdminEmail = user?.email ?? "";
  const effectiveAdminPhone = adminPhone ?? userData?.phone ?? "";

  const verifySlug = useCallback(async (candidate: string) => {
    const clean = candidate.trim().toLowerCase();
    if (!clean) {
      setSlugStatus("idle");
      setSlugMessage("");
      lastCheckedSlugRef.current = "";
      return;
    }
    if (!SLUG_REGEX.test(clean)) {
      setSlugStatus("invalid");
      setSlugMessage(
        "Use 3–40 lowercase letters, numbers, or hyphens only.",
      );
      lastCheckedSlugRef.current = "";
      return;
    }
    if (lastCheckedSlugRef.current === clean) {
      return;
    }

    const requestId = ++slugCheckSeqRef.current;
    setSlugStatus("checking");
    setSlugMessage("Checking availability...");

    try {
      const result = await checkSlugAvailability(clean);
      if (requestId !== slugCheckSeqRef.current) return;

      lastCheckedSlugRef.current = clean;
      if (result.available) {
        setSlugStatus("available");
        setSlugMessage(`"${result.slug}" is available`);
      } else {
        setSlugStatus("unavailable");
        setSlugMessage(result.reason || "This slug is already taken.");
      }
    } catch {
      if (requestId !== slugCheckSeqRef.current) return;
      setSlugStatus("idle");
      setSlugMessage("Could not verify slug right now; will verify on save.");
    }
  }, []);

  useEffect(() => {
    const clean = slug.trim().toLowerCase();
    if (!clean) {
      setSlugStatus("idle");
      setSlugMessage("");
      lastCheckedSlugRef.current = "";
      return;
    }
    if (!SLUG_REGEX.test(clean)) {
      setSlugStatus("invalid");
      setSlugMessage("Use 3–40 lowercase letters, numbers, or hyphens only.");
      return;
    }
    if (lastCheckedSlugRef.current === clean) return;

    setSlugStatus("idle");
    setSlugMessage("");
    slugTimerRef.current = setTimeout(() => {
      void verifySlug(clean);
    }, 800);

    return () => {
      if (slugTimerRef.current) {
        clearTimeout(slugTimerRef.current);
        slugTimerRef.current = null;
      }
    };
  }, [slug, verifySlug]);

  const handleSlugBlur = () => {
    if (slugTimerRef.current) {
      clearTimeout(slugTimerRef.current);
      slugTimerRef.current = null;
    }
    void verifySlug(slug);
  };

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) {
      setSlug(slugifyTurfName(value));
    }
  };

  const handleSlugChange = (value: string) => {
    setSlugTouched(true);
    setSlug(value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40));
  };

  const handleDetectLocation = useCallback(() => {
    setLocationFeedback("");

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationFeedback(
        "Geolocation is not supported in this browser. Please enter your address manually.",
      );
      return;
    }

    setDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const detectedLat = Number(position.coords.latitude.toFixed(6));
        const detectedLng = Number(position.coords.longitude.toFixed(6));
        setLat(detectedLat);
        setLng(detectedLng);
        setLocationSource("geolocation");

        try {
          const geo = await reverseGeocode(detectedLat, detectedLng);
          if (geo.address) setAddress(geo.address);
          if (geo.city) setCity(geo.city);
          if (geo.state) setStateName(geo.state);
          if (geo.country) setCountry(geo.country);
          if (geo.postalCode) setPostalCode(geo.postalCode);
          setLocationFeedback(
            "Location detected. You can review or edit any field below.",
          );
        } catch {
          setLocationFeedback(
            "GPS coordinates captured, but address lookup was unavailable. Please fill in street & city manually.",
          );
        } finally {
          setDetectingLocation(false);
        }
      },
      (geoError) => {
        setDetectingLocation(false);
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setLocationFeedback(
            "Location permission was denied. Please enter your turf address manually below.",
          );
        } else {
          setLocationFeedback(
            "Unable to detect your location automatically. Please enter your address manually.",
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }, []);

  // Automatically trigger location detection on mount by default
  useEffect(() => {
    if (hasAutoDetectedRef.current) return;
    hasAutoDetectedRef.current = true;
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      handleDetectLocation();
    }
  }, [handleDetectLocation]);

  const toggleSport = (sport: SportType) => {
    setAvailableSports((prev) => {
      if (prev.includes(sport)) {
        return prev.length > 1 ? prev.filter((s) => s !== sport) : prev;
      }
      return [...prev, sport];
    });
  };

  const toggleFacility = (facility: string) => {
    setFacilities((prev) =>
      prev.includes(facility)
        ? prev.filter((item) => item !== facility)
        : [...prev, facility],
    );
  };

  const handleAddCustomFacility = () => {
    const clean = customFacility.trim();
    if (!clean) return;
    if (
      !facilities.some((item) => item.toLowerCase() === clean.toLowerCase()) &&
      facilities.length < 20
    ) {
      setFacilities((prev) => [...prev, clean.slice(0, 50)]);
    }
    setCustomFacility("");
  };

  const handleImageFilesSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    if (!user) {
      setImageError("Please sign in with Google before uploading turf images.");
      return;
    }

    const remainingSlots = 8 - images.length;
    if (remainingSlots <= 0) {
      setImageError("Maximum 8 turf images allowed.");
      return;
    }

    const filesToUpload = files.slice(0, remainingSlots);
    setUploadingImages(true);
    setImageError("");

    try {
      const uploadedUrls: string[] = [];
      for (const file of filesToUpload) {
        const url = await uploadTurfImage(file);
        uploadedUrls.push(url);
      }
      setImages((prev) => [...prev, ...uploadedUrls].slice(0, 8));
    } catch (err) {
      setImageError(
        err instanceof Error
          ? err.message
          : "Failed to upload one or more turf images.",
      );
    } finally {
      setUploadingImages(false);
    }
  };

  const handleQrFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!user) {
      setQrError("Please sign in with Google before uploading a QR image.");
      return;
    }

    setUploadingQr(true);
    setQrError("");
    try {
      const url = await uploadTurfQrImage(file);
      setQrImageUrl(url);
    } catch (err) {
      setQrError(
        err instanceof Error ? err.message : "Failed to upload QR code image.",
      );
    } finally {
      setUploadingQr(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError("");
    try {
      await loginWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Sign-in failed. Please try again.",
      );
    } finally {
      setSigningIn(false);
    }
  };

  const validateStep = (step: WizardStep): FormErrors => {
    const nextErrors: FormErrors = {};

    if (step === 1) {
      const cleanName = name.trim();
      const cleanSlug = slug.trim().toLowerCase();
      if (cleanName.length < 3 || cleanName.length > 80) {
        nextErrors.name = "Turf name must be between 3 and 80 characters.";
      }
      if (!SLUG_REGEX.test(cleanSlug)) {
        nextErrors.slug =
          "Slug must be 3–40 lowercase letters, numbers, or hyphens.";
      } else if (slugStatus === "unavailable") {
        nextErrors.slug = "This slug is already taken. Choose another one.";
      }
    }

    if (step === 2) {
      if (address.trim().length < 3) {
        nextErrors.address = "Street or area address is required.";
      }
      if (city.trim().length < 2) {
        nextErrors.city = "City is required.";
      }
    }

    if (step === 3) {
      if (availableSports.length === 0) {
        nextErrors.availableSports = "Select at least one sport.";
      }
      if (
        (availableSports.includes("FOOTBALL") && priceFootball <= 0) ||
        (availableSports.includes("CRICKET") && priceCricket <= 0) ||
        (availableSports.includes("BADMINTON") && priceBadminton <= 0)
      ) {
        nextErrors.pricing =
          "Enter an hourly price greater than ₹0 for every selected sport.";
      }
    }

    if (step === 4) {
      if (images.length < 1) {
        nextErrors.images = "Upload at least 1 photo of your turf.";
      }
    }

    if (step === 5) {
      if (closeHour <= openHour) {
        nextErrors.operatingHours =
          "Closing hour must be later than opening hour.";
      }
    }

    if (step === 6) {
      const cleanEmail = effectiveAdminEmail.trim().toLowerCase();
      const cleanPhone = effectiveAdminPhone.replace(/\D/g, "");

      if (!EMAIL_REGEX.test(cleanEmail)) {
        nextErrors.adminEmail =
          "Sign in with Google to use your verified admin email.";
      }
      if (!PHONE_10_REGEX.test(cleanPhone)) {
        nextErrors.adminPhone = "Enter a valid 10-digit mobile number.";
      }
    }

    if (step === 7) {
      if (!UPI_REGEX.test(upiId.trim())) {
        nextErrors.upiId = "Enter a valid UPI ID (e.g. myturf@okaxis).";
      }
    }

    return nextErrors;
  };

  const validateForm = (): FormErrors => ({
    ...validateStep(1),
    ...validateStep(2),
    ...validateStep(3),
    ...validateStep(4),
    ...validateStep(5),
    ...validateStep(6),
    ...validateStep(7),
  });

  const handleNextStep = () => {
    const stepErrors = validateStep(currentStep);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    setCurrentStep((prev) => Math.min(7, prev + 1) as WizardStep);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePrevStep = () => {
    setErrors({});
    setCurrentStep((prev) => Math.max(1, prev - 1) as WizardStep);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (currentStep < 7) {
      handleNextStep();
      return;
    }

    if (!user) {
      setErrors({
        submit: "Please sign in with Google before submitting your turf.",
      });
      return;
    }

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const response = await submitOnboarding({
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        location: {
          address: address.trim(),
          city: city.trim(),
          ...(stateName.trim() ? { state: stateName.trim() } : {}),
          ...(country.trim() ? { country: country.trim() } : {}),
          ...(postalCode.trim() ? { postalCode: postalCode.trim() } : {}),
          ...(lat !== undefined ? { lat } : {}),
          ...(lng !== undefined ? { lng } : {}),
          source: locationSource,
        },
        availableSports,
        courtCount: 1,
        facilities,
        images,
        adminDetails: {
          email: effectiveAdminEmail.trim().toLowerCase(),
          phone: effectiveAdminPhone.replace(/\D/g, "").slice(-10),
        },
        paymentConfig: {
          upiId: upiId.trim(),
          ...(qrImageUrl ? { qrImageUrl } : {}),
          advancePaymentAmount: 0,
        },
        operatingHours: {
          openHour,
          closeHour,
        },
        timezone,
        pricingDefaults: {
          cricket: Number(priceCricket) || 0,
          football: Number(priceFootball) || 0,
          badminton: Number(priceBadminton) || 0,
        },
      });

      await refreshAuthData();
      setCreatedResult(response);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setSlugStatus("unavailable");
        setSlugMessage("This slug was just claimed. Pick another slug.");
      }
      setErrors({
        submit:
          err instanceof Error
            ? err.message
            : "Could not complete turf onboarding. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const generatedUpiPreviewUrl = UPI_REGEX.test(upiId.trim())
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
        `upi://pay?pa=${encodeURIComponent(upiId.trim())}&pn=${encodeURIComponent(name.trim() || "Turf")}&cu=INR`,
      )}`
    : "";

  if (createdResult) {
    return (
      <section
        aria-labelledby="onboarding-success-heading"
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6"
      >
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#d9f99d] text-zinc-950 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
              Status: {createdResult.status}
            </span>
            <h2
              id="onboarding-success-heading"
              className="mt-2 text-2xl font-black text-zinc-900 dark:text-white"
            >
              Turf Saved as Unpublished Draft
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
              Your turf profile is configured at{" "}
              <span className="font-mono font-bold">/t/{createdResult.slug}</span>.
              You can add and manage your courts from the Turf Admin dashboard.
              Public online bookings remain locked until you activate your
              monthly subscription.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            href={`/admin?turfId=${encodeURIComponent(createdResult.turfId)}`}
            className="min-h-[44px] inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 font-black text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            Go to Turf Dashboard &amp; Activate Subscription
          </Link>
          <Link
            href={`/t/${encodeURIComponent(createdResult.slug)}`}
            className="min-h-[44px] inline-flex items-center justify-center px-5 py-3 rounded-2xl border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-bold text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            Preview Public URL
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {!authLoading && !user && (
        <section
          aria-label="Account sign-in required"
          className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-black text-zinc-900 dark:text-white">
                Sign in to register &amp; manage your turf
              </h2>
              <p className="text-sm text-zinc-700 dark:text-zinc-300 mt-0.5">
                Your Google account becomes the primary Turf Admin for managing
                courts, sub-admins, and your monthly subscription.
              </p>
              {authError && (
                <p
                  role="alert"
                  className="mt-2 text-xs font-bold text-red-700 dark:text-red-300"
                >
                  {authError}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="min-h-[44px] shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 font-black text-sm transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            {signingIn ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogIn className="w-4 h-4" />
            )}
            Sign in with Google
          </button>
        </section>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Compact Step Indicator */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-zinc-900 dark:text-white">
              Step {currentStep} of {WIZARD_STEPS.length}
            </span>
            <span className="text-zinc-500 dark:text-zinc-400">
              {WIZARD_STEPS[currentStep - 1]?.title}
            </span>
          </div>
          <div
            className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden"
            role="progressbar"
            aria-valuenow={currentStep}
            aria-valuemin={1}
            aria-valuemax={WIZARD_STEPS.length}
            aria-label="Onboarding progress"
          >
            <div
              className="h-full bg-lime-500 dark:bg-lime-400 rounded-full transition-all duration-300"
              style={{ width: `${(currentStep / WIZARD_STEPS.length) * 100}%` }}
            />
          </div>
        </div>

        {errors.submit && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-sm font-bold flex items-center gap-2.5"
          >
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errors.submit}</span>
          </div>
        )}

        {/* Section 1: Turf Identity & Unique Slug */}
        {currentStep === 1 && (
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-black text-zinc-900 dark:text-white">
            1. Turf Name &amp; Booking URL
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="turf-name"
                className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
              >
                Turf Name *
              </label>
              <input
                id="turf-name"
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Green Arena Sports"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "turf-name-error" : undefined}
                className="w-full min-h-[44px] rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              />
              {errors.name && (
                <p
                  id="turf-name-error"
                  role="alert"
                  className="mt-1.5 text-xs font-bold text-red-700 dark:text-red-300"
                >
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="turf-slug"
                className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
              >
                Unique Username / Slug *
              </label>
              <div className="flex items-center rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 overflow-hidden focus-within:ring-2 focus-within:ring-lime-600">
                <span className="pl-3.5 pr-1 text-xs font-mono text-zinc-600 dark:text-zinc-300 select-none shrink-0">
                  /t/
                </span>
                <input
                  id="turf-slug"
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => handleSlugChange(e.target.value)}
                  onBlur={handleSlugBlur}
                  placeholder="green-arena"
                  aria-invalid={Boolean(errors.slug)}
                  aria-describedby="turf-slug-status"
                  className="w-full min-h-[44px] bg-transparent pr-3.5 py-2.5 text-sm font-mono text-zinc-900 dark:text-white focus:outline-none"
                />
              </div>
              <p
                id="turf-slug-status"
                className={`mt-1.5 text-xs font-bold ${
                  slugStatus === "available"
                    ? "text-emerald-700 dark:text-emerald-300"
                    : slugStatus === "unavailable" || slugStatus === "invalid"
                      ? "text-red-700 dark:text-red-300"
                      : "text-zinc-600 dark:text-zinc-300"
                }`}
              >
                {errors.slug ||
                  slugMessage ||
                  "Lowercase letters, numbers, and hyphens (3–40 chars)."}
              </p>
            </div>
          </div>
        </section>
        )}

        {/* Section 2: Location */}
        {currentStep === 2 && (
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-zinc-900 dark:text-white flex items-center gap-2">
                <MapPin className="w-5 h-5 text-lime-600 dark:text-lime-400" />
                2. Turf Location
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5">
                Auto-detect your GPS coordinates or enter your venue address
                manually.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={detectingLocation}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white font-bold text-xs hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              {detectingLocation ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Compass className="w-4 h-4" />
              )}
              Auto-Detect Location
            </button>
          </div>

          {locationFeedback && (
            <p
              role="status"
              className="text-xs font-bold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 px-3.5 py-2.5 rounded-xl"
            >
              {locationFeedback}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label
                htmlFor="turf-address"
                className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
              >
                Street / Area Address *
              </label>
              <input
                id="turf-address"
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Plot 12, Baner Road"
                aria-invalid={Boolean(errors.address)}
                aria-describedby={
                  errors.address ? "turf-address-error" : undefined
                }
                className="w-full min-h-[44px] rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              />
              {errors.address && (
                <p
                  id="turf-address-error"
                  role="alert"
                  className="mt-1.5 text-xs font-bold text-red-700 dark:text-red-300"
                >
                  {errors.address}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="turf-city"
                className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
              >
                City *
              </label>
              <input
                id="turf-city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Pune"
                aria-invalid={Boolean(errors.city)}
                aria-describedby={errors.city ? "turf-city-error" : undefined}
                className="w-full min-h-[44px] rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              />
              {errors.city && (
                <p
                  id="turf-city-error"
                  role="alert"
                  className="mt-1.5 text-xs font-bold text-red-700 dark:text-red-300"
                >
                  {errors.city}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="turf-state"
                  className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
                >
                  State
                </label>
                <input
                  id="turf-state"
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="Maharashtra"
                  className="w-full min-h-[44px] rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                />
              </div>

              <div>
                <label
                  htmlFor="turf-postal-code"
                  className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
                >
                  Postal Code
                </label>
                <input
                  id="turf-postal-code"
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="411045"
                  className="w-full min-h-[44px] rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                />
              </div>
            </div>
          </div>
        </section>
        )}

        {/* Section 3: Sports & Hourly Pricing */}
        {currentStep === 3 && (
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-black text-zinc-900 dark:text-white">
            3. Sports &amp; Hourly Pricing
          </h2>

          <div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-2">
              Available Sports *
            </p>
            <div className="flex flex-wrap gap-2.5">
              {SPORTS_OPTIONS.map((opt) => {
                const selected = availableSports.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleSport(opt.value)}
                    className={`min-h-[44px] px-4 py-2 rounded-2xl text-sm font-bold border transition-colors inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                      selected
                        ? "bg-[#d9f99d] border-lime-500 text-zinc-950"
                        : "bg-zinc-50 dark:bg-zinc-950 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200"
                    }`}
                  >
                    {selected && <Check className="w-4 h-4" />}
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {errors.availableSports && (
              <p
                role="alert"
                className="mt-1.5 text-xs font-bold text-red-700 dark:text-red-300"
              >
                {errors.availableSports}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

            {availableSports.includes("FOOTBALL") && (
              <div>
                <label
                  htmlFor="price-football"
                  className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
                >
                  Football Price / hr (₹)
                </label>
                <input
                  id="price-football"
                  type="number"
                  min={0}
                  value={priceFootball}
                  onChange={(e) => setPriceFootball(Number(e.target.value) || 0)}
                  className="w-full min-h-[44px] rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                />
              </div>
            )}

            {availableSports.includes("CRICKET") && (
              <div>
                <label
                  htmlFor="price-cricket"
                  className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
                >
                  Cricket Price / hr (₹)
                </label>
                <input
                  id="price-cricket"
                  type="number"
                  min={0}
                  value={priceCricket}
                  onChange={(e) => setPriceCricket(Number(e.target.value) || 0)}
                  className="w-full min-h-[44px] rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                />
              </div>
            )}

            {availableSports.includes("BADMINTON") && (
              <div>
                <label
                  htmlFor="price-badminton"
                  className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
                >
                  Badminton Price / hr (₹)
                </label>
                <input
                  id="price-badminton"
                  type="number"
                  min={0}
                  value={priceBadminton}
                  onChange={(e) => setPriceBadminton(Number(e.target.value) || 0)}
                  className="w-full min-h-[44px] rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                />
              </div>
            )}
          </div>

          {errors.pricing && (
            <p
              role="alert"
              className="text-xs font-bold text-red-700 dark:text-red-300"
            >
              {errors.pricing}
            </p>
          )}
        </section>
        )}

        {/* Section 4: Facilities & Turf Photos */}
        {currentStep === 4 && (
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-5">
          <h2 className="text-lg font-black text-zinc-900 dark:text-white">
            4. Facilities &amp; Turf Photos
          </h2>

          <div className="space-y-3">
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
              Available Facilities
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESET_FACILITIES.map((item) => {
                const active = facilities.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleFacility(item)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                      active
                        ? "bg-[#d9f99d] border-lime-500 text-zinc-950"
                        : "bg-zinc-50 dark:bg-zinc-950 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>

            {facilities.filter(
              (item) =>
                !PRESET_FACILITIES.includes(
                  item as (typeof PRESET_FACILITIES)[number],
                ),
            ).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {facilities
                  .filter(
                    (item) =>
                      !PRESET_FACILITIES.includes(
                        item as (typeof PRESET_FACILITIES)[number],
                      ),
                  )
                  .map((custom) => (
                    <span
                      key={custom}
                      className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200"
                    >
                      {custom}
                      <button
                        type="button"
                        onClick={() => toggleFacility(custom)}
                        aria-label={`Remove ${custom}`}
                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
              </div>
            )}

            <div className="flex gap-2">
              <label htmlFor="custom-facility" className="sr-only">
                Add custom facility
              </label>
              <input
                id="custom-facility"
                type="text"
                value={customFacility}
                onChange={(e) => setCustomFacility(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomFacility();
                  }
                }}
                placeholder="Add another facility (e.g. Cafeteria)"
                className="flex-1 min-h-[44px] rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2 text-sm text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              />
              <button
                type="button"
                onClick={handleAddCustomFacility}
                className="min-h-[44px] px-4 py-2 rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white font-bold text-xs inline-flex items-center gap-1.5 hover:bg-zinc-200 dark:hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                  Turf Photos (1–8 images) *
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-300">
                  JPEG, PNG, or WebP up to 5 MB each.
                </p>
              </div>
              <input
                ref={imageInputRef}
                id="turf-images-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                aria-label="Upload turf photos"
                onChange={handleImageFilesSelected}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={uploadingImages || images.length >= 8}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 font-bold text-xs hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              >
                {uploadingImages ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ImagePlus className="w-4 h-4" />
                )}
                {uploadingImages ? "Uploading..." : "Upload Turf Photos"}
              </button>
            </div>

            {(imageError || errors.images) && (
              <p
                role="alert"
                className="text-xs font-bold text-red-700 dark:text-red-300"
              >
                {imageError || errors.images}
              </p>
            )}

            {images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {images.map((imgUrl, index) => (
                  <div
                    key={`${imgUrl}-${index}`}
                    className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950"
                  >
                    <Image
                      src={imgUrl}
                      alt={`Uploaded turf photo ${index + 1}`}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setImages((prev) => prev.filter((_, i) => i !== index))
                      }
                      aria-label={`Remove turf image ${index + 1}`}
                      className="absolute top-1.5 right-1.5 min-w-[44px] min-h-[44px] rounded-xl bg-black/75 text-white inline-flex items-center justify-center hover:bg-red-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
        )}

        {/* Section 5: Operating Hours & Timezone */}
        {currentStep === 5 && (
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-black text-zinc-900 dark:text-white">
            5. Operating Hours &amp; Timezone
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <HourSelect
              id="open-hour"
              label="Opening Hour"
              value={openHour}
              options={Array.from({ length: 24 }, (_, hour) => ({
                value: hour,
                label: `${String(hour).padStart(2, "0")}:00`,
              }))}
              onChange={(nextOpen) => {
                setOpenHour(nextOpen);
                if (closeHour <= nextOpen) {
                  setCloseHour(Math.min(24, nextOpen + 1));
                }
              }}
            />

            <HourSelect
              id="close-hour"
              label="Closing Hour"
              value={Math.min(24, closeHour)}
              options={Array.from({ length: 24 - openHour }, (_, idx) => {
                const hour = openHour + idx + 1;
                return {
                  value: hour,
                  label:
                    hour === 24
                      ? "00:00 (Midnight)"
                      : `${String(hour).padStart(2, "0")}:00`,
                };
              })}
              onChange={(val) => setCloseHour(val)}
            />

            <div>
              <label
                htmlFor="turf-timezone"
                className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
              >
                Timezone
              </label>
              <select
                id="turf-timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {errors.operatingHours && (
            <p
              role="alert"
              className="text-xs font-bold text-red-700 dark:text-red-300"
            >
              {errors.operatingHours}
            </p>
          )}
        </section>
        )}

        {/* Section 6: Admin Contact (Google Email + Phone) */}
        {currentStep === 6 && (
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-black text-zinc-900 dark:text-white">
            6. Admin Contact
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
              >
                Admin Email (Google ID)
              </label>
              <input
                id="admin-email"
                type="email"
                readOnly
                value={effectiveAdminEmail}
                placeholder="Sign in with Google above"
                aria-invalid={Boolean(errors.adminEmail)}
                className="w-full min-h-[44px] rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-800/70 px-3.5 py-2.5 text-sm text-zinc-700 dark:text-zinc-300 cursor-not-allowed focus-visible:outline-none"
              />
              {errors.adminEmail && (
                <p
                  role="alert"
                  className="mt-1 text-xs font-bold text-red-700 dark:text-red-300"
                >
                  {errors.adminEmail}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-phone"
                className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
              >
                Admin / WhatsApp Phone (10 digits) *
              </label>
              <input
                id="admin-phone"
                type="tel"
                inputMode="numeric"
                required
                value={effectiveAdminPhone}
                onChange={(e) =>
                  setAdminPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                }
                placeholder="9876543210"
                aria-invalid={Boolean(errors.adminPhone)}
                className="w-full min-h-[44px] rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              />
              {errors.adminPhone && (
                <p
                  role="alert"
                  className="mt-1 text-xs font-bold text-red-700 dark:text-red-300"
                >
                  {errors.adminPhone}
                </p>
              )}
            </div>
          </div>
        </section>
        )}

        {/* Section 7: Customer UPI & Payment QR Setup */}
        {currentStep === 7 && (
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-black text-zinc-900 dark:text-white">
            7. Customer UPI &amp; QR Setup
          </h2>

          <div>
            <label
              htmlFor="upi-id"
              className="block text-sm font-bold text-zinc-800 dark:text-zinc-200 mb-1.5"
            >
              Customer Booking UPI ID *
            </label>
            <input
              id="upi-id"
              type="text"
              required
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="greenarena@okaxis"
              aria-invalid={Boolean(errors.upiId)}
              className="w-full min-h-[44px] rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm font-mono text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            />
            {errors.upiId && (
              <p
                role="alert"
                className="mt-1 text-xs font-bold text-red-700 dark:text-red-300"
              >
                {errors.upiId}
              </p>
            )}
          </div>

          <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-2">
                <QrCode className="w-4 h-4 text-lime-600 dark:text-lime-400" />
                Booking QR Code (Optional)
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-300">
                Upload your UPI QR image, or players will see a QR generated
                from your UPI ID.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <input
                  ref={qrInputRef}
                  id="qr-upload-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Upload booking QR code"
                  onChange={handleQrFileSelected}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => qrInputRef.current?.click()}
                  disabled={uploadingQr}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-white font-bold text-xs hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                >
                  {uploadingQr ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  {qrImageUrl ? "Replace QR Image" : "Upload QR Image"}
                </button>
                {qrImageUrl && (
                  <button
                    type="button"
                    onClick={() => setQrImageUrl("")}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 font-bold text-xs hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove QR
                  </button>
                )}
              </div>
              {qrError && (
                <p
                  role="alert"
                  className="text-xs font-bold text-red-700 dark:text-red-300"
                >
                  {qrError}
                </p>
              )}
            </div>

            {(qrImageUrl || generatedUpiPreviewUrl) && (
              <div className="w-28 h-28 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white p-2 shrink-0 flex items-center justify-center overflow-hidden">
                <div className="relative w-full h-full">
                  <Image
                    src={qrImageUrl || generatedUpiPreviewUrl}
                    alt={
                      qrImageUrl
                        ? "Uploaded booking QR code"
                        : "Generated UPI QR preview"
                    }
                    fill
                    unoptimized
                    className="object-contain rounded-lg"
                  />
                </div>
              </div>
            )}
          </div>
        </section>
        )}

        {currentStep === 7 && (
          <p className="text-xs text-zinc-600 dark:text-zinc-300">
            Your turf saves in <strong>unpublished</strong> draft state first.
            Activate your monthly subscription from the Turf Admin dashboard to
            accept public bookings.
          </p>
        )}

        <div className="flex items-center justify-between gap-3 pt-2">
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={handlePrevStep}
              disabled={submitting}
              className="min-h-[44px] px-5 py-3 rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white font-bold text-sm transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          ) : (
            <span />
          )}

          {currentStep < 7 ? (
            <button
              type="button"
              onClick={handleNextStep}
              disabled={uploadingImages || uploadingQr}
              className="min-h-[44px] shrink-0 px-7 py-3 rounded-2xl bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 font-black text-sm shadow-sm transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ml-auto"
            >
              Next
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting || uploadingImages || uploadingQr}
              className="min-h-[44px] shrink-0 px-7 py-3 rounded-2xl bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 font-black text-sm shadow-sm transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ml-auto"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? "Creating Turf..." : "Create Turf Draft"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
