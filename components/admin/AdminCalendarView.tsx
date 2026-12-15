"use client";

import BookingGrid from "@/components/BookingGrid";
import type { Booking } from "@/app/types";
import type { HookCourt } from "@/hooks/useCourts";

const SPORT_META: Record<string, { label: string; emoji: string }> = {
  FOOTBALL: { label: "Football", emoji: "⚽" },
  CRICKET: { label: "Cricket", emoji: "🏏" },
  BADMINTON: { label: "Badminton", emoji: "🏸" },
  "SWIMMING POOL": { label: "Swimming Pool", emoji: "🏊" },
};

interface AdminCalendarViewProps {
  selectedSport: string;
  setSelectedSport: (sport: string) => void;
  availableSports?: string[];
  pendingCounts: { football: number; cricket?: number; badminton: number };
  courts: HookCourt[];
  allBookings: Booking[];
  selectedDate: string;
  dateOptions: { value: string; label: string }[];
  onSelectDate: (date: string) => void;
  timezone?: string;
  loading?: boolean;
  openHour?: number;
  closeHour?: number;
  canManageBookings?: boolean;
  setReviewingBooking: (booking: Booking) => void;
  handleSlotClick: (hour: number, courtId: string) => void;
}

/**
 * Real-time schedule calendar view for Turf Admins & Sub-Admins.
 * Supports multi-day date switching, sport tabs with pending counters, and
 * gating walk-in slot creation by `canManageBookings`.
 */
export default function AdminCalendarView({
  selectedSport,
  setSelectedSport,
  availableSports = [],
  pendingCounts,
  courts,
  allBookings,
  selectedDate,
  dateOptions,
  onSelectDate,
  timezone = "Asia/Kolkata",
  loading = false,
  openHour = 0,
  closeHour = 24,
  canManageBookings = false,
  setReviewingBooking,
  handleSlotClick,
}: AdminCalendarViewProps) {
  const hours = Array.from(
    { length: Math.max(1, closeHour - openHour) },
    (_, i) => openHour + i,
  );

  const getPendingCount = (sportUpper: string) => {
    if (!pendingCounts) return 0;
    if (sportUpper === "FOOTBALL") return pendingCounts.football;
    if (sportUpper === "CRICKET") {
      return pendingCounts.cricket ?? pendingCounts.football;
    }
    if (sportUpper === "BADMINTON") return pendingCounts.badminton;
    return 0;
  };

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

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-80px)] overflow-hidden">
      <div className="px-5 pt-6 pb-3 flex flex-col gap-3 bg-white dark:bg-zinc-950">
        <div className="flex justify-between items-center gap-3">
          <div>
            <h2 className="text-3xl font-black text-zinc-900 dark:text-white leading-tight">
              {selectedDateLabel}
            </h2>
            <p className="text-[10px] uppercase font-bold text-zinc-400 tracking-widest">
              Real-time Bookings
            </p>
          </div>

          {availableSports.length > 0 && (
            <div
              role="group"
              aria-label="Filter calendar by sport"
              className="flex gap-2"
            >
              {availableSports.map((sport) => {
                const upper = sport.toUpperCase();
                const meta = SPORT_META[upper] ?? {
                  label: upper.charAt(0) + upper.slice(1).toLowerCase(),
                  emoji: "🏅",
                };
                const isSelected = selectedSport.toUpperCase() === upper;
                const pending = getPendingCount(upper);
                return (
                  <button
                    key={upper}
                    type="button"
                    title={meta.label}
                    aria-pressed={isSelected}
                    aria-label={`${meta.label}${pending > 0 ? ` (${pending} pending)` : ""}`}
                    onClick={() => setSelectedSport(meta.label)}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm text-lg relative transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                      isSelected
                        ? "bg-[#d9f99d]"
                        : "bg-zinc-100 dark:bg-zinc-900"
                    }`}
                  >
                    <span aria-hidden="true">{meta.emoji}</span>
                    {pending > 0 && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white dark:border-zinc-950 animate-pulse">
                        {pending}
                      </span>
                    )}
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
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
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
                    : "bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        <BookingGrid
          hours={hours}
          courts={courts}
          loading={loading}
          isAdminView={true}
          selectedDateStr={selectedDate}
          timezone={timezone}
          currentBookings={allBookings.filter((b) => b.date === selectedDate)}
          onBookingClick={(booking) => {
            setReviewingBooking(booking);
          }}
          onSlotClick={canManageBookings ? handleSlotClick : undefined}
        />
      </div>
    </div>
  );
}
