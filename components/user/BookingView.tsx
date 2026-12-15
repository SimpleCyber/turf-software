"use client";

import { Plus, Calendar } from "lucide-react";
import BookingGrid from "../BookingGrid";
import type { Booking } from "@/app/types";
import type { HookCourt } from "@/hooks/useCourts";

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
  openHour?: number;
  closeHour?: number;
  timezone?: string;
  onOpenModal: () => void;
  onBookingClick?: (booking: Booking) => void;
  onSlotClick?: (hour: number, courtId: string) => void;
};

/**
 * Venue-scoped booking schedule view for `/t/[slug]`.
 * Displays sport filter tabs, local-timezone date selector, and `BookingGrid`.
 */
export default function BookingView({
  turfName,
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
  openHour = 0,
  closeHour = 24,
  timezone = "Asia/Kolkata",
  onOpenModal,
  onBookingClick,
  onSlotClick,
}: BookingViewProps) {
  const hours = Array.from(
    { length: Math.max(1, closeHour - openHour) },
    (_, i) => openHour + i,
  );

  const currentBookings = allBookings.filter((b) => b.date === selectedDate);

  return (
    <section
      aria-labelledby="booking-schedule-heading"
      className="bg-white dark:bg-zinc-900 rounded-[28px] border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden flex flex-col"
    >
      <div className="p-4 sm:p-5 border-b border-zinc-200 dark:border-zinc-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="booking-schedule-heading"
              className="text-xl font-black text-zinc-900 dark:text-white leading-tight"
            >
              Available Slots — {turfName}
            </h2>
            <p className="text-xs font-bold text-zinc-600 dark:text-zinc-300 mt-0.5">
              {selectedSport} ({courts.length}{" "}
              {courts.length === 1 ? "court" : "courts"}) • Tap any open slot to
              reserve
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenModal}
            aria-label={`Book Slot for ${selectedSport}`}
            className="min-h-[44px] px-4 py-2.5 bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 rounded-2xl flex items-center gap-2 font-black text-xs uppercase tracking-wider shadow-sm active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-700"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Book Slot</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Sport Tabs */}
          {availableSports.length > 0 && (
            <div
              role="tablist"
              aria-label="Filter by sport"
              className="flex flex-wrap gap-2"
            >
              {availableSports.map((sport) => {
                const label =
                  sport.charAt(0).toUpperCase() + sport.slice(1).toLowerCase();
                const isSelected =
                  selectedSport.toUpperCase() === sport.toUpperCase();
                return (
                  <button
                    key={sport}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => onSelectSport(label)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
                      isSelected
                        ? "bg-[#1e293b] text-lime-400 border-[#1e293b]"
                        : "bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700 hover:border-lime-500"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Date Selector */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="booking-date-select"
              className="text-xs font-bold text-zinc-600 dark:text-zinc-300 flex items-center gap-1"
            >
              <Calendar className="w-4 h-4" aria-hidden="true" />
              <span>Date</span>
            </label>
            <select
              id="booking-date-select"
              value={selectedDate}
              onChange={(e) => onSelectDate(e.target.value)}
              className="min-h-[44px] bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs font-black text-zinc-900 dark:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              {dateOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="max-h-[640px] overflow-y-auto">
        <BookingGrid
          hours={hours}
          courts={courts}
          currentBookings={currentBookings}
          loading={loading}
          currentUserId={currentUserId}
          selectedDateStr={selectedDate}
          timezone={timezone}
          onBookingClick={onBookingClick}
          onSlotClick={onSlotClick}
        />
      </div>
    </section>
  );
}
