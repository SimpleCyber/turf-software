"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Booking } from "@/app/types";
import { getAdminBookings } from "@/services/adminService";
import { ApiError } from "@/services/apiClient";
import { getTurfAvailability } from "@/services/turfService";
import type { SerializedBooking } from "@/types/firebase";

export interface UseBookingsOptions {
  turfId?: string | null;
  date?: string;
  mode?: "public" | "admin";
  timezone?: string;
  enabled?: boolean;
  pollIntervalMs?: number;
}

export interface UseBookingsResult {
  groundBookings: Record<string, Booking[]>;
  allBookings: Booking[];
  bookings: Booking[];
  loading: boolean;
  error: string | null;
  canViewPayments: boolean;
  refresh: () => Promise<void>;
}

function getTodayDateString(timezone: string): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    return formatter.format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function toFractionalHourInTimezone(ms: number, timezone: string): number {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
    });
    const parts = formatter.formatToParts(new Date(ms));
    const hourRaw = Number(
      parts.find((p) => p.type === "hour")?.value ?? "0",
    );
    const minute = Number(
      parts.find((p) => p.type === "minute")?.value ?? "0",
    );
    const hour = hourRaw === 24 ? 0 : hourRaw;
    return hour + minute / 60;
  } catch {
    const d = new Date(ms);
    return d.getHours() + d.getMinutes() / 60;
  }
}

function serializeBookingToClient(
  item: SerializedBooking,
  timezone: string,
): Booking {
  const startHour = toFractionalHourInTimezone(item.startTime, timezone);
  const rawEndHour = toFractionalHourInTimezone(item.endTime, timezone);
  const endHour =
    rawEndHour === 0 && item.endTime > item.startTime ? 24 : rawEndHour;

  return {
    id: item.id,
    turfId: item.turfId,
    turfName: item.turfName,
    turfSlug: item.turfSlug,
    userId: item.userId,
    userName: item.userName,
    userPhone: item.userPhone,
    userPhotoUrl: item.userPhotoUrl,
    sport: item.sport,
    startTime: startHour,
    endTime: endHour,
    startTimestamp: item.startTime,
    endTimestamp: item.endTime,
    amount: item.totalAmount,
    courtId: item.courtId,
    date: item.date,
    status: item.status,
    totalAmount: item.totalAmount,
    reservationFee: item.reservationFee,
    remainingAmount: item.remainingAmount,
    isRemainingPaid: item.isRemainingPaid,
    paymentScreenshotUrl: item.paymentScreenshotUrl,
    paymentStatus: item.paymentStatus,
    rejectionReason: item.rejectionReason,
    isAdminBooking: item.isAdminBooking,
  };
}

function groupBookingsBySport(bookings: Booking[]): Record<string, Booking[]> {
  const grouped: Record<string, Booking[]> = {};
  for (const booking of bookings) {
    const sportUpper = String(booking.sport ?? "").toUpperCase();
    const key = sportUpper === "BADMINTON" ? "Badminton" : "Football";
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(booking);
  }
  return grouped;
}

/**
 * Bounded turf-scoped bookings/availability hook.
 * Replaces legacy unscoped `collection(db, "bookings")` & `collection(db, "users")` scans
 * with single-turf, single-date API queries (`GET /api/turfs/[turfId]/availability` or `/bookings`).
 */
export function useBookings(
  options: UseBookingsOptions = {},
): UseBookingsResult {
  const {
    turfId,
    date,
    mode = "public",
    timezone = "Asia/Kolkata",
    enabled = true,
    pollIntervalMs = 0,
  } = options;

  const targetDate = useMemo(
    () => date || getTodayDateString(timezone),
    [date, timezone],
  );

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(enabled && turfId));
  const [error, setError] = useState<string | null>(null);
  const [canViewPayments, setCanViewPayments] = useState<boolean>(false);

  const fetchBookings = useCallback(async (silent = false) => {
    if (!enabled || !turfId) {
      setBookings([]);
      setLoading(false);
      setError(null);
      return;
    }

    if (!silent) {
      setLoading(true);
    }
    setError(null);

    try {
      if (mode === "admin") {
        const res = await getAdminBookings(turfId, {
          date: targetDate,
          limit: 50,
        });
        setCanViewPayments(Boolean(res.canViewPayments));
        setBookings(
          res.bookings.map((b) => serializeBookingToClient(b, timezone)),
        );
      } else {
        const res = await getTurfAvailability(turfId, targetDate);
        setCanViewPayments(false);
        setBookings(
          res.slots.map((slot, index) => ({
            id: `slot_${res.date}_${slot.courtId}_${slot.startHour}_${slot.endHour}_${index}`,
            turfId,
            courtId: slot.courtId,
            sport: slot.sport,
            date: res.date,
            startTime: slot.startHour,
            endTime: slot.endHour,
            status: slot.status,
            ...(slot.userId ? { userId: slot.userId } : {}),
            ...(slot.userPhotoUrl ? { userPhotoUrl: slot.userPhotoUrl } : {}),
          })),
        );
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to load bookings");
      }
    } finally {
      setLoading(false);
    }
  }, [enabled, turfId, mode, targetDate, timezone]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) {
          return fetchBookings();
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [fetchBookings]);

  useEffect(() => {
    if (!enabled || !turfId || pollIntervalMs <= 0) {
      return;
    }
    const timer = setInterval(() => {
      void fetchBookings(true);
    }, pollIntervalMs);
    return () => clearInterval(timer);
  }, [enabled, turfId, pollIntervalMs, fetchBookings]);

  const groundBookings = useMemo(
    () => groupBookingsBySport(bookings),
    [bookings],
  );

  return {
    groundBookings,
    allBookings: bookings,
    bookings,
    loading,
    error,
    canViewPayments,
    refresh: () => fetchBookings(true),
  };
}
