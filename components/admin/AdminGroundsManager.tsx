"use client";

import { useState } from "react";
import { Plus, Trash2, Power, Loader2, AlertTriangle, X } from "lucide-react";
import NumericInput from "@/components/NumericInput";
import { Court, SportType } from "@/types/firebase";
import {
  createCourt,
  createMultipleCourts,
  deleteCourt,
  getActiveTodayBookingsCount,
  updateCourt,
} from "@/services/courtService";

interface AdminGroundsManagerProps {
  courts: Court[];
  loading?: boolean;
}

const SPORTS_LIST: { id: SportType; label: string; emoji: string }[] = [
  { id: "FOOTBALL", label: "Football", emoji: "⚽" },
  { id: "CRICKET", label: "Cricket", emoji: "🏏" },
  { id: "BADMINTON", label: "Badminton", emoji: "🏸" },
];

export default function AdminGroundsManager({
  courts,
  loading = false,
}: AdminGroundsManagerProps) {
  const [name, setName] = useState("");
  const [courtCount, setCourtCount] = useState(1);
  const [selectedSports, setSelectedSports] = useState<SportType[]>([
    "BADMINTON",
  ]);
  const [pricePerHour, setPricePerHour] = useState(300);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    court: Court;
    activeCount: number;
  } | null>(null);
  const [error, setError] = useState("");

  const toggleSport = (sport: SportType) => {
    setSelectedSports((prev) =>
      prev.includes(sport) ? prev.filter((s) => s !== sport) : [...prev, sport],
    );
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSports.length === 0) {
      setError("Select at least one sport.");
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

      if (courtCount > 1) {
        const existingMatching = courts.filter((c) =>
          c.allowedSports?.some((s) => selectedSports.includes(s)),
        ).length;
        await createMultipleCourts(
          baseName,
          courtCount,
          selectedSports,
          pricePerHour,
          existingMatching + 1,
          sportPrices,
        );
      } else {
        await createCourt({
          name: baseName,
          allowedSports: selectedSports,
          pricePerHour,
          sportPrices,
        });
      }
      setName("");
      setCourtCount(1);
    } catch (err: any) {
      setError(err.message || "Failed to add ground/court");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (court: Court) => {
    setBusyId(court.id);
    try {
      await updateCourt(court.id, { isActive: !court.isActive });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (court: Court) => {
    setBusyId(court.id);
    try {
      const activeCount = await getActiveTodayBookingsCount(court.id);
      setConfirmDelete({ court, activeCount });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    const target = confirmDelete.court;
    setBusyId(target.id);
    try {
      await deleteCourt(target.id, target.conflictingCourtIds || []);
      setConfirmDelete(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="flex-1 overflow-y-auto no-scrollbar pt-12 pb-8 px-5">
      <div className="mb-6">
        <h2 className="text-3xl font-black text-zinc-900 dark:text-white leading-tight">
          Grounds & Courts
        </h2>
        <p className="text-[10px] uppercase font-bold text-zinc-400 tracking-widest mt-1">
          Configure spaces, court counts & shared sports
        </p>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-[32px] p-4 sm:p-8 shadow-sm border border-zinc-100 dark:border-zinc-800 space-y-6 overflow-hidden">
        {/* Existing Courts List */}
        <div>
          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-3">
            Active & Configured Spaces ({courts.length})
          </p>
          {loading ? (
            <div className="grid md:grid-cols-2 gap-3">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-2xl bg-zinc-100 dark:bg-zinc-800 animate-pulse"
                />
              ))}
            </div>
          ) : courts.length === 0 ? (
            <div className="p-6 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 text-center text-xs font-bold text-zinc-400">
              No grounds or courts added yet. Use the form below to add your
              first ground or courts.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {courts.map((court) => (
                <div
                  key={court.id}
                  className={`p-3.5 sm:p-4 rounded-2xl border flex items-center justify-between gap-2.5 min-w-0 w-full overflow-hidden transition-opacity ${
                    court.isActive
                      ? "bg-zinc-50 dark:bg-zinc-800/50 border-zinc-100 dark:border-zinc-800"
                      : "bg-zinc-100/50 dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800 opacity-60"
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-black text-sm text-zinc-900 dark:text-white truncate max-w-full">
                        {court.name}
                      </p>
                      <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-lime-100 dark:bg-lime-900/30 text-lime-700 dark:text-lime-400">
                        ₹{court.pricePerHour}/hr
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {court.allowedSports?.map((s) => (
                        <span
                          key={s}
                          className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700"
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
                      onClick={() => handleToggleActive(court)}
                      title={court.isActive ? "Disable" : "Enable"}
                      className={`p-2 rounded-xl border transition-colors ${
                        court.isActive
                          ? "bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-lime-600"
                          : "bg-zinc-200 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-zinc-500"
                      }`}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === court.id}
                      onClick={() => handleDelete(court)}
                      title="Delete"
                      className="p-2 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add Ground / Courts Form */}
        <form
          onSubmit={handleAdd}
          className="pt-4 border-t border-zinc-100 dark:border-zinc-800 space-y-4"
        >
          <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
            Add Ground or Multiple Courts
          </p>

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-600 text-xs font-bold">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-100 dark:border-zinc-800">
              <label className="text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                Name / Prefix
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={courtCount > 1 ? "e.g. Court" : "e.g. Turf A"}
                className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
              />
            </div>

            <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-100 dark:border-zinc-800">
              <label className="text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                Number of Courts
              </label>
              <NumericInput
                min={1}
                max={20}
                value={courtCount}
                onChange={setCourtCount}
                className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
              />
            </div>

            <div className="bg-zinc-50 dark:bg-zinc-800/50 rounded-2xl px-4 py-3 border border-zinc-100 dark:border-zinc-800">
              <label className="text-[8px] font-black text-zinc-400 uppercase tracking-tighter block mb-1">
                Hourly Price (₹)
              </label>
              <NumericInput
                min={0}
                value={pricePerHour}
                onChange={setPricePerHour}
                className="w-full bg-transparent font-black text-zinc-900 dark:text-white outline-none text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-widest block mb-2">
              Supported Sports (select multiple if Cricket & Football share
              this ground)
            </label>
            <div className="flex flex-wrap gap-2">
              {SPORTS_LIST.map((s) => {
                const active = selectedSports.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSport(s.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-all ${
                      active
                        ? "bg-[#d9f99d] border-lime-400 text-black"
                        : "bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-500"
                    }`}
                  >
                    <span>{s.emoji}</span>
                    <span>{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full md:w-auto md:px-10 h-12 bg-zinc-900 dark:bg-white text-white dark:text-black rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Plus className="w-4 h-4" />
                {courtCount > 1
                  ? `Add ${courtCount} Courts`
                  : "Add Ground / Court"}
              </>
            )}
          </button>
        </form>
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[120] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-start gap-3 mb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 shrink-0 rounded-2xl bg-red-100 dark:bg-red-900/40 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg font-black text-zinc-900 dark:text-white leading-tight">
                    Delete Court
                  </h3>
                  <p className="text-xs font-bold text-zinc-500 dark:text-zinc-400 truncate">
                    {confirmDelete.court.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="shrink-0 bg-zinc-100 dark:bg-zinc-800 p-2 rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors"
              >
                <X className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />
              </button>
            </div>

            {confirmDelete.activeCount > 0 ? (
              <div className="p-4 bg-red-100/90 dark:bg-red-950/70 border border-red-300 dark:border-red-800 rounded-2xl mb-5 space-y-1.5">
                <p className="text-[11px] font-black uppercase tracking-wider text-red-700 dark:text-red-300">
                  {confirmDelete.activeCount} ongoing{" "}
                  {confirmDelete.activeCount === 1 ? "booking" : "bookings"} today
                </p>
                <p className="text-xs font-bold text-red-950 dark:text-red-100 leading-relaxed">
                  There is still an ongoing booking that is not completed. Are
                  you sure you want to delete?
                </p>
              </div>
            ) : (
              <div className="p-4 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 rounded-2xl mb-5">
                <p className="text-xs font-bold text-amber-950 dark:text-amber-100 leading-relaxed">
                  You are going to delete this court. Are you sure you want to
                  confirm?
                </p>
              </div>
            )}

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={busyId === confirmDelete.court.id}
                onClick={() => setConfirmDelete(null)}
                className="flex-1 py-3.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-2xl text-xs font-black uppercase text-zinc-700 dark:text-zinc-200 active:scale-95 transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirmDelete.court.id}
                onClick={handleConfirmDelete}
                className="flex-[1.3] py-3.5 bg-red-600 hover:bg-red-700 rounded-2xl text-xs font-black uppercase text-white flex items-center justify-center gap-1.5 shadow-lg shadow-red-600/25 active:scale-95 transition-all disabled:opacity-50"
              >
                {busyId === confirmDelete.court.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    Confirm Delete
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
