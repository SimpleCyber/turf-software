"use client";

import { Search, X, Compass, Loader2, RefreshCw } from "lucide-react";
import TurfCard from "./TurfCard";
import type { TurfSummaryCard } from "@/app/types";

type HomeViewProps = {
  recentTurfs: TurfSummaryCard[];
  recentLoading: boolean;
  publishedTurfs: TurfSummaryCard[];
  publishedLoading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  publishedError: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onLoadMore: () => void;
  onRetryPublished: () => void;
};

function TurfCardSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`bg-white dark:bg-zinc-900 rounded-[28px] overflow-hidden border border-zinc-200 dark:border-zinc-800 animate-pulse ${
        compact ? "min-w-[260px] max-w-[280px] shrink-0" : "w-full"
      }`}
    >
      <div className="h-44 m-2 rounded-[22px] bg-zinc-200 dark:bg-zinc-800" />
      <div className="px-4 pb-4 pt-1 space-y-3">
        <div className="space-y-2">
          <div className="h-5 w-3/4 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-3.5 w-1/2 rounded-lg bg-zinc-100 dark:bg-zinc-800/70" />
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <div className="h-5 w-16 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-8 w-20 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </div>
    </div>
  );
}

/**
 * Multi-tenant end-user discovery home view:
 * 1. Search bar filtering published turfs by name, city, or sport.
 * 2. Recently Visited Turfs (up to 8 cards, replacing legacy static Turf Categories).
 * 3. Published Turfs paginated discovery grid (`limit = 12` + Load more).
 */
export default function HomeView({
  recentTurfs,
  recentLoading,
  publishedTurfs,
  publishedLoading,
  loadingMore,
  hasMore,
  publishedError,
  searchQuery,
  onSearchChange,
  onLoadMore,
  onRetryPublished,
}: HomeViewProps) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-32 space-y-7">
      {/* Search */}
      <section aria-label="Search turfs">
        <div className="max-w-xl">
          <label htmlFor="home-turf-search" className="sr-only">
            Search turfs by name, city, or sport
          </label>
          <div className="relative flex items-center">
            <div
              aria-hidden="true"
              className="absolute left-3 flex items-center pointer-events-none"
            >
              <div className="w-8 h-8 bg-[#d9f99d] rounded-full flex items-center justify-center">
                <Search className="w-4 h-4 text-zinc-950" />
              </div>
            </div>
            <input
              id="home-turf-search"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search turf, city, or sport..."
              className="w-full min-h-[48px] bg-white dark:bg-zinc-900 rounded-full py-3 pl-13 pr-11 shadow-sm border border-zinc-200 dark:border-zinc-800 focus:ring-2 focus:ring-lime-600 outline-none text-sm font-medium text-zinc-900 dark:text-white placeholder:text-zinc-500 dark:placeholder:text-zinc-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear search query"
                className="absolute right-2 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Published Turfs */}
      <section aria-labelledby="published-turfs-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="published-turfs-heading"
            className="text-lg font-black text-zinc-900 dark:text-white"
          >
            {searchQuery.trim()
              ? `Results for "${searchQuery.trim()}"`
              : "Turfs"}
          </h2>
        </div>

        {publishedLoading ? (
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
            aria-busy="true"
          >
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <TurfCardSkeleton key={i} />
            ))}
          </div>
        ) : publishedError ? (
          <div className="bg-white dark:bg-zinc-900 rounded-[24px] p-8 text-center border border-zinc-200 dark:border-zinc-800 space-y-3">
            <p className="text-sm font-black text-zinc-900 dark:text-white">
              Unable to load turfs right now
            </p>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Please try again in a moment.
            </p>
            <button
              type="button"
              onClick={onRetryPublished}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-black text-zinc-900 dark:text-white inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : publishedTurfs.length === 0 ? (
          <div className="bg-white dark:bg-zinc-900 rounded-[24px] p-10 text-center border border-zinc-200 dark:border-zinc-800">
            <p className="text-base font-black text-zinc-900 dark:text-white">
              No published turfs found
            </p>
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300 mt-1">
              {searchQuery.trim()
                ? "Try clearing or changing your search terms."
                : "Be the first to list a turf on the platform."}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {publishedTurfs.map((turf, idx) => (
                <TurfCard
                  key={turf.turfId}
                  turf={turf}
                  priority={idx === 0}
                />
              ))}
            </div>

            {hasMore && (
              <div className="pt-4 flex justify-center">
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={loadingMore}
                  className="min-h-[48px] px-6 py-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-sm font-black text-zinc-900 dark:text-white hover:border-lime-500 transition-colors inline-flex items-center gap-2 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading more turfs...
                    </>
                  ) : (
                    "Load more turfs"
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Recently Visited Turfs (rendered below Published Turfs to prevent CLS) */}
      {(recentLoading || recentTurfs.length > 0) && (
        <section aria-labelledby="recent-turfs-heading" className="space-y-3">
          <h2
            id="recent-turfs-heading"
            className="text-lg font-black text-zinc-900 dark:text-white"
          >
            Recently Visited
          </h2>

          {recentLoading ? (
            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2" aria-busy="true">
              {[1, 2, 3].map((i) => (
                <TurfCardSkeleton key={i} compact />
              ))}
            </div>
          ) : (
            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
              {recentTurfs.slice(0, 8).map((turf) => (
                <TurfCard key={turf.turfId} turf={turf} compact />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
