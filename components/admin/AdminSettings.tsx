"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  QrCode,
  Save,
  ShieldAlert,
  Trash2,
  Upload,
} from "lucide-react";
import NumericInput from "@/components/NumericInput";
import UpiConfirmModal from "@/components/admin/UpiConfirmModal";
import { uploadImageFile } from "@/services/onboardingService";
import {
  updateTurfSettings,
  type SerializedTurf,
  type UpdateTurfSettingsPatch,
} from "@/services/settingsService";
import type { SportType } from "@/types/firebase";

interface AdminSettingsProps {
  turf: SerializedTurf;
  canManageSettings: boolean;
  canManageQrUpi: boolean;
  onSaved: (updatedTurf: SerializedTurf) => void;
}

const SPORTS_OPTIONS: { value: SportType; label: string }[] = [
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

/**
 * Multi-tenant Turf Settings editor.
 * - Displays immutable `slug` (`/t/${turf.slug}`) as read-only.
 * - Gates profile/hours/pricing/photos behind `canManageSettings`.
 * - Gates UPI ID, QR code image, and advance payment behind `canManageQrUpi`.
 * - Never sends `paymentConfig` in `updateTurfSettings` patch when `!canManageQrUpi`.
 * - Uses authenticated `POST /api/upload` (`uploadImageFile`) for all image uploads
 *   (zero base64 strings stored in Firestore).
 */
export default function AdminSettings({
  turf,
  canManageSettings,
  canManageQrUpi,
  onSaved,
}: AdminSettingsProps) {
  // Profile & operations state
  const [name, setName] = useState(turf.name);
  const [address, setAddress] = useState(turf.location?.address ?? "");
  const [city, setCity] = useState(turf.location?.city ?? "");
  const [stateName, setStateName] = useState(turf.location?.state ?? "");
  const [postalCode, setPostalCode] = useState(turf.location?.postalCode ?? "");
  const [availableSports, setAvailableSports] = useState<SportType[]>(
    turf.availableSports ?? ["FOOTBALL"],
  );
  const [facilitiesText, setFacilitiesText] = useState(
    (turf.facilities ?? []).join(", "),
  );
  const [images, setImages] = useState<string[]>(turf.images ?? []);
  const [adminEmail, setAdminEmail] = useState(turf.adminDetails?.email ?? "");
  const [adminPhone, setAdminPhone] = useState(turf.adminDetails?.phone ?? "");
  const [openHour, setOpenHour] = useState(turf.operatingHours?.openHour ?? 6);
  const [closeHour, setCloseHour] = useState(
    Math.min(24, turf.operatingHours?.closeHour ?? 24),
  );
  const [timezone, setTimezone] = useState(turf.timezone || "Asia/Kolkata");
  const [priceFootball, setPriceFootball] = useState(
    turf.pricingDefaults?.football ?? 400,
  );
  const [priceCricket, setPriceCricket] = useState(
    turf.pricingDefaults?.cricket ?? 400,
  );
  const [priceBadminton, setPriceBadminton] = useState(
    turf.pricingDefaults?.badminton ?? 300,
  );

  // Payment config state (only edited/sent when canManageQrUpi)
  const [upiId, setUpiId] = useState(turf.paymentConfig?.upiId ?? "");
  const [initialUpiId, setInitialUpiId] = useState(
    turf.paymentConfig?.upiId ?? "",
  );
  const [advancePayment, setAdvancePayment] = useState(
    turf.paymentConfig?.advancePaymentAmount ?? 70,
  );
  const [qrImageUrl, setQrImageUrl] = useState(
    turf.paymentConfig?.qrImageUrl ?? "",
  );

  const [uploadingQr, setUploadingQr] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isUpiConfirmOpen, setIsUpiConfirmOpen] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const qrInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const handleCopySlug = async () => {
    try {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      await navigator.clipboard.writeText(`${origin}/t/${turf.slug}`);
      setCopiedSlug(true);
      setTimeout(() => setCopiedSlug(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleGalleryUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file || !canManageSettings) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const { url } = await uploadImageFile(file, "turf_images");
      setImages((prev) => [...prev, url].slice(0, 8));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload turf image.",
      );
    } finally {
      setUploadingPhoto(false);
      if (galleryInputRef.current) galleryInputRef.current.value = "";
    }
  };

  const handleQrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canManageQrUpi) return;
    setUploadingQr(true);
    setError(null);
    try {
      const { url } = await uploadImageFile(file, "turf_qr");
      setQrImageUrl(url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload QR image.",
      );
    } finally {
      setUploadingQr(false);
      if (qrInputRef.current) qrInputRef.current.value = "";
    }
  };

  const toggleSport = (sport: SportType) => {
    setAvailableSports((prev) =>
      prev.includes(sport) ? prev.filter((s) => s !== sport) : [...prev, sport],
    );
  };

  const performSave = async () => {
    setError(null);
    setSuccessMsg(null);

    const patch: UpdateTurfSettingsPatch = {};

    if (canManageSettings) {
      if (name.trim().length < 3) {
        setError("Turf name must be at least 3 characters.");
        return;
      }
      if (address.trim().length < 3 || city.trim().length < 2) {
        setError("Address and city are required.");
        return;
      }
      if (availableSports.length === 0) {
        setError("Select at least one sport.");
        return;
      }
      if (images.length === 0) {
        setError("At least one turf image is required.");
        return;
      }
      if (closeHour <= openHour) {
        setError("Closing hour must be after opening hour.");
        return;
      }

      const facilities = facilitiesText
        .split(",")
        .map((f) => f.trim())
        .filter(Boolean)
        .slice(0, 20);

      patch.name = name.trim();
      patch.location = {
        address: address.trim(),
        city: city.trim(),
        ...(stateName.trim() ? { state: stateName.trim() } : {}),
        ...(postalCode.trim() ? { postalCode: postalCode.trim() } : {}),
        ...(turf.location?.country ? { country: turf.location.country } : {}),
        ...(turf.location?.lat !== undefined ? { lat: turf.location.lat } : {}),
        ...(turf.location?.lng !== undefined ? { lng: turf.location.lng } : {}),
        source: turf.location?.source ?? "manual",
      };
      patch.availableSports = availableSports;
      patch.facilities = facilities;
      patch.images = images;
      patch.adminDetails = {
        email: adminEmail.trim().toLowerCase(),
        phone: adminPhone.trim(),
      };
      patch.operatingHours = { openHour, closeHour };
      patch.timezone = timezone;
      patch.pricingDefaults = {
        football: priceFootball,
        cricket: priceCricket,
        badminton: priceBadminton,
      };
    }

    // Strictly omit `paymentConfig` whenever `!canManageQrUpi`!
    if (canManageQrUpi) {
      patch.paymentConfig = {
        upiId: upiId.trim(),
        advancePaymentAmount: advancePayment,
        qrImageUrl: qrImageUrl.trim(),
      };
    }

    if (Object.keys(patch).length === 0) {
      setError("You do not have permission to update settings.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateTurfSettings(turf.id, patch);
      if (canManageQrUpi) {
        setInitialUpiId(upiId.trim());
      }
      setIsUpiConfirmOpen(false);
      setSuccessMsg("Settings saved successfully.");
      onSaved(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save turf settings.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      canManageQrUpi &&
      upiId.trim() &&
      upiId.trim() !== initialUpiId.trim()
    ) {
      setIsUpiConfirmOpen(true);
      return;
    }
    await performSave();
  };

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar pt-6 pb-24 lg:pb-10 px-4 sm:px-6 space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white leading-tight">
          Turf Settings
        </h2>
        <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 mt-1">
          Manage venue profile, operating hours, default pricing, and UPI/QR
          collection
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center gap-2.5 text-xs font-bold text-red-800 dark:text-red-200"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-lime-50 dark:bg-lime-900/20 border border-lime-300 dark:border-lime-800 flex items-center gap-2.5 text-xs font-bold text-lime-900 dark:text-lime-200"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleSaveClick(e)} className="space-y-6">
        {/* Immutable Public Slug Card */}
        <section
          aria-labelledby="settings-slug-heading"
          className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-6 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-3"
        >
          <h3
            id="settings-slug-heading"
            className="text-xs font-black uppercase tracking-wider text-zinc-700 dark:text-zinc-300"
          >
            Public Booking Slug (Immutable)
          </h3>
          <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-50 dark:bg-zinc-800/50 px-4 py-3 rounded-2xl border border-zinc-200 dark:border-zinc-700">
            <div className="min-w-0">
              <label htmlFor="readonly-turf-slug" className="sr-only">
                Public turf slug
              </label>
              <input
                id="readonly-turf-slug"
                type="text"
                readOnly
                value={`/t/${turf.slug}`}
                className="bg-transparent font-mono text-sm font-black text-zinc-900 dark:text-white outline-none w-full"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleCopySlug()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-black text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5"
            >
              {copiedSlug ? (
                <>
                  <Check className="w-4 h-4 text-lime-700" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* Venue Profile & Operations (canManageSettings) */}
        <section
          aria-labelledby="settings-profile-heading"
          className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3
              id="settings-profile-heading"
              className="text-base font-black text-zinc-900 dark:text-white"
            >
              Venue Profile, Hours &amp; Pricing
            </h3>
          </div>

          {!canManageSettings ? (
            <div
              role="note"
              className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs font-bold text-amber-900 dark:text-amber-200"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Editing venue profile, hours, and pricing requires Manage
                Settings permission.
              </span>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="settings-turf-name"
                    className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Turf Name *
                  </label>
                  <input
                    id="settings-turf-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="settings-timezone"
                    className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Timezone
                  </label>
                  <select
                    id="settings-timezone"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="settings-address"
                    className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Street Address *
                  </label>
                  <input
                    id="settings-address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="settings-city"
                      className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      City *
                    </label>
                    <input
                      id="settings-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="settings-state"
                      className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      State
                    </label>
                    <input
                      id="settings-state"
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="settings-postal-code"
                      className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Postal Code
                    </label>
                    <input
                      id="settings-postal-code"
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="settings-admin-email"
                    className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Contact Email *
                  </label>
                  <input
                    id="settings-admin-email"
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="settings-admin-phone"
                    className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    WhatsApp Phone (10 digits) *
                  </label>
                  <input
                    id="settings-admin-phone"
                    type="tel"
                    inputMode="numeric"
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                  />
                </div>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Available Sports
                </legend>
                <div className="flex flex-wrap gap-2">
                  {SPORTS_OPTIONS.map((sp) => {
                    const active = availableSports.includes(sp.value);
                    return (
                      <button
                        key={sp.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleSport(sp.value)}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                          active
                            ? "bg-[#d9f99d] border-lime-500 text-zinc-950"
                            : "bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        {sp.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <label
                  htmlFor="settings-facilities"
                  className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                >
                  Facilities (comma-separated)
                </label>
                <input
                  id="settings-facilities"
                  type="text"
                  value={facilitiesText}
                  onChange={(e) => setFacilitiesText(e.target.value)}
                  placeholder="Floodlights, Parking, Drinking Water"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                />
              </div>

              {/* Operating Hours */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="settings-open-hour"
                    className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Opening Hour
                  </label>
                  <select
                    id="settings-open-hour"
                    value={openHour}
                    onChange={(e) => {
                      const nextOpen = Number(e.target.value);
                      setOpenHour(nextOpen);
                      if (closeHour <= nextOpen) {
                        setCloseHour(Math.min(24, nextOpen + 1));
                      }
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, "0")}:00
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="settings-close-hour"
                    className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Closing Hour
                  </label>
                  <select
                    id="settings-close-hour"
                    value={closeHour}
                    onChange={(e) => setCloseHour(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                  >
                    {Array.from({ length: 24 - openHour }, (_, i) => {
                      const h = openHour + i + 1;
                      return (
                        <option key={h} value={h}>
                          {h === 24
                            ? "00:00 (Midnight)"
                            : `${String(h).padStart(2, "0")}:00`}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Default Hourly Pricing */}
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-700">
                  <label
                    htmlFor="settings-price-football"
                    className="block text-[11px] font-black uppercase text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Football Default (₹/hr)
                  </label>
                  <NumericInput
                    id="settings-price-football"
                    value={priceFootball}
                    onChange={setPriceFootball}
                    className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-base"
                  />
                </div>
                <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-700">
                  <label
                    htmlFor="settings-price-cricket"
                    className="block text-[11px] font-black uppercase text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Cricket Default (₹/hr)
                  </label>
                  <NumericInput
                    id="settings-price-cricket"
                    value={priceCricket}
                    onChange={setPriceCricket}
                    className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-base"
                  />
                </div>
                <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-700">
                  <label
                    htmlFor="settings-price-badminton"
                    className="block text-[11px] font-black uppercase text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Badminton Default (₹/hr)
                  </label>
                  <NumericInput
                    id="settings-price-badminton"
                    value={priceBadminton}
                    onChange={setPriceBadminton}
                    className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-base"
                  />
                </div>
              </div>

              {/* Turf Gallery Images (via /api/upload) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                    Turf Photos ({images.length}/8)
                  </span>
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => void handleGalleryUpload(e)}
                  />
                  <button
                    type="button"
                    disabled={uploadingPhoto || images.length >= 8}
                    onClick={() => galleryInputRef.current?.click()}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-black text-zinc-900 dark:text-white inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    {uploadingPhoto ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ImagePlus className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>Add Turf Photo</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {images.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative aspect-video rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`${turf.name} photo ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      {images.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove turf photo ${idx + 1}`}
                          onClick={() =>
                            setImages((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="absolute top-1.5 right-1.5 min-w-[44px] min-h-[44px] rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Payment & QR/UPI Settings (canManageQrUpi) */}
        <section
          aria-labelledby="settings-payment-heading"
          className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-5"
        >
          <h3
            id="settings-payment-heading"
            className="text-base font-black text-zinc-900 dark:text-white"
          >
            Customer UPI &amp; QR Collection
          </h3>

          {!canManageQrUpi ? (
            <div
              role="note"
              className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs font-bold text-amber-900 dark:text-amber-200"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                QR code and UPI configuration requires Manage QR &amp; UPI
                permission.
              </span>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-700">
                  <label
                    htmlFor="settings-upi-id"
                    className="block text-[11px] font-black uppercase text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    UPI ID *
                  </label>
                  <input
                    id="settings-upi-id"
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="turfname@okaxis"
                    className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
                  />
                </div>

                <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-700">
                  <label
                    htmlFor="settings-advance-amount"
                    className="block text-[11px] font-black uppercase text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Advance Booking Fee (₹)
                  </label>
                  <NumericInput
                    id="settings-advance-amount"
                    value={advancePayment}
                    onChange={setAdvancePayment}
                    className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-base"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-2">
                  Custom Payment QR Code (Optional)
                </p>
                <input
                  type="file"
                  ref={qrInputRef}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleQrFileChange(e)}
                />
                <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl p-4 border border-zinc-200 dark:border-zinc-700 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {qrImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={qrImageUrl}
                        alt="Uploaded payment QR code"
                        className="w-14 h-14 rounded-xl object-contain bg-white p-1 border border-zinc-200 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center shrink-0">
                        <QrCode className="w-6 h-6 text-zinc-600 dark:text-zinc-300" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-black text-zinc-900 dark:text-white truncate">
                        {qrImageUrl ? "Custom QR Uploaded" : "No Custom QR"}
                      </p>
                      <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                        {qrImageUrl
                          ? "Shown to customers during slot checkout"
                          : "Upload your GPay / PhonePe / Paytm QR"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={uploadingQr}
                      onClick={() => qrInputRef.current?.click()}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-black text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {uploadingQr ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>{qrImageUrl ? "Change QR" : "Upload QR"}</span>
                    </button>

                    {qrImageUrl && (
                      <button
                        type="button"
                        onClick={() => setQrImageUrl("")}
                        aria-label="Remove custom QR code"
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {(canManageSettings || canManageQrUpi) && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || uploadingPhoto || uploadingQr}
              className="w-full sm:w-auto min-h-[48px] px-10 bg-[#d9f99d] hover:bg-lime-300 rounded-2xl inline-flex items-center justify-center gap-2.5 shadow-md active:scale-[0.98] transition-all disabled:opacity-50 text-xs font-black uppercase text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{saving ? "Saving..." : "Save Settings"}</span>
            </button>
          </div>
        )}
      </form>

      {isUpiConfirmOpen && canManageQrUpi && (
        <UpiConfirmModal
          upiId={upiId}
          saving={saving}
          onConfirmSave={performSave}
          onCancel={() => setIsUpiConfirmOpen(false)}
        />
      )}
    </div>
  );
}
