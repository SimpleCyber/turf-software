"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Power,
  Save,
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
  canManageSettings?: boolean;
  canManageQrUpi?: boolean;
  onTurfUpdated?: (updatedTurf: SerializedTurf) => void;
  onRefresh: () => Promise<void> | void;
}

const SPORTS_LIST: { id: SportType; label: string; emoji: string }[] = [
  { id: "FOOTBALL", label: "Football", emoji: "⚽" },
  { id: "CRICKET", label: "Cricket", emoji: "🏏" },
  { id: "BADMINTON", label: "Badminton", emoji: "🏸" },
];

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
  canManageSettings = false,
  canManageQrUpi = false,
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

  // Turf-level sports, default hourly rates, advance fee, and photos (stored on turf doc)
  const [availableSports, setAvailableSports] = useState<SportType[]>(
    turf?.availableSports ?? ["FOOTBALL"],
  );
  const [priceFootball, setPriceFootball] = useState(
    turf?.pricingDefaults?.football ?? 400,
  );
  const [priceCricket, setPriceCricket] = useState(
    turf?.pricingDefaults?.cricket ?? 400,
  );
  const [priceBadminton, setPriceBadminton] = useState(
    turf?.pricingDefaults?.badminton ?? 300,
  );
  const [advancePayment, setAdvancePayment] = useState(
    turf?.paymentConfig?.advancePaymentAmount ?? 0,
  );
  const [images, setImages] = useState<string[]>(turf?.images ?? []);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingTurfConfig, setSavingTurfConfig] = useState(false);
  const [turfConfigMsg, setTurfConfigMsg] = useState<string | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!turf) return;
    setAvailableSports(turf.availableSports ?? ["FOOTBALL"]);
    setPriceFootball(turf.pricingDefaults?.football ?? 400);
    setPriceCricket(turf.pricingDefaults?.cricket ?? 400);
    setPriceBadminton(turf.pricingDefaults?.badminton ?? 300);
    setAdvancePayment(turf.paymentConfig?.advancePaymentAmount ?? 0);
    setImages(turf.images ?? []);
  }, [turf]);

  const toggleTurfSport = (sport: SportType) => {
    setAvailableSports((prev) =>
      prev.includes(sport) ? prev.filter((s) => s !== sport) : [...prev, sport],
    );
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

  const handleSaveTurfConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turf) return;
    setError("");
    setTurfConfigMsg(null);

    const patch: UpdateTurfSettingsPatch = {};
    if (canManageSettings) {
      if (availableSports.length === 0) {
        setError("Select at least one available sport.");
        return;
      }
      if (images.length === 0) {
        setError("At least one turf photo is required.");
        return;
      }
      patch.availableSports = availableSports;
      patch.pricingDefaults = {
        football: priceFootball,
        cricket: priceCricket,
        badminton: priceBadminton,
      };
      patch.images = images;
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

    if (Object.keys(patch).length === 0) return;

    setSavingTurfConfig(true);
    try {
      const updated = await updateTurfSettings(turf.id, patch);
      setTurfConfigMsg("Sports, pricing & photos saved.");
      onTurfUpdated?.(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save sports & pricing.",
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

  const toggleSport = (sport: SportType) => {
    setSelectedSports((prev) =>
      prev.includes(sport) ? prev.filter((s) => s !== sport) : [...prev, sport],
    );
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

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar pt-6 pb-24 lg:pb-10 px-4 sm:px-6 space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white leading-tight">
          Grounds &amp; Courts
        </h2>
        <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 mt-1">
          Configure playing spaces, hourly rates, and supported sports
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

      <div className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 shadow-sm border border-zinc-200 dark:border-zinc-800 space-y-6">
        <div>
          <h3 className="text-xs font-black text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-3">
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
              No grounds or courts configured yet. Use the form below to add
              your first ground or court.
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
                      onClick={() => setConfirmDelete(court)}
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

        {/* Add Ground / Courts Form */}
        <form
          onSubmit={(e) => void handleAdd(e)}
          className="pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-4"
        >
          <h3 className="text-xs font-black text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
            Add Ground or Multiple Courts
          </h3>

          <div className="grid sm:grid-cols-3 gap-3">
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
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
              Supported Sports (select multiple if Cricket &amp; Football share
              this ground)
            </legend>
            <div className="flex flex-wrap gap-2">
              {SPORTS_LIST.map((s) => {
                const active = selectedSports.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSport(s.id)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                      active
                        ? "bg-[#d9f99d] border-lime-500 text-zinc-950"
                        : "bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    <span aria-hidden="true">{s.emoji}</span>
                    <span>{s.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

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
      </div>

      {turf && (canManageSettings || canManageQrUpi) && (
        <form
          onSubmit={(e) => void handleSaveTurfConfig(e)}
          className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 shadow-sm border border-zinc-200 dark:border-zinc-800 space-y-5"
        >
          <div>
            <h3 className="text-base font-black text-zinc-900 dark:text-white">
              Sports, Pricing, Advance Fee &amp; Turf Photos
            </h3>
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300 mt-0.5">
              Configure available sports, hourly rates, reservation fee, and
              photos shown on your public turf page.
            </p>
          </div>

          {canManageSettings && (
            <div className="space-y-4">
              <fieldset className="space-y-2">
                <legend className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Available Sports
                </legend>
                <div className="flex flex-wrap gap-2">
                  {SPORTS_LIST.map((sp) => {
                    const active = availableSports.includes(sp.id);
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleTurfSport(sp.id)}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                          active
                            ? "bg-[#d9f99d] border-lime-500 text-zinc-950"
                            : "bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        {sp.emoji} {sp.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid sm:grid-cols-3 gap-3">
                <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-700">
                  <label
                    htmlFor="courts-price-football"
                    className="block text-[11px] font-black uppercase text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Football Price (₹/hr)
                  </label>
                  <NumericInput
                    id="courts-price-football"
                    value={priceFootball}
                    onChange={setPriceFootball}
                    className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-base"
                  />
                </div>
                <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-700">
                  <label
                    htmlFor="courts-price-cricket"
                    className="block text-[11px] font-black uppercase text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Cricket Price (₹/hr)
                  </label>
                  <NumericInput
                    id="courts-price-cricket"
                    value={priceCricket}
                    onChange={setPriceCricket}
                    className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-base"
                  />
                </div>
                <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-700">
                  <label
                    htmlFor="courts-price-badminton"
                    className="block text-[11px] font-black uppercase text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Badminton Price (₹/hr)
                  </label>
                  <NumericInput
                    id="courts-price-badminton"
                    value={priceBadminton}
                    onChange={setPriceBadminton}
                    className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-base"
                  />
                </div>
              </div>
            </div>
          )}

          {canManageQrUpi && (
            <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-200 dark:border-zinc-700 max-w-xs">
              <label
                htmlFor="courts-advance-amount"
                className="block text-[11px] font-black uppercase text-zinc-700 dark:text-zinc-300 mb-1"
              >
                Advance Booking Fee (₹)
              </label>
              <NumericInput
                id="courts-advance-amount"
                value={advancePayment}
                onChange={setAdvancePayment}
                className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-base"
              />
            </div>
          )}

          {canManageSettings && (
            <div className="space-y-3">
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
          )}

          {turfConfigMsg && (
            <div
              role="status"
              className="p-3 rounded-2xl bg-lime-50 dark:bg-lime-900/20 border border-lime-300 dark:border-lime-800 flex items-center gap-2 text-xs font-bold text-lime-900 dark:text-lime-200"
            >
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{turfConfigMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={savingTurfConfig || uploadingPhoto}
            className="min-h-[44px] px-6 py-3 rounded-2xl bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 font-black text-xs uppercase tracking-wider inline-flex items-center gap-2 shadow-sm disabled:opacity-50"
          >
            {savingTurfConfig ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{savingTurfConfig ? "Saving..." : "Save Sports & Pricing"}</span>
          </button>
        </form>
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
