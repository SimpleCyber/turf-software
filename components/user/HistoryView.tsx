"use client";

import { Clock, Loader2, LogIn } from "lucide-react";
import type { Booking } from "@/app/types";
import DateSeparator from "./DateSeparator";
import HistoryItem from "./HistoryItem";

type HistoryViewProps = {
  bookings: Booking[];
  isSignedIn: boolean;
  loading?: boolean;
  loadingMore?: boolean;
  hasMore?: boolean;
  error?: string | null;
  onBookingClick?: (booking: Booking) => void;
  onLoadMore?: () => void;
  onRequestSignIn?: () => void;
};

/**
 * Multi-tenant player booking history across all turfs (`GET /api/users/me/bookings`).
 */
export default function HistoryView({
  bookings,
  isSignedIn,
  loading = false,
  loadingMore = false,
  hasMore = false,
  error = null,
  onBookingClick,
  onLoadMore,
  onRequestSignIn,
}: HistoryViewProps) {
  const sortedBookings = [...bookings].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.startTimestamp ?? 0) - (a.startTimestamp ?? 0);
  });

  const groupedBookings = sortedBookings.reduce(
    (acc, booking) => {
      const dateKey = booking.date || "Unknown";
      if (!acc[dateKey]) acc[dateKey] = [];
      acc[dateKey].push(booking);
      return acc;
    },
    {} as Record<string, Booking[]>,
  );

  return (
    <section
      aria-labelledby="history-heading"
      className="max-w-2xl mx-auto px-4 sm:px-6 pt-5 pb-28"
    >
      <h1
        id="history-heading"
        className="text-2xl font-black text-zinc-900 dark:text-white mb-4 tracking-tight"
      >
        My Bookings
      </h1>

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl bg-zinc-200 dark:bg-zinc-800 animate-pulse"
            />
          ))}
        </div>
      ) : !isSignedIn ? (
        <div className="bg-white dark:bg-zinc-900 rounded-[28px] p-8 border border-zinc-200 dark:border-zinc-800 text-center space-y-4">
          <Clock
            className="w-12 h-12 mx-auto text-zinc-500 dark:text-zinc-400"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-lg font-black text-zinc-900 dark:text-white">
              Sign in to view your bookings
            </h2>
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300 mt-1">
              Track your upcoming and past turf reservations across every venue.
            </p>
          </div>
          {onRequestSignIn && (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="min-h-[48px] px-6 py-3 rounded-2xl bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 font-black text-sm inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              Sign In with Google
            </button>
          )}
        </div>
      ) : error && /session|auth|token|unauthorized/i.test(error) ? (
        <div className="bg-white dark:bg-zinc-900 rounded-[28px] p-8 border border-zinc-200 dark:border-zinc-800 text-center space-y-4">
          <Clock
            className="w-12 h-12 mx-auto text-zinc-500 dark:text-zinc-400"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-lg font-black text-zinc-900 dark:text-white">
              Sign in to view your bookings
            </h2>
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300 mt-1">
              Your session expired. Please sign in again to continue.
            </p>
          </div>
          {onRequestSignIn && (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="min-h-[48px] px-6 py-3 rounded-2xl bg-[#d9f99d] hover:bg-lime-300 text-zinc-950 font-black text-sm inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              Sign In with Google
            </button>
          )}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center py-14 text-center bg-white dark:bg-zinc-900 rounded-[28px] border border-zinc-200 dark:border-zinc-800 px-6">
          <Clock
            className="w-12 h-12 mb-3 text-zinc-400 dark:text-zinc-500"
            aria-hidden="true"
          />
          <p className="font-black text-sm text-zinc-900 dark:text-white">
            Unable to load bookings right now
          </p>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mt-1">
            Please refresh or try again in a moment.
          </p>
        </div>
      ) : sortedBookings.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center bg-white dark:bg-zinc-900 rounded-[28px] border border-zinc-200 dark:border-zinc-800">
          <Clock
            className="w-14 h-14 mb-4 text-zinc-400 dark:text-zinc-500"
            aria-hidden="true"
          />
          <p className="font-black text-sm uppercase tracking-wider text-zinc-700 dark:text-zinc-200">
            No bookings yet
          </p>
          <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300 mt-1">
            Explore published turfs on the Home tab to reserve your first slot.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {Object.entries(groupedBookings).map(([date, dayBookings]) => (
            <div key={date}>
              <DateSeparator date={date} />
              <div className="space-y-2.5">
                {dayBookings.map((booking) => (
                  <HistoryItem
                    key={`${booking.turfId || "turf"}-${booking.id}`}
                    booking={booking}
                    onClick={() => onBookingClick?.(booking)}
                  />
                ))}
              </div>
            </div>
          ))}

          {hasMore && onLoadMore && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={loadingMore}
                className="min-h-[48px] px-6 py-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm font-black text-zinc-900 dark:text-white inline-flex items-center gap-2 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              >
                {loadingMore ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading more...
                  </>
                ) : (
                  "Load more bookings"
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
