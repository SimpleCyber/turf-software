"use client";

import BookingGrid from "@/components/BookingGrid";
import type { Booking } from "@/app/types";
import type { HookCourt } from "@/hooks/useCourts";

const SPORT_META: Record<string, { label: string; emoji: string }> = {
  FOOTBALL: { label: "Football", emoji: "⚽" },
  CRICKET: { label: "Cricket", emoji: "🏏" },
  BADMINTON: { label: "Badminton", emoji: "🏸" },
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

  return (
    <div className="flex-1 flex flex-col min-h-[calc(100vh-80px)] overflow-hidden">
      <div className="px-4 sm:px-6 pt-5 pb-4 flex flex-col gap-3 bg-white dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white leading-tight">
              Schedule Calendar
            </h2>
            <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 mt-0.5">
              {canManageBookings
                ? "Tap an empty slot to create a walk-in booking, or select a booking to review"
                : "Read-only schedule view (Manage Bookings permission required to edit)"}
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter calendar by sport"
            className="flex gap-2"
          >
            {availableSports.map((sport) => {
              const upper = sport.toUpperCase();
              const meta = SPORT_META[upper];
              if (!meta) return null;
              const isSelected = selectedSport.toUpperCase() === upper;
              const pending = getPendingCount(upper);
              return (
                <button
                  key={upper}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${meta.label}${pending > 0 ? ` (${pending} pending)` : ""}`}
                  onClick={() => setSelectedSport(meta.label)}
                  className={`min-w-[44px] min-h-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-sm text-sm font-black relative border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                    isSelected
                      ? "bg-[#d9f99d] border-lime-500 text-zinc-950"
                      : "bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200"
                  }`}
                >
                  <span aria-hidden="true">{meta.emoji}</span>
                  <span className="hidden sm:inline text-xs">{meta.label}</span>
                  {pending > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-600 text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white dark:border-zinc-950">
                      {pending}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Date Selector */}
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
                className={`shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-black border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                  active
                    ? "bg-zinc-900 dark:bg-[#d9f99d] border-zinc-900 dark:border-lime-500 text-lime-300 dark:text-zinc-950"
                    : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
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
