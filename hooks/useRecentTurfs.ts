"use client";

import { useCallback, useEffect, useState } from "react";
import type { TurfSummaryCard } from "@/app/types";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchUserRecentTurfs,
  readGuestRecentTurfs,
  reconcileRecentTurfs,
  recordRecentTurfVisit,
} from "@/lib/recentTurfs";
import { isE2ETestModeEnabled } from "@/services/apiClient";

export interface UseRecentTurfsResult {
  recentTurfs: TurfSummaryCard[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  recordVisit: (turf: TurfSummaryCard) => Promise<void>;
}

/**
 * Loads the signed-in user's or guest's up to 8 most recently visited turfs,
 * reconciles them against live published status via `GET /api/turfs?ids=...`,
 * and automatically hides turfs that are unpublished or suspended.
 */
export function useRecentTurfs(): UseRecentTurfsResult {
  const { user, loading: authLoading } = useAuth();
  const [recentTurfs, setRecentTurfs] = useState<TurfSummaryCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRecentTurfs = useCallback(async () => {
    if (authLoading) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      let rawEntries: TurfSummaryCard[] = [];

      if (user && !isE2ETestModeEnabled()) {
        try {
          rawEntries = await fetchUserRecentTurfs(user.uid);
        } catch {
          rawEntries = readGuestRecentTurfs();
        }
      } else {
        rawEntries = readGuestRecentTurfs();
      }

      const reconciled = await reconcileRecentTurfs(rawEntries);
      setRecentTurfs(reconciled);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load recent turfs",
      );
      setRecentTurfs([]);
    } finally {
      setLoading(false);
    }
  }, [authLoading, user]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          return loadRecentTurfs();
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [loadRecentTurfs]);

  const recordVisit = useCallback(
    async (turf: TurfSummaryCard) => {
      await recordRecentTurfVisit(turf, user?.uid ?? null);
      await loadRecentTurfs();
    },
    [user?.uid, loadRecentTurfs],
  );

  return {
    recentTurfs,
    loading,
    error,
    refresh: loadRecentTurfs,
    recordVisit,
  };
}
