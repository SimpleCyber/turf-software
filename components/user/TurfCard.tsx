"use client";

import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import type { TurfSummaryCard } from "@/app/types";
import { DEFAULT_TURF_IMAGE, SPORT_DISPLAY_META } from "@/app/constants";

type TurfCardProps = {
  turf: TurfSummaryCard;
  compact?: boolean;
  priority?: boolean;
};

function optimizeCoverUrl(url: string): string {
  if (!url || !url.includes("res.cloudinary.com/")) return url;
  if (url.includes("/image/upload/f_auto")) return url;
  return url.replace("/image/upload/", "/image/upload/f_auto,q_auto,w_720,c_limit/");
}

/**
 * Accessible multi-tenant turf card rendered as a native `<Link>` to `/t/[slug]`.
 * Displays turf cover image, name, city, sports badges, starting hourly price, and Book Now CTA.
 */
export default function TurfCard({
  turf,
  compact = false,
  priority = false,
}: TurfCardProps) {
  const coverSrc = optimizeCoverUrl(turf.coverImage || DEFAULT_TURF_IMAGE);
  const href = `/t/${encodeURIComponent(turf.slug)}`;

  return (
    <Link
      href={href}
      className={`group flex flex-col bg-white dark:bg-zinc-900 rounded-[28px] overflow-hidden shadow-sm border border-zinc-200 dark:border-zinc-800 hover:border-lime-500 dark:hover:border-lime-400 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-600 ${
        compact ? "min-w-[260px] max-w-[280px] shrink-0" : "w-full"
      }`}
    >
      <div className="relative h-44 m-2 rounded-[22px] overflow-hidden bg-zinc-100 dark:bg-zinc-800">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverSrc}
          alt={turf.name}
          width={640}
          height={360}
          loading={priority ? "eager" : "lazy"}
          decoding={priority ? "sync" : "async"}
          fetchPriority={priority ? "high" : "auto"}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />
        <div className="absolute bottom-2.5 left-2.5 flex flex-wrap gap-1.5">
          {(turf.sports || []).slice(0, 3).map((sport) => {
            const meta = SPORT_DISPLAY_META[sport];
            return (
              <span
                key={sport}
                className="px-2.5 py-1 rounded-full bg-white/95 dark:bg-zinc-900/95 text-[11px] font-black text-zinc-900 dark:text-white shadow-sm"
              >
                {meta ? `${meta.emoji} ${meta.label}` : sport}
              </span>
            );
          })}
        </div>
      </div>

      <div className="px-4 pb-4 pt-1 flex-1 flex flex-col justify-between gap-3">
        <div>
          <h3 className="font-black text-lg text-zinc-900 dark:text-white leading-snug line-clamp-1">
            {turf.name}
          </h3>
          <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300 mt-1 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-lime-700 dark:text-lime-400" aria-hidden="true" />
            <span className="truncate">{turf.city || "Location available"}</span>
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <span className="font-black text-base text-zinc-900 dark:text-white">
            ₹{turf.minPrice}
            <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400">
              /hr
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#d9f99d] text-zinc-950 text-xs font-black group-hover:bg-lime-300 transition-colors">
            Book
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
