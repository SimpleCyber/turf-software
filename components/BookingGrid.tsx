"use client";

import { Booking } from "@/app/types";
import type { HookCourt } from "@/hooks/useCourts";
import BookingItem from "./BookingItem";

type BookingGridProps = {
  hours: number[];
  courts: HookCourt[];
  currentBookings: Booking[];
  loading?: boolean;
  isAdminView?: boolean;
  currentUserId?: string;
  currentUserPhotoUrl?: string;
  selectedDateStr?: string;
  timezone?: string;
  onBookingClick?: (booking: Booking) => void;
  onSlotClick?: (hour: number, courtId: string) => void;
};

function getCurrentTurfHour(timezone?: string): {
  todayStr: string;
  currentHour: number;
} {
  const now = new Date();
  if (!timezone) {
    const todayStr = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, "0")}-${now.getDate().toString().padStart(2, "0")}`;
    return { todayStr, currentHour: now.getHours() };
  }

  try {
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const hourParts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour12: false,
      hour: "2-digit",
    }).formatToParts(now);
    const rawHour = Number(
      hourParts.find((p) => p.type === "hour")?.value ?? "0",
    );
    return { todayStr, currentHour: rawHour === 24 ? 0 : rawHour };
  } catch {
    const todayStr = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, "0")}-${now.getDate().toString().padStart(2, "0")}`;
    return { todayStr, currentHour: now.getHours() };
  }
}

/**
 * Hourly multi-court schedule grid. Uses native `<button>` elements for each
 * selectable slot so keyboard and screen-reader users can book without mouse-only divs.
 */
export default function BookingGrid({
  hours,
  courts,
  currentBookings,
  loading = false,
  isAdminView = false,
  currentUserId,
  currentUserPhotoUrl,
  selectedDateStr,
  timezone,
  onBookingClick,
  onSlotClick,
}: BookingGridProps) {
  const { todayStr, currentHour } = getCurrentTurfHour(timezone);
  const isToday = !selectedDateStr || selectedDateStr === todayStr;
  const isPastDate = Boolean(selectedDateStr && selectedDateStr < todayStr);

  const totalColumns = Math.max(1, courts.length);
  const startHourOffset = hours[0] ?? 0;
  const endHourLimit = (hours[hours.length - 1] ?? 23) + 1;

  if (loading) {
    return (
      <div className="flex-1 overflow-hidden px-4 pb-24" aria-busy="true">
        <div className="flex gap-3 ml-16 mb-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="flex-1 h-4 rounded-lg bg-zinc-200 dark:bg-zinc-800 animate-pulse"
            />
          ))}
        </div>
        <div className="space-y-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-12 h-3 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse shrink-0" />
              <div className="flex-1 grid grid-cols-2 gap-2">
                <div className="h-16 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800 animate-pulse" />
                <div className="h-16 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (courts.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center px-6 text-center py-16">
        <p className="text-sm font-bold text-zinc-600 dark:text-zinc-300">
          No active courts or grounds configured for this sport yet.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto overflow-x-auto no-scrollbar pb-24 relative">
      <div className="flex items-start min-w-full w-max">
        {/* Sticky Left Timing Column */}
        <div className="w-16 shrink-0 sticky left-0 z-20 bg-[#f8fafc] dark:bg-zinc-950 pl-2 pr-2 border-r border-zinc-200 dark:border-zinc-800">
          {courts.length > 1 && <div className="h-8" />}
          <div className="py-4">
            {hours.map((hour) => {
              const dh = hour % 24;
              const labelHour = dh === 0 ? "12" : dh > 12 ? String(dh - 12) : String(dh);
              const period = dh < 12 ? "am" : "pm";
              return (
                <div key={hour} className="h-20 relative">
                  <span className="absolute right-1.5 top-0 -translate-y-1/2 text-[10px] font-bold text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                    {labelHour}:00 {period}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Scrollable Courts Columns */}
        <div
          className="flex-1 min-w-0 pr-4"
          style={{
            minWidth:
              courts.length > 2 ? `${courts.length * 140 + 16}px` : undefined,
          }}
        >
          {courts.length > 1 && (
            <div className="flex h-8 items-center text-center">
              {courts.map((court, idx) => (
                <div
                  key={court.id}
                  title={court.name}
                  className={`flex-1 text-[11px] font-black uppercase tracking-wider text-zinc-700 dark:text-zinc-200 truncate px-1 ${
                    idx > 0
                      ? "border-l border-zinc-200 dark:border-zinc-800"
                      : ""
                  }`}
                >
                  Court {idx + 1}
                </div>
              ))}
            </div>
          )}

          <div className="relative py-4">
            {hours.map((hour) => {
              const isPastHour = isPastDate || (isToday && hour < currentHour);
              const formattedHour = `${hour.toString().padStart(2, "0")}:00`;

              return (
                <div
                  key={hour}
                  className="h-20 border-b border-zinc-100 dark:border-zinc-800/50 relative"
                >
                  <div className="absolute inset-0 flex">
                    {courts.map((court, idx) => (
                      <button
                        key={court.id}
                        type="button"
                        disabled={isPastHour || !onSlotClick}
                        aria-label={
                          isPastHour
                            ? `${court.name} at ${formattedHour} (past slot)`
                            : `Book ${court.name} starting at ${formattedHour}`
                        }
                        onClick={() => !isPastHour && onSlotClick?.(hour, court.id)}
                        className={`flex-1 h-full overflow-hidden transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-lime-600 ${
                          idx > 0
                            ? "border-l border-zinc-200/80 dark:border-zinc-800/70"
                            : ""
                        } ${
                          isPastHour
                            ? "cursor-not-allowed bg-zinc-100/70 dark:bg-zinc-900/40 bg-[repeating-linear-gradient(-45deg,transparent,transparent_8px,rgba(161,161,170,0.16)_8px,rgba(161,161,170,0.16)_9px)] dark:bg-[repeating-linear-gradient(-45deg,transparent,transparent_8px,rgba(255,255,255,0.08)_8px,rgba(255,255,255,0.08)_9px)]"
                            : "hover:bg-lime-50/70 dark:hover:bg-zinc-900/50 cursor-pointer"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              );
            })}

            {courts.flatMap((court, colIdx) => {
              return currentBookings
                .filter(
                  (b) =>
                    b.status !== "CANCELLED" &&
                    b.status !== "NO_SHOW" &&
                    (b.courtId === court.id ||
                      court.conflictingCourtIds?.includes(b.courtId || "")) &&
                    b.endTime > startHourOffset &&
                    b.startTime < endHourLimit,
                )
                .map((booking) => (
                  <BookingItem
                    key={`${court.id}-${booking.id}`}
                    booking={booking}
                    isAdminView={isAdminView}
                    currentUserId={currentUserId}
                    currentUserPhotoUrl={currentUserPhotoUrl}
                    columnIndex={colIdx}
                    totalColumns={totalColumns}
                    startHourOffset={startHourOffset}
                    onBookingClick={onBookingClick}
                  />
                ));
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
