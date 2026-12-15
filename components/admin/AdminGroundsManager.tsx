"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronRight,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Plus,
  Power,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import NumericInput from "@/components/NumericInput";
import type { HookCourt } from "@/hooks/useCourts";
import {
  createCourt,
  deleteCourt,
  updateCourt,
} from "@/services/courtService";
import { uploadImageFile } from "@/services/onboardingService";
import {
  updateTurfSettings,
  type SerializedTurf,
  type UpdateTurfSettingsPatch,
} from "@/services/settingsService";
import type { CourtType, SportType } from "@/types/firebase";

interface AdminGroundsManagerProps {
  turfId: string;
  turf?: SerializedTurf | null;
  courts: HookCourt[];
  loading?: boolean;
  isSubAdmin?: boolean;
  canManageSettings?: boolean;
  canManageQrUpi?: boolean;
  resetTrigger?: number;
  onTurfUpdated?: (updatedTurf: SerializedTurf) => void;
  onRefresh: () => Promise<void> | void;
}

const DEFAULT_SPORT_OPTIONS: {
  key: string;
  label: string;
  emoji: string;
  sports: SportType[];
}[] = [
  {
    key: "CRICKET_FOOTBALL",
    label: "Cricket / Football",
    emoji: "⚽",
    sports: ["CRICKET", "FOOTBALL"],
  },
  {
    key: "BADMINTON",
    label: "Badminton",
    emoji: "🏸",
    sports: ["BADMINTON"],
  },
  {
    key: "SWIMMING_POOL",
    label: "Swimming Pool",
    emoji: "🏊",
    sports: ["SWIMMING POOL"],
  },
];

const BASE_DEFAULT_SPORT_IDS = new Set<SportType>([
  "FOOTBALL",
  "CRICKET",
  "BADMINTON",
  "SWIMMING POOL",
]);

/**
 * Multi-tenant Ground & Court CRUD manager (`canManageCourts`).
 * Calls `/api/turfs/[turfId]/courts` via `services/courtService.ts` and refreshes
 * court state after every mutation.
 */
export default function AdminGroundsManager({
  turfId,
  turf,
  courts,
  loading = false,
  isSubAdmin = false,
  canManageSettings = false,
  canManageQrUpi = false,
  resetTrigger = 0,
  onTurfUpdated,
  onRefresh,
}: AdminGroundsManagerProps) {
  const [name, setName] = useState("");
  const [courtCount, setCourtCount] = useState(1);
  const [selectedSports, setSelectedSports] = useState<SportType[]>([
    "BADMINTON",
  ]);
  const [pricePerHour, setPricePerHour] = useState(300);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<HookCourt | null>(null);
  const [error, setError] = useState("");

  // Turf-level custom sports, advance fee, and photos synced alongside court creation
  const [customSportInput, setCustomSportInput] = useState("");
  const [showInlineSportInput, setShowInlineSportInput] = useState(false);
  const [customSports, setCustomSports] = useState<SportType[]>([]);
  const [advancePayment, setAdvancePayment] = useState(
    turf?.paymentConfig?.advancePaymentAmount ?? 0,
  );
  const [images, setImages] = useState<string[]>(turf?.images ?? []);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingTurfConfig, setSavingTurfConfig] = useState(false);
  const [turfConfigMsg, setTurfConfigMsg] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<
    "courts" | "add" | "sports" | "photos" | null
  >(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const pushedHistoryRef = useRef(false);

  const openSection = useCallback(
    (section: "courts" | "add" | "sports" | "photos") => {
      setError("");
      setTurfConfigMsg(null);
      if (typeof window !== "undefined") {
        window.history.pushState(
          { ...(window.history.state ?? {}), adminGroundsSection: section },
          "",
        );
        pushedHistoryRef.current = true;
      }
      setActiveSection(section);
    },
    [],
  );

  const closeSection = useCallback(() => {
    if (pushedHistoryRef.current && typeof window !== "undefined") {
      pushedHistoryRef.current = false;
      window.history.back();
      return;
    }
    setActiveSection(null);
    setError("");
    setTurfConfigMsg(null);
  }, []);

  useEffect(() => {
    if (activeSection === null || typeof window === "undefined") return;
    const handlePopState = () => {
      pushedHistoryRef.current = false;
      setActiveSection(null);
      setError("");
      setTurfConfigMsg(null);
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

  useEffect(() => {
    if (!turf) return;
    setAdvancePayment(turf.paymentConfig?.advancePaymentAmount ?? 0);
    setImages(turf.images ?? []);
    const extras = (turf.availableSports ?? []).filter(
      (s) => !BASE_DEFAULT_SPORT_IDS.has(s),
    );
    if (extras.length > 0) {
      setCustomSports((prev) => Array.from(new Set([...prev, ...extras])));
    }
  }, [turf]);

  const allSportOptions: {
    key: string;
    label: string;
    emoji: string;
    sports: SportType[];
  }[] = [
    ...DEFAULT_SPORT_OPTIONS,
    ...customSports.map((id) => ({
      key: id,
      label: id.charAt(0) + id.slice(1).toLowerCase(),
      emoji: "🏅",
      sports: [id],
    })),
  ];

  const handleAddCustomSport = () => {
    const normalized = customSportInput.trim().toUpperCase();
    if (normalized.length < 2 || normalized.length > 24) {
      setError("Custom sport name must be 2–24 characters.");
      return;
    }
    setError("");
    if (
      !BASE_DEFAULT_SPORT_IDS.has(normalized) &&
      !customSports.includes(normalized)
    ) {
      setCustomSports((prev) => [...prev, normalized]);
    }
    setSelectedSports([normalized]);
    setCustomSportInput("");
    setShowInlineSportInput(false);
  };

  const handleGalleryUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file || !canManageSettings) return;
    setUploadingPhoto(true);
    setError("");
    setTurfConfigMsg(null);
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

  const buildTurfPatch = (
    mergedSports?: SportType[],
  ): UpdateTurfSettingsPatch => {
    if (!turf) return {};
    const patch: UpdateTurfSettingsPatch = {};
    if (canManageSettings) {
      if (mergedSports && mergedSports.length > 0) {
        patch.availableSports = mergedSports;
      }
      if (images.length > 0) {
        patch.images = images;
      }
    }
    if (canManageQrUpi) {
      patch.paymentConfig = {
        upiId: turf.paymentConfig?.upiId ?? "",
        advancePaymentAmount: advancePayment,
        ...(turf.paymentConfig?.qrImageUrl
          ? { qrImageUrl: turf.paymentConfig.qrImageUrl }
          : {}),
      };
    }
    return patch;
  };

  const handleSaveTurfConfig = async () => {
    if (!turf) return;
    setError("");
    setTurfConfigMsg(null);

    if (canManageSettings && images.length === 0) {
      setError("At least one turf photo is required.");
      return;
    }

    const patch = buildTurfPatch();
    if (Object.keys(patch).length === 0) return;

    setSavingTurfConfig(true);
    try {
      const updated = await updateTurfSettings(turf.id, patch);
      setTurfConfigMsg("Photos & advance fee saved.");
      onTurfUpdated?.(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save photos & advance fee.",
      );
    } finally {
      setSavingTurfConfig(false);
    }
  };

  useEffect(() => {
    if (!confirmDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyId) {
        setConfirmDelete(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmDelete, busyId]);

  const selectSportGroup = (sportsToSelect: SportType[]) => {
    setSelectedSports([...sportsToSelect]);
  };

  const resolveCourtType = (sports: SportType[]): CourtType => {
    if (sports.length === 1 && sports[0] === "BADMINTON") {
      return "BADMINTON";
    }
    return "GROUND";
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSports.length === 0) {
      setError("Select at least one supported sport.");
      return;
    }

    const baseName =
      name.trim() ||
      (selectedSports.includes("BADMINTON") && selectedSports.length === 1
        ? "Court"
        : "Ground");

    setSaving(true);
    setError("");
    try {
      const sportPrices: Partial<Record<SportType, number>> = {};
      selectedSports.forEach((s) => {
        sportPrices[s] = pricePerHour;
      });
      const courtType = resolveCourtType(selectedSports);
      const existingMatching = courts.filter((c) =>
        c.allowedSports?.some((s) => selectedSports.includes(s)),
      ).length;

      const countToCreate = Math.max(1, Math.min(20, courtCount));
      for (let idx = 0; idx < countToCreate; idx += 1) {
        const suffix =
          countToCreate > 1 ? ` ${existingMatching + idx + 1}` : "";
        await createCourt(turfId, {
          name: `${baseName}${suffix}`,
          type: courtType,
          allowedSports: selectedSports,
          isActive: true,
          pricePerHour,
          sportPrices,
          displayOrder: courts.length + idx + 1,
        });
      }

      if (turf && (canManageSettings || canManageQrUpi)) {
        const mergedSports = Array.from(
          new Set([...(turf.availableSports ?? []), ...selectedSports]),
        );
        const patch = buildTurfPatch(mergedSports);
        if (canManageSettings) {
          patch.pricingDefaults = {
            football: selectedSports.includes("FOOTBALL")
              ? pricePerHour
              : (turf.pricingDefaults?.football ?? 400),
            cricket: selectedSports.includes("CRICKET")
              ? pricePerHour
              : (turf.pricingDefaults?.cricket ?? 400),
            badminton: selectedSports.includes("BADMINTON")
              ? pricePerHour
              : (turf.pricingDefaults?.badminton ?? 300),
          };
        }
        if (Object.keys(patch).length > 0) {
          const updated = await updateTurfSettings(turf.id, patch);
          onTurfUpdated?.(updated);
        }
      }

      setName("");
      setCourtCount(1);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to add ground or court.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (court: HookCourt) => {
    setBusyId(court.id);
    setError("");
    try {
      await updateCourt(turfId, court.id, { isActive: !court.isActive });
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update court status.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setBusyId(target.id);
    setError("");
    try {
      await deleteCourt(turfId, target.id);
      setConfirmDelete(null);
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete court.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const sectionTitles: Record<"courts" | "add" | "sports" | "photos", string> = {
    courts: `Configured Courts (${courts.length})`,
    add: "Add New Court / Ground",
    sports: "Sports & Advance Fee",
    photos: `Turf & Sport Photos (${images.length}/8)`,
  };

  const adminMenuItems: {
    id: "courts" | "add" | "sports" | "photos";
    title: string;
    subtitle: string;
    icon: typeof LayoutGrid;
  }[] = [
    {
      id: "courts",
      title: "Configure Courts",
      subtitle: `${courts.length} ${courts.length === 1 ? "court" : "courts"} configured`,
      icon: LayoutGrid,
    },
    {
      id: "add",
      title: "Add New Court / Ground",
      subtitle: "Create grounds or courts with hourly pricing",
      icon: Plus,
    },
    {
      id: "sports",
      title: "Sports & Advance Fee",
      subtitle: `${allSportOptions.length} sports • ₹${advancePayment} advance`,
      icon: Sparkles,
    },
    {
      id: "photos",
      title: "Turf & Sport Photos",
      subtitle: `${images.length}/8 photos uploaded`,
      icon: ImagePlus,
    },
  ];

  const renderCourtsList = () => (
    <div className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 shadow-sm border border-zinc-200 dark:border-zinc-800 space-y-4">
      <h3 className="text-xs font-black text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
        Configured Spaces ({courts.length})
      </h3>

      {loading ? (
        <div className="grid md:grid-cols-2 gap-3" aria-busy="true">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl bg-zinc-100 dark:bg-zinc-800 animate-pulse"
            />
          ))}
        </div>
      ) : courts.length === 0 ? (
        <div className="p-6 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 text-center text-xs font-bold text-zinc-600 dark:text-zinc-300">
          No grounds or courts configured yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {courts.map((court) => (
            <div
              key={court.id}
              className={`p-4 rounded-2xl border flex items-center justify-between gap-3 min-w-0 transition-opacity ${
                court.isActive
                  ? "bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-800"
                  : "bg-zinc-100 dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800 opacity-70"
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-black text-sm text-zinc-900 dark:text-white truncate">
                    {court.name}
                  </p>
                  <span className="shrink-0 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-lime-100 dark:bg-lime-900/30 text-lime-900 dark:text-lime-300">
                    ₹{court.pricePerHour}/hr
                  </span>
                  {!court.isActive && (
                    <span className="shrink-0 text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200">
                      Inactive
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {court.allowedSports?.map((s) => (
                    <span
                      key={s}
                      className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={busyId === court.id}
                  onClick={() => void handleToggleActive(court)}
                  aria-label={
                    court.isActive
                      ? `Disable ${court.name}`
                      : `Enable ${court.name}`
                  }
                  className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                    court.isActive
                      ? "bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-lime-700 dark:text-lime-400"
                      : "bg-zinc-200 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  <Power className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={busyId === court.id}
                  onClick={() => {
                    if (isSubAdmin) {
                      setError("Courses can be deleted by the admin only.");
                      return;
                    }
                    setConfirmDelete(court);
                  }}
                  aria-label={`Delete ${court.name}`}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar pt-6 pb-24 lg:pb-10 px-4 sm:px-6 space-y-5 max-w-2xl mx-auto w-full">
      {isSubAdmin || activeSection === null ? (
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white leading-tight">
            Grounds &amp; Courts
          </h2>
          <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 mt-1">
            {isSubAdmin
              ? "View and toggle active courts"
              : "Select a category to configure courts, sports, or photos"}
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={closeSection}
            aria-label="Back to grounds and courts"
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

      {turfConfigMsg && (
        <div
          role="status"
          className="p-4 rounded-2xl bg-lime-50 dark:bg-lime-900/20 border border-lime-300 dark:border-lime-800 flex items-center gap-2.5 text-xs font-bold text-lime-900 dark:text-lime-200"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{turfConfigMsg}</span>
        </div>
      )}

      {isSubAdmin ? (
        renderCourtsList()
      ) : activeSection === null ? (
        <div className="bg-white dark:bg-zinc-900 rounded-[24px] border border-zinc-200 dark:border-zinc-800 overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-800 shadow-sm">
          {adminMenuItems.map((item) => {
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
      ) : activeSection === "courts" ? (
        renderCourtsList()
      ) : activeSection === "add" ? (
        <form
          onSubmit={(e) => void handleAdd(e)}
          className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 shadow-sm border border-zinc-200 dark:border-zinc-800 space-y-5"
        >
          <fieldset className="space-y-2.5">
            <legend className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
              Sport Type (select one)
            </legend>
            <div className="flex flex-wrap gap-2 items-center">
              {allSportOptions.map((opt) => {
                const active =
                  opt.sports.length === selectedSports.length &&
                  opt.sports.every((s) => selectedSports.includes(s));
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => selectSportGroup(opt.sports)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                      active
                        ? "bg-[#d9f99d] border-lime-500 text-zinc-950"
                        : "bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    <span aria-hidden="true">{opt.emoji}</span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setShowInlineSportInput((prev) => !prev)}
                aria-label="Add separate sport"
                title="Add separate sport"
                className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:border-lime-500 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {showInlineSportInput && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={customSportInput}
                  onChange={(e) => setCustomSportInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddCustomSport();
                    }
                  }}
                  placeholder="Enter sport (e.g. Pickleball, Volleyball)"
                  className="min-h-[40px] flex-1 min-w-[180px] max-w-xs px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                />
                <button
                  type="button"
                  onClick={handleAddCustomSport}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-black inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
            )}
          </fieldset>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-800">
              <label
                htmlFor="court-name-input"
                className="text-[11px] font-black text-zinc-700 dark:text-zinc-300 uppercase block mb-1"
              >
                Name / Prefix
              </label>
              <input
                id="court-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={courtCount > 1 ? "e.g. Court" : "e.g. Turf A"}
                className="w-full min-h-[36px] bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
              />
            </div>

            <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-800">
              <label
                htmlFor="court-count-input"
                className="text-[11px] font-black text-zinc-700 dark:text-zinc-300 uppercase block mb-1"
              >
                Number of Courts
              </label>
              <NumericInput
                id="court-count-input"
                min={1}
                max={20}
                value={courtCount}
                onChange={setCourtCount}
                className="w-full min-h-[36px] bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
              />
            </div>

            <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-800">
              <label
                htmlFor="court-price-input"
                className="text-[11px] font-black text-zinc-700 dark:text-zinc-300 uppercase block mb-1"
              >
                Hourly Price (₹)
              </label>
              <NumericInput
                id="court-price-input"
                min={0}
                value={pricePerHour}
                onChange={setPricePerHour}
                className="w-full min-h-[36px] bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
              />
            </div>

            {turf && canManageQrUpi && (
              <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-800">
                <label
                  htmlFor="add-court-advance-amount"
                  className="text-[11px] font-black text-zinc-700 dark:text-zinc-300 uppercase block mb-1"
                >
                  Advance Fee (₹)
                </label>
                <NumericInput
                  id="add-court-advance-amount"
                  min={0}
                  value={advancePayment}
                  onChange={setAdvancePayment}
                  className="w-full min-h-[36px] bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto min-h-[48px] px-8 bg-zinc-900 dark:bg-[#d9f99d] text-white dark:text-zinc-950 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>
                  {courtCount > 1
                    ? `Add ${courtCount} Courts`
                    : "Add Ground / Court"}
                </span>
              </>
            )}
          </button>
        </form>
      ) : activeSection === "sports" ? (
        <div className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 shadow-sm border border-zinc-200 dark:border-zinc-800 space-y-5">
          <div className="space-y-2.5">
            <p className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
              Available &amp; Custom Sports
            </p>
            <div className="flex flex-wrap gap-2">
              {allSportOptions.map((opt) => (
                <span
                  key={opt.key}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 border bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200"
                >
                  <span aria-hidden="true">{opt.emoji}</span>
                  <span>{opt.label}</span>
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                value={customSportInput}
                onChange={(e) => setCustomSportInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddCustomSport();
                  }
                }}
                placeholder="Add other sport (e.g. Pickleball, Tennis)"
                className="min-h-[42px] flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-bold text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              />
              <button
                type="button"
                onClick={handleAddCustomSport}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-black text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-zinc-700 inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Sport</span>
              </button>
            </div>
          </div>

          {turf && canManageQrUpi && (
            <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-800">
              <label
                htmlFor="courts-advance-amount"
                className="text-[11px] font-black text-zinc-700 dark:text-zinc-300 uppercase block mb-1"
              >
                Advance Fee (₹)
              </label>
              <NumericInput
                id="courts-advance-amount"
                min={0}
                value={advancePayment}
                onChange={setAdvancePayment}
                className="w-full min-h-[36px] bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
              />
            </div>
          )}

          {turf && (canManageSettings || canManageQrUpi) && (
            <button
              type="button"
              disabled={savingTurfConfig}
              onClick={() => void handleSaveTurfConfig()}
              className="w-full sm:w-auto min-h-[48px] px-8 bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 rounded-2xl font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {savingTurfConfig ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{savingTurfConfig ? "Saving..." : "Save Sports & Advance"}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 shadow-sm border border-zinc-200 dark:border-zinc-800 space-y-5">
          {turf && canManageSettings && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Turf &amp; Sport Photos ({images.length}/8)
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
                  <span>Add Photo</span>
                </button>
              </div>

              {images.length === 0 ? (
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  No photos uploaded yet. Add at least one photo of your turf or court.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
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
                          className="absolute top-1.5 right-1.5 min-w-[36px] min-h-[36px] rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={savingTurfConfig || uploadingPhoto}
                onClick={() => void handleSaveTurfConfig()}
                className="w-full sm:w-auto min-h-[48px] px-8 bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 rounded-2xl font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {savingTurfConfig ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{savingTurfConfig ? "Saving..." : "Save Photos"}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {confirmDelete && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[120] flex items-center justify-center p-4"
          role="presentation"
          onClick={() => !busyId && setConfirmDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-court-title"
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-zinc-900 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800 space-y-4"
          >
            <div className="flex justify-between items-start gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 shrink-0 rounded-2xl bg-red-100 dark:bg-red-900/40 flex items-center justify-center">
                  <AlertTriangle
                    className="w-5 h-5 text-red-700 dark:text-red-400"
                    aria-hidden="true"
                  />
                </div>
                <div className="min-w-0">
                  <h3
                    id="delete-court-title"
                    className="text-lg font-black text-zinc-900 dark:text-white leading-tight"
                  >
                    Delete Court
                  </h3>
                  <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 truncate">
                    {confirmDelete.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                disabled={Boolean(busyId)}
                aria-label="Close delete dialog"
                className="min-w-[44px] min-h-[44px] shrink-0 bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
              >
                <X className="w-4 h-4 text-zinc-700 dark:text-zinc-200" />
              </button>
            </div>

            <div className="p-4 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 rounded-2xl">
              <p className="text-xs font-bold text-amber-950 dark:text-amber-100 leading-relaxed">
                This permanently removes {confirmDelete.name} from your turf.
                Existing bookings remain in history. Are you sure?
              </p>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={busyId === confirmDelete.id}
                onClick={() => setConfirmDelete(null)}
                className="flex-1 min-h-[44px] bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-2xl text-xs font-black uppercase text-zinc-800 dark:text-zinc-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirmDelete.id}
                onClick={() => void handleConfirmDelete()}
                className="flex-[1.3] min-h-[44px] bg-red-600 hover:bg-red-700 rounded-2xl text-xs font-black uppercase text-white flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {busyId === confirmDelete.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    <span>Confirm Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
