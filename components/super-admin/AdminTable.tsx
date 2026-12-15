"use client";

import Link from "next/link";
import { Building2, ExternalLink, Loader2 } from "lucide-react";
import type {
  SubscriptionStatus,
  SuperAdminTurfSummary,
  TurfStatus,
} from "@/types/firebase";

interface AdminTableProps {
  turfs: SuperAdminTurfSummary[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  onSelectTurf?: (turf: SuperAdminTurfSummary) => void;
}

function formatDate(ms: number | null | undefined): string {
  if (!ms) return "—";
  try {
    return new Date(ms).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

function turfStatusBadge(status: TurfStatus) {
  if (status === "published") {
    return "bg-lime-100 dark:bg-lime-900/30 text-lime-900 dark:text-lime-300 border-lime-300 dark:border-lime-800";
  }
  if (status === "suspended") {
    return "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300 border-red-300 dark:border-red-800";
  }
  return "bg-amber-100 dark:bg-amber-900/30 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-800";
}

function subscriptionBadge(status: SubscriptionStatus) {
  if (status === "active") {
    return "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-900 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800";
  }
  if (status === "pending") {
    return "bg-blue-100 dark:bg-blue-900/30 text-blue-900 dark:text-blue-300 border-blue-300 dark:border-blue-800";
  }
  if (status === "failed" || status === "on_hold") {
    return "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300 border-red-300 dark:border-red-800";
  }
  return "bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700";
}

/**
 * Strictly read-only paginated platform turf inspection table (`SPEC.md §3.2`).
 * Renders mobile-friendly cards on narrow viewports (< md) and a full semantic
 * table on wider screens so there is zero horizontal overflow at 375px and 1280px.
 */
export default function AdminTable({
  turfs,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
  onSelectTurf,
}: AdminTableProps) {
  return (
    <section
      aria-labelledby="platform-turfs-heading"
      className="bg-white dark:bg-zinc-900 rounded-[28px] p-5 sm:p-7 shadow-sm border border-zinc-200 dark:border-zinc-800 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#d9f99d] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5 text-zinc-950" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="platform-turfs-heading"
              className="text-lg font-black text-zinc-900 dark:text-white"
            >
              Registered Turfs ({turfs.length})
            </h2>
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
              Read-only directory sorted by newest onboarding first
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading turfs">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-16 rounded-2xl bg-zinc-100 dark:bg-zinc-800 animate-pulse"
            />
          ))}
        </div>
      ) : turfs.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 text-center">
          <p className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
            No turfs match the selected filter.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile card layout (prevents horizontal overflow at 375px) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {turfs.map((turf) => (
              <article
                key={turf.id}
                className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/40 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-zinc-900 dark:text-white truncate">
                      {turf.name}
                    </h3>
                    <p className="text-xs font-mono text-zinc-600 dark:text-zinc-300 truncate">
                      /t/{turf.slug}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-black uppercase border ${turfStatusBadge(turf.status)}`}
                  >
                    {turf.status}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                  <div>
                    <dt className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                      City
                    </dt>
                    <dd className="font-bold text-zinc-900 dark:text-white">
                      {turf.city || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                      Courts
                    </dt>
                    <dd className="font-bold text-zinc-900 dark:text-white">
                      {turf.courtCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                      Subscription
                    </dt>
                    <dd className="mt-0.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-black uppercase border ${subscriptionBadge(turf.subscriptionStatus)}`}
                      >
                        {turf.subscriptionStatus}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                      Period End
                    </dt>
                    <dd className="font-bold text-zinc-900 dark:text-white">
                      {formatDate(turf.currentPeriodEnd)}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 uppercase">
                      Owner Email
                    </dt>
                    <dd className="font-medium text-zinc-800 dark:text-zinc-200 break-all">
                      {turf.ownerEmail || "—"}
                    </dd>
                  </div>
                </dl>
                <div className="flex items-center justify-between pt-1 border-t border-zinc-200 dark:border-zinc-800 gap-2">
                  <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                    Created {formatDate(turf.createdAt)}
                  </span>
                  <div className="flex items-center gap-2">
                    {onSelectTurf && (
                      <button
                        type="button"
                        onClick={() => onSelectTurf(turf)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-black"
                      >
                        Details
                      </button>
                    )}
                    {turf.status === "published" && (
                      <Link
                        href={`/t/${turf.slug}`}
                        className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-black text-lime-800 dark:text-lime-300"
                      >
                        <span>View</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Desktop semantic inspection table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <caption className="sr-only">
                Platform turfs inspection table showing slug, city, court count,
                publication status, subscription status, period end, owner email,
                and creation date
              </caption>
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                  <th scope="col" className="py-3 pr-4">
                    Turf Name
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Slug
                  </th>
                  <th scope="col" className="py-3 px-3">
                    City
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Courts
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Status
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Subscription
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Period End
                  </th>
                  <th scope="col" className="py-3 px-3">
                    Owner Email
                  </th>
                  <th scope="col" className="py-3 pl-3 text-right">
                    Created At
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
                {turfs.map((turf) => (
                  <tr
                    key={turf.id}
                    className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="py-4 pr-4 font-black text-zinc-900 dark:text-white">
                      {turf.name}
                    </td>
                    <td className="py-4 px-3 font-mono text-zinc-700 dark:text-zinc-300">
                      {turf.status === "published" ? (
                        <Link
                          href={`/t/${turf.slug}`}
                          className="inline-flex items-center gap-1 text-lime-800 dark:text-lime-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 rounded"
                        >
                          <span>/t/{turf.slug}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span>/t/{turf.slug}</span>
                      )}
                    </td>
                    <td className="py-4 px-3 font-medium text-zinc-700 dark:text-zinc-300">
                      {turf.city || "—"}
                    </td>
                    <td className="py-4 px-3 font-bold text-zinc-900 dark:text-white">
                      {turf.courtCount}
                    </td>
                    <td className="py-4 px-3">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-black uppercase border ${turfStatusBadge(turf.status)}`}
                      >
                        {turf.status}
                      </span>
                    </td>
                    <td className="py-4 px-3">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-black uppercase border ${subscriptionBadge(turf.subscriptionStatus)}`}
                      >
                        {turf.subscriptionStatus}
                      </span>
                    </td>
                    <td className="py-4 px-3 font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                      {formatDate(turf.currentPeriodEnd)}
                    </td>
                    <td className="py-4 px-3 font-medium text-zinc-700 dark:text-zinc-300">
                      <p className="truncate max-w-[180px]">
                        {turf.ownerEmail || "—"}
                      </p>
                      {turf.ownerPhone && (
                        <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                          {turf.ownerPhone}
                        </p>
                      )}
                    </td>
                    <td className="py-4 pl-3 text-right font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span>{formatDate(turf.createdAt)}</span>
                        {onSelectTurf && (
                          <button
                            type="button"
                            onClick={() => onSelectTurf(turf)}
                            className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-[11px] font-black text-zinc-900 dark:text-white"
                          >
                            Inspect
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {hasMore && (
        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
            className="min-h-[44px] px-6 py-2.5 rounded-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600"
          >
            {loadingMore ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Loading More...</span>
              </>
            ) : (
              <span>Load More Turfs</span>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
