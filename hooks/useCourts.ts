"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/services/apiClient";
import { getAdminCourts, type SerializedCourt } from "@/services/courtService";
import { getTurfBySlug } from "@/services/turfService";
import type { PublicCourtProjection } from "@/types/firebase";

export type HookCourt = PublicCourtProjection | SerializedCourt;

export interface UseCourtsOptions {
  turfId?: string | null;
  slug?: string | null;
  mode?: "public" | "admin";
  initialCourts?: HookCourt[];
  enabled?: boolean;
}

export interface UseCourtsResult {
  courts: HookCourt[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

/**
 * Bounded turf-scoped courts hook.
 * Loads courts for a single turf via `/api/turfs/[turfId]/courts` (admin mode)
 * or `/api/turfs/by-slug/[slug]` (public mode), avoiding global `courts` scans.
 */
export function useCourts(options: UseCourtsOptions = {}): UseCourtsResult {
  const {
    turfId,
    slug,
    mode = "admin",
    initialCourts,
    enabled = true,
  } = options;

  const [courts, setCourts] = useState<HookCourt[]>(initialCourts ?? []);
  const [loading, setLoading] = useState<boolean>(
    Boolean(enabled && !initialCourts && (turfId || slug)),
  );
  const [error, setError] = useState<string | null>(null);

  const fetchCourts = useCallback(async (silent = false) => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    if (mode === "admin" && turfId) {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const list = await getAdminCourts(turfId);
        setCourts(list);
      } catch (err) {
        setError(
          err instanceof ApiError || err instanceof Error
            ? err.message
            : "Failed to load courts",
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === "public" && slug) {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const turf = await getTurfBySlug(slug);
        if (turf.status === "published") {
          setCourts(turf.courts);
        } else {
          setCourts([]);
        }
      } catch (err) {
        setError(
          err instanceof ApiError || err instanceof Error
            ? err.message
            : "Failed to load courts",
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    if (initialCourts) {
      setCourts(initialCourts);
    } else {
      setCourts([]);
    }
    setLoading(false);
  }, [enabled, mode, turfId, slug, initialCourts]);

  useEffect(() => {
    if (initialCourts) {
      return;
    }
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          return fetchCourts();
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [fetchCourts, initialCourts]);

  return {
    courts: initialCourts ?? courts,
    loading: initialCourts ? false : loading,
    error,
    refresh: () => fetchCourts(true),
  };
}
