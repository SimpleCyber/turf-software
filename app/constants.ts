import type { SportType } from "./types";

/**
 * Shared platform sport presentation metadata.
 * Legacy single-tenant `TURFS` and `CATEGORIES` hardcoded arrays have been removed.
 */
export const SPORT_DISPLAY_META: Record<
  SportType,
  { label: string; emoji: string; fallbackImage: string }
> = {
  FOOTBALL: {
    label: "Football",
    emoji: "⚽",
    fallbackImage: "/football_turf.png",
  },
  CRICKET: {
    label: "Cricket",
    emoji: "🏏",
    fallbackImage: "/cricket_header.png",
  },
  BADMINTON: {
    label: "Badminton",
    emoji: "🏸",
    fallbackImage: "/badminton_turf.png",
  },
  "SWIMMING POOL": {
    label: "Swimming Pool",
    emoji: "🏊",
    fallbackImage: "/football_turf.png",
  },
};

export const PLATFORM_NAME = "TurfFlow";
export const DEFAULT_TURF_IMAGE = "/football_header.png";
