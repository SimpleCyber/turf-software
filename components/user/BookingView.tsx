"use client";

import { ChevronLeft } from "lucide-react";
import BookingGrid from "../BookingGrid";
import type { Booking } from "@/app/types";
import type { HookCourt } from "@/hooks/useCourts";

const SPORT_META: Record<string, { label: string; emoji: string }> = {
  FOOTBALL: { label: "Football", emoji: "⚽" },
  CRICKET: { label: "Cricket", emoji: "🏏" },
  BADMINTON: { label: "Badminton", emoji: "🏸" },
};

type BookingViewProps = {
  turfName: string;
  selectedSport: string;
  availableSports: string[];
  onSelectSport: (sport: string) => void;
  selectedDate: string;
  dateOptions: { value: string; label: string }[];
  onSelectDate: (date: string) => void;
  courts: HookCourt[];
  allBookings: Booking[];
  loading?: boolean;
  currentUserId?: string;
  currentUserPhotoUrl?: string;
  openHour?: number;
  closeHour?: number;
  timezone?: string;
  onBack?: () => void;
  onOpenModal?: () => void;
  onBookingClick?: (booking: Booking) => void;
  onSlotClick?: (hour: number, courtId: string) => void;
};

/**
 * Venue-scoped booking schedule view for `/t/[slug]`.
 * Displays back navigation, date heading, all available sport icon buttons
 * (no `+` button), ahead-date selector strip, and `BookingGrid`.
 */
export default function BookingView({
  selectedSport,
  availableSports,
  onSelectSport,
  selectedDate,
  dateOptions,
  onSelectDate,
  courts,
  allBookings,
  loading = false,
  currentUserId,
  currentUserPhotoUrl,
  openHour = 0,
  closeHour = 24,
  timezone = "Asia/Kolkata",
  onBack,
  onBookingClick,
  onSlotClick,
}: BookingViewProps) {
  const hours = Array.from(
    { length: Math.max(1, closeHour - openHour) },
    (_, i) => openHour + i,
  );

  const selectedDateLabel = (() => {
    const [y, m, d] = selectedDate.split("-").map(Number);
    if (!y || !m || !d) return selectedDate;
    return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).toLocaleDateString(
      "en-US",
      {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      },
    );
  })();

  const activeSportUpper = selectedSport.toUpperCase();
  const activeSportMeta = SPORT_META[activeSportUpper] ?? {
    label: selectedSport,
    emoji: "🏅",
  };

  const currentBookings = allBookings.filter((b) => b.date === selectedDate);

  return (
    <section
      aria-label="Booking schedule"
      className="flex flex-col space-y-3"
    >
      <div className="flex justify-between items-center gap-3 px-1">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to turf overview"
              className="w-10 h-10 shrink-0 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full flex items-center justify-center shadow-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              <ChevronLeft className="w-5 h-5 text-zinc-900 dark:text-white" aria-hidden="true" />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-2xl font-black text-zinc-900 dark:text-white leading-tight truncate">
              {selectedDateLabel}
            </h2>
            <p className="text-[10px] uppercase font-bold text-zinc-500 dark:text-zinc-400 tracking-widest mt-0.5 truncate">
              {activeSportMeta.emoji} {activeSportMeta.label} ({courts.length}{" "}
              {activeSportUpper === "BADMINTON"
                ? courts.length === 1
                  ? "Court"
                  : "Courts"
                : courts.length === 1
                  ? "Ground"
                  : "Grounds"}
              )
            </p>
          </div>
        </div>

        {availableSports.length > 0 && (
          <div
            role="tablist"
            aria-label="Select sport"
            className="flex items-center gap-1.5 shrink-0"
          >
            {availableSports.map((sport) => {
              const upper = sport.toUpperCase();
              const meta = SPORT_META[upper] ?? {
                label: upper.charAt(0) + upper.slice(1).toLowerCase(),
                emoji: "🏅",
              };
              const isSelected = activeSportUpper === upper;
              return (
                <button
                  key={upper}
                  type="button"
                  role="tab"
                  title={meta.label}
                  aria-selected={isSelected}
                  aria-label={meta.label}
                  onClick={() => onSelectSport(meta.label)}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm text-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                    isSelected
                      ? "bg-[#d9f99d]"
                      : "bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800"
                  }`}
                >
                  <span aria-hidden="true">{meta.emoji}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Ahead Date Selector */}
      <div
        role="group"
        aria-label="Select schedule date"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 px-1"
      >
        {dateOptions.map((opt) => {
          const active = selectedDate === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectDate(opt.value)}
              className={`shrink-0 min-h-[36px] px-3 py-1 rounded-xl text-xs font-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                active
                  ? "bg-[#1e293b] text-lime-400 shadow-sm"
                  : "bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      <BookingGrid
        hours={hours}
        courts={courts}
        currentBookings={currentBookings}
        loading={loading}
        currentUserId={currentUserId}
        currentUserPhotoUrl={currentUserPhotoUrl}
        selectedDateStr={selectedDate}
        timezone={timezone}
        onBookingClick={onBookingClick}
        onSlotClick={onSlotClick}
      />
    </section>
  );
}
