"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Link2,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  QrCode,
  Save,
  Share2,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import HourSelect from "@/components/HourSelect";
import SubAdminManager from "@/components/admin/SubAdminManager";
import UpiConfirmModal from "@/components/admin/UpiConfirmModal";
import { reverseGeocode, uploadImageFile } from "@/services/onboardingService";
import {
  updateTurfSettings,
  type SerializedTurf,
  type UpdateTurfSettingsPatch,
} from "@/services/settingsService";

interface AdminSettingsProps {
  turf: SerializedTurf;
  canManageSettings: boolean;
  canManageQrUpi: boolean;
  canManageSubAdmins?: boolean;
  resetTrigger?: number;
  onSaved: (updatedTurf: SerializedTurf) => void;
}

type SettingsSection =
  | "url"
  | "location"
  | "facilities"
  | "hours"
  | "payment"
  | "team";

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
  canManageSubAdmins = false,
  resetTrigger = 0,
  onSaved,
}: AdminSettingsProps) {
  // Profile & operations state
  const [name, setName] = useState(turf.name);
  const [address, setAddress] = useState(turf.location?.address ?? "");
  const [city, setCity] = useState(turf.location?.city ?? "");
  const [stateName, setStateName] = useState(turf.location?.state ?? "");
  const [postalCode, setPostalCode] = useState(turf.location?.postalCode ?? "");
  const [country, setCountry] = useState(turf.location?.country ?? "");
  const [lat, setLat] = useState<number | undefined>(turf.location?.lat);
  const [lng, setLng] = useState<number | undefined>(turf.location?.lng);
  const [locationSource, setLocationSource] = useState<"geolocation" | "manual">(
    turf.location?.source === "geolocation" ? "geolocation" : "manual",
  );
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [locationFeedback, setLocationFeedback] = useState<string | null>(null);

  const [facilities, setFacilities] = useState<string[]>(
    (turf.facilities ?? []).map((f) => f.trim()).filter(Boolean),
  );
  const [facilityInput, setFacilityInput] = useState("");
  const [openHour, setOpenHour] = useState(turf.operatingHours?.openHour ?? 6);
  const [closeHour, setCloseHour] = useState(
    Math.min(24, turf.operatingHours?.closeHour ?? 24),
  );
  const [timezone, setTimezone] = useState(turf.timezone || "Asia/Kolkata");

  // Payment config state (only edited/sent when canManageQrUpi)
  const [upiId, setUpiId] = useState(turf.paymentConfig?.upiId ?? "");
  const [initialUpiId, setInitialUpiId] = useState(
    turf.paymentConfig?.upiId ?? "",
  );
  const [qrImageUrl, setQrImageUrl] = useState(
    turf.paymentConfig?.qrImageUrl ?? "",
  );

  const [uploadingQr, setUploadingQr] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isUpiConfirmOpen, setIsUpiConfirmOpen] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);
  const [sharedLink, setSharedLink] = useState(false);
  const [activeSection, setActiveSection] = useState<SettingsSection | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const qrInputRef = useRef<HTMLInputElement>(null);
  const pushedHistoryRef = useRef(false);

  const openSection = useCallback((section: SettingsSection) => {
    setError(null);
    setSuccessMsg(null);
    if (typeof window !== "undefined") {
      window.history.pushState(
        { ...(window.history.state ?? {}), adminSettingsSection: section },
        "",
      );
      pushedHistoryRef.current = true;
    }
    setActiveSection(section);
  }, []);

  const closeSection = useCallback(() => {
    if (pushedHistoryRef.current && typeof window !== "undefined") {
      pushedHistoryRef.current = false;
      window.history.back();
      return;
    }
    setActiveSection(null);
    setError(null);
    setSuccessMsg(null);
  }, []);

  useEffect(() => {
    if (activeSection === null || typeof window === "undefined") return;
    const handlePopState = () => {
      pushedHistoryRef.current = false;
      setActiveSection(null);
      setError(null);
      setSuccessMsg(null);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [activeSection]);

  useEffect(() => {
    if (resetTrigger > 0 && activeSection !== null) {
      closeSection();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetTrigger]);

  const mergeFacilities = (current: string[], raw: string): string[] => {
    const incoming = raw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    if (incoming.length === 0) return current;
    const seen = new Set(current.map((item) => item.toLowerCase()));
    const next = [...current];
    for (const item of incoming) {
      const key = item.toLowerCase();
      if (!seen.has(key) && next.length < 20) {
        seen.add(key);
        next.push(item);
      }
    }
    return next;
  };

  const handleAddFacilities = () => {
    if (!facilityInput.trim()) return;
    setFacilities((prev) => mergeFacilities(prev, facilityInput));
    setFacilityInput("");
  };

  const handleFacilityInputChange = (val: string) => {
    if (val.includes(",")) {
      const parts = val.split(",");
      const trailing = parts.pop() ?? "";
      const ready = parts.join(",");
      if (ready.trim()) {
        setFacilities((prev) => mergeFacilities(prev, ready));
      }
      setFacilityInput(trailing.trimStart());
    } else {
      setFacilityInput(val);
    }
  };

  const handleRemoveFacility = (index: number) => {
    setFacilities((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleDetectLocation = useCallback(() => {
    setLocationFeedback(null);
    setError(null);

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
            "Location fetched. Review the fields below and click Save Settings.",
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
            "Location permission was denied. Please enter your turf address manually.",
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

  const getFullBookingUrl = () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    return origin ? `${origin}/t/${turf.slug}` : `/t/${turf.slug}`;
  };

  const fullBookingUrl = getFullBookingUrl();
  const bookingQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=512x512&margin=16&data=${encodeURIComponent(fullBookingUrl)}`;

  const handleCopySlug = async () => {
    try {
      await navigator.clipboard.writeText(fullBookingUrl);
      setCopiedSlug(true);
      setTimeout(() => setCopiedSlug(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const createBookingQrBlob = async (): Promise<Blob> => {
    const res = await fetch(bookingQrUrl);
    if (!res.ok) throw new Error("Failed to fetch QR image");
    const rawBlob = await res.blob();

    try {
      const bitmap = await createImageBitmap(rawBlob);
      const canvas = document.createElement("canvas");
      const width = 640;
      const height = 760;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return rawBlob;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = "#18181b";
      ctx.font = "bold 28px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(turf.name || "Turf Booking", width / 2, 64, width - 64);

      ctx.fillStyle = "#52525b";
      ctx.font = "600 18px system-ui, -apple-system, sans-serif";
      ctx.fillText("Scan to book slots directly", width / 2, 98, width - 64);

      const qrSize = 480;
      ctx.drawImage(bitmap, (width - qrSize) / 2, 130, qrSize, qrSize);

      ctx.fillStyle = "#18181b";
      ctx.font = "bold 18px monospace";
      ctx.fillText(fullBookingUrl, width / 2, 675, width - 64);

      const cardBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png"),
      );
      return cardBlob ?? rawBlob;
    } catch {
      return rawBlob;
    }
  };

  const handleDownloadBookingQr = async () => {
    setDownloadingQr(true);
    setError(null);
    try {
      const blob = await createBookingQrBlob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `${turf.slug}-booking-qr.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(bookingQrUrl, "_blank", "noopener,noreferrer");
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleShareBookingUrl = async () => {
    setError(null);
    const shareTitle = turf.name ? `${turf.name} — Book Slots` : "Book Turf Slots";
    const shareText = `Scan or open this link to book slots at ${turf.name}:`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        const blob = await createBookingQrBlob();
        const file = new File([blob], `${turf.slug}-booking-qr.png`, {
          type: "image/png",
        });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            url: fullBookingUrl,
            files: [file],
          });
          return;
        }
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: fullBookingUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(fullBookingUrl);
      setSharedLink(true);
      setTimeout(() => setSharedLink(false), 2000);
    } catch {
      setError("Could not share or copy booking link.");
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
      if (closeHour <= openHour) {
        setError("Closing hour must be after opening hour.");
        return;
      }

      const nextFacilities = mergeFacilities(facilities, facilityInput);
      if (facilityInput.trim()) {
        setFacilities(nextFacilities);
        setFacilityInput("");
      }

      patch.name = name.trim();
      patch.location = {
        address: address.trim(),
        city: city.trim(),
        ...(stateName.trim() ? { state: stateName.trim() } : {}),
        ...(postalCode.trim() ? { postalCode: postalCode.trim() } : {}),
        ...(country.trim() ? { country: country.trim() } : {}),
        ...(lat !== undefined ? { lat } : {}),
        ...(lng !== undefined ? { lng } : {}),
        source: locationSource,
      };
      patch.facilities = nextFacilities;
      patch.operatingHours = { openHour, closeHour };
      patch.timezone = timezone;
    }

    // Strictly omit `paymentConfig` whenever `!canManageQrUpi`!
    if (canManageQrUpi) {
      patch.paymentConfig = {
        upiId: upiId.trim(),
        advancePaymentAmount: turf.paymentConfig?.advancePaymentAmount ?? 0,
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

  const closeHourLabel =
    closeHour >= 24 ? "00:00" : `${String(closeHour).padStart(2, "0")}:00`;
  const hoursSummary = `${String(openHour).padStart(2, "0")}:00 – ${closeHourLabel} • ${timezone}`;

  const menuGroups: {
    heading: string;
    items: {
      id: SettingsSection;
      title: string;
      subtitle: string;
      icon: typeof Link2;
    }[];
  }[] = [
    {
      heading: "Venue & Setup",
      items: [
        {
          id: "url",
          title: "Booking URL & Turf Name",
          subtitle: `${name || turf.name} • /t/${turf.slug}`,
          icon: Link2,
        },
        {
          id: "location",
          title: "Location",
          subtitle:
            [city, stateName].filter(Boolean).join(", ") ||
            address ||
            "Fetch or enter venue address",
          icon: MapPin,
        },
        {
          id: "facilities",
          title: "Facilities",
          subtitle:
            facilities.length > 0
              ? facilities.join(", ")
              : "Add amenities like Floodlights, Parking",
          icon: Sparkles,
        },
        {
          id: "hours",
          title: "Operating Hours & Timezone",
          subtitle: hoursSummary,
          icon: Clock,
        },
      ],
    },
    {
      heading: "Payments",
      items: [
        {
          id: "payment",
          title: "UPI & Payment QR",
          subtitle: upiId || "Configure UPI ID & QR code",
          icon: QrCode,
        },
      ],
    },
    ...(canManageSubAdmins
      ? [
          {
            heading: "Team",
            items: [
              {
                id: "team" as const,
                title: "Sub-Admins & Team",
                subtitle: "Invite staff & manage team access",
                icon: Users,
              },
            ],
          },
        ]
      : []),
  ];

  const sectionTitles: Record<SettingsSection, string> = {
    url: "Booking URL & Turf Name",
    location: "Location",
    facilities: "Facilities",
    hours: "Operating Hours & Timezone",
    payment: "UPI & Payment QR",
    team: "Sub-Admins & Team",
  };

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar pt-6 pb-24 lg:pb-10 px-4 sm:px-6 space-y-5 max-w-2xl mx-auto w-full">
      {activeSection === null ? (
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white leading-tight">
            Settings
          </h2>
          <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400 mt-1">
            Select a category to view or update
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={closeSection}
            aria-label="Back to settings"
            className="w-10 h-10 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <h2 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white truncate">
            {sectionTitles[activeSection]}
          </h2>
        </div>
      )}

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

      {activeSection === null ? (
        <div className="space-y-5">
          {menuGroups.map((group) => (
            <div key={group.heading} className="space-y-2">
              <p className="text-xs font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-1">
                {group.heading}
              </p>
              <div className="bg-white dark:bg-zinc-900 rounded-[24px] border border-zinc-200 dark:border-zinc-800 overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800 shadow-sm">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openSection(item.id)}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lime-600"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-800 dark:text-zinc-200 shrink-0">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-black text-zinc-900 dark:text-white truncate">
                            {item.title}
                          </p>
                          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        className="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : activeSection === "team" && canManageSubAdmins ? (
        <SubAdminManager turfId={turf.id} turfName={turf.name} embedded />
      ) : (
        <form onSubmit={(e) => void handleSaveClick(e)} className="space-y-6">
          {activeSection === "url" && (
            <section
              aria-labelledby="settings-slug-heading"
              className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-5"
            >
              <div className="text-center space-y-1">
                <h3
                  id="settings-slug-heading"
                  className="text-sm font-black uppercase tracking-wider text-zinc-900 dark:text-white"
                >
                  {turf.name} Booking QR
                </h3>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Customers can scan this QR code to open your booking page directly
                </p>
              </div>

              <div className="flex justify-center">
                <div className="bg-white p-4 rounded-3xl border border-zinc-200 shadow-sm inline-flex flex-col items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={bookingQrUrl}
                    alt={`QR code for ${fullBookingUrl}`}
                    className="w-52 h-52 sm:w-56 sm:h-56 object-contain rounded-xl"
                  />
                  <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500">
                    Scan to Book
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-50 dark:bg-zinc-800/50 px-4 py-3 rounded-2xl border border-zinc-200 dark:border-zinc-700">
                <div className="min-w-0 flex-1">
                  <span className="font-mono text-xs sm:text-sm font-black text-zinc-900 dark:text-white truncate select-none block">
                    /t/{turf.slug}
                  </span>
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

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={downloadingQr}
                  onClick={() => void handleDownloadBookingQr()}
                  className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 text-xs font-black inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  {downloadingQr ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{downloadingQr ? "Downloading..." : "Download QR"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleShareBookingUrl()}
                  className="min-h-[46px] px-4 py-2.5 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-black inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all"
                >
                  {sharedLink ? (
                    <>
                      <Check className="w-4 h-4 text-lime-400 dark:text-lime-700" aria-hidden="true" />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4" aria-hidden="true" />
                      <span>Share</span>
                    </>
                  )}
                </button>
              </div>

              {canManageSettings && (
                <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">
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
                    placeholder="Enter your turf name"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                  />
                </div>
              )}
            </section>
          )}

          {activeSection === "location" && (
            <section className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-4">
              {!canManageSettings ? (
                <div
                  role="note"
                  className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs font-bold text-amber-900 dark:text-amber-200"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Editing location requires Manage Settings permission.</span>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-50 dark:bg-zinc-800/50 px-4 py-3 rounded-2xl border border-zinc-200 dark:border-zinc-700">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-zinc-900 dark:text-white">
                        Detect Current Location
                      </p>
                      <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        Auto-fill address, city, state &amp; postal code via GPS
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDetectLocation}
                      disabled={detectingLocation}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-black inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity disabled:opacity-50 shrink-0"
                    >
                      {detectingLocation ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{detectingLocation ? "Fetching..." : "Fetch Now"}</span>
                    </button>
                  </div>

                  {locationFeedback && (
                    <p
                      role="status"
                      className="text-xs font-bold text-zinc-600 dark:text-zinc-300 px-1"
                    >
                      {locationFeedback}
                    </p>
                  )}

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
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                </div>
              )}
            </section>
          )}

          {activeSection === "facilities" && (
            <section className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-4">
              {!canManageSettings ? (
                <div
                  role="note"
                  className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs font-bold text-amber-900 dark:text-amber-200"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Editing facilities requires Manage Settings permission.</span>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="settings-facilities"
                      className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Add Facilities (type comma-separated or add one by one)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="settings-facilities"
                        type="text"
                        value={facilityInput}
                        onChange={(e) => handleFacilityInputChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddFacilities();
                          }
                        }}
                        placeholder="Floodlights, Parking, Drinking Water"
                        className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                      />
                      <button
                        type="button"
                        onClick={handleAddFacilities}
                        className="min-h-[44px] px-4 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-black inline-flex items-center gap-1.5 shrink-0"
                      >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>

                  {facilities.length === 0 ? (
                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      No facilities added yet. Type items separated by commas to create boxes below.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {facilities.map((facility, idx) => (
                        <div
                          key={`${facility}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700"
                        >
                          <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                            {facility}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveFacility(idx)}
                            aria-label={`Remove ${facility}`}
                            className="w-6 h-6 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center justify-center shrink-0 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {activeSection === "hours" && (
            <section className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-4">
              {!canManageSettings ? (
                <div
                  role="note"
                  className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center gap-2.5 text-xs font-bold text-amber-900 dark:text-amber-200"
                >
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Editing operating hours requires Manage Settings permission.</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <HourSelect
                    id="settings-open-hour"
                    label="Opening Hour"
                    value={openHour}
                    options={Array.from({ length: 24 }, (_, h) => ({
                      value: h,
                      label: `${String(h).padStart(2, "0")}:00`,
                    }))}
                    onChange={(nextOpen) => {
                      setOpenHour(nextOpen);
                      if (closeHour <= nextOpen) {
                        setCloseHour(Math.min(24, nextOpen + 1));
                      }
                    }}
                  />
                  <HourSelect
                    id="settings-close-hour"
                    label="Closing Hour"
                    value={Math.min(24, closeHour)}
                    options={Array.from({ length: 24 - openHour }, (_, i) => {
                      const h = openHour + i + 1;
                      return {
                        value: h,
                        label:
                          h === 24
                            ? "00:00 (Midnight)"
                            : `${String(h).padStart(2, "0")}:00`,
                      };
                    })}
                    onChange={(val) => setCloseHour(val)}
                  />
                  <HourSelect
                    id="settings-timezone"
                    label="Timezone"
                    value={timezone}
                    options={TIMEZONE_OPTIONS.map((tz) => ({
                      value: tz,
                      label: tz,
                    }))}
                    onChange={(val) => setTimezone(val)}
                  />
                </div>
              )}
            </section>
          )}

          {activeSection === "payment" && (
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
                          <div className="w-14 h-14 rounded-xl bg-white p-1 border border-zinc-200 shrink-0 overflow-hidden flex items-center justify-center">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={qrImageUrl}
                              alt="Uploaded payment QR code"
                              className="w-full h-full object-contain rounded-lg"
                            />
                          </div>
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
          )}

          {(activeSection === "url" ? canManageSettings : canManageSettings || canManageQrUpi) && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving || uploadingQr}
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
      )}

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
