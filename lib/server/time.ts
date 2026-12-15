import { BadRequestError } from "@/lib/server/errors";

export const DEFAULT_TIMEZONE = "Asia/Kolkata";

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;

/**
 * Validates an IANA timezone string using `Intl.DateTimeFormat`.
 */
export function isValidTimezone(tz: string | null | undefined): boolean {
  if (!tz || typeof tz !== "string" || !tz.trim()) {
    return false;
  }

  try {
    Intl.DateTimeFormat("en-US", { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

function assertValidDateParts(dateStr: string): {
  year: number;
  month: number;
  day: number;
} {
  const match = DATE_PATTERN.exec(dateStr);
  if (!match) {
    throw new BadRequestError("Date must be in YYYY-MM-DD format");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));

  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() + 1 !== month ||
    probe.getUTCDate() !== day
  ) {
    throw new BadRequestError("Invalid calendar date");
  }

  return { year, month, day };
}

/**
 * Parses `HH:mm` into `{ hour, minute, totalMinutes }`.
 * Allows `24:00` for midnight end-of-day bounds.
 */
export function parseTimeHHmm(timeStr: string): {
  hour: number;
  minute: number;
  totalMinutes: number;
} {
  const match = TIME_PATTERN.exec(timeStr);
  if (!match) {
    throw new BadRequestError("Time must be in HH:mm format");
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);

  if (hour === 24 && minute === 0) {
    return { hour: 24, minute: 0, totalMinutes: 24 * 60 };
  }

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new BadRequestError("Invalid time value");
  }

  return { hour, minute, totalMinutes: hour * 60 + minute };
}

/**
 * Checks whether minutes represent a valid 15-minute booking increment.
 */
export function is15MinIncrement(totalMinutes: number): boolean {
  return Number.isInteger(totalMinutes) && totalMinutes % 15 === 0;
}

/**
 * Extracts year/month/day/hour/minute in the given IANA timezone.
 */
export function getTurfLocalTimeParts(
  date: Date = new Date(),
  timezone: string = DEFAULT_TIMEZONE,
): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  date: string;
  fractionalHour: number;
} {
  const tz = isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const rawHour = Number(map.hour);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(map.minute);

  const dateStr = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  return {
    year,
    month,
    day,
    hour,
    minute,
    date: dateStr,
    fractionalHour: hour + minute / 60,
  };
}

/**
 * Resolves the turf-local calendar date (`YYYY-MM-DD`) for a given UTC Date.
 */
export function getTurfLocalDate(
  date: Date = new Date(),
  timezone: string = DEFAULT_TIMEZONE,
): string {
  return getTurfLocalTimeParts(date, timezone).date;
}

/**
 * Computes timezone offset in milliseconds (local - UTC) at the given instant.
 */
function getTimezoneOffsetMs(utcMs: number, timezone: string): number {
  const parts = getTurfLocalTimeParts(new Date(utcMs), timezone);
  const localAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    0,
    0,
  );
  return localAsUtc - utcMs;
}

/**
 * Converts a turf-local `(YYYY-MM-DD, HH:mm)` slot into an exact UTC `Date`
 * using `Intl.DateTimeFormat` with two-pass offset refinement for DST accuracy.
 * Supports `"24:00"` as `00:00` of the following calendar day.
 */
export function turfLocalSlotToUtc(
  dateStr: string,
  timeStr: string,
  timezone: string = DEFAULT_TIMEZONE,
): Date {
  if (!isValidTimezone(timezone)) {
    throw new BadRequestError("Invalid turf timezone");
  }

  const { year, month, day } = assertValidDateParts(dateStr);
  const { hour, minute } = parseTimeHHmm(timeStr);

  const targetAsUtc =
    hour === 24
      ? Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0)
      : Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  // Two-pass offset lookup converges cleanly across DST boundaries.
  const firstOffset = getTimezoneOffsetMs(targetAsUtc, timezone);
  const firstGuess = targetAsUtc - firstOffset;
  const secondOffset = getTimezoneOffsetMs(firstGuess, timezone);
  return new Date(targetAsUtc - secondOffset);
}

/**
 * Returns UTC `[openUtc, closeUtc]` bounds for a turf's operating hours on `dateStr`.
 */
export function getOperatingHourBoundsUtc(
  dateStr: string,
  openHour: number,
  closeHour: number,
  timezone: string = DEFAULT_TIMEZONE,
): { openUtc: Date; closeUtc: Date } {
  if (
    !Number.isInteger(openHour) ||
    !Number.isInteger(closeHour) ||
    openHour < 0 ||
    openHour > 23 ||
    closeHour < 1 ||
    closeHour > 24 ||
    closeHour <= openHour
  ) {
    throw new BadRequestError("Invalid turf operating hours");
  }

  const openStr = `${String(openHour).padStart(2, "0")}:00`;
  const closeStr = `${String(closeHour).padStart(2, "0")}:00`;

  return {
    openUtc: turfLocalSlotToUtc(dateStr, openStr, timezone),
    closeUtc: turfLocalSlotToUtc(dateStr, closeStr, timezone),
  };
}

export interface ResolveSlotWindowInput {
  dateStr: string;
  startTimeStr: string;
  endTimeStr: string;
  openHour: number;
  closeHour: number;
  timezone?: string;
}

/**
 * Validates and converts a booking window `(dateStr, startTimeStr -> endTimeStr)`
 * into UTC timestamps, handling midnight (`00:00` / `24:00`) end times cleanly.
 */
export function resolveSlotWindowUtc({
  dateStr,
  startTimeStr,
  endTimeStr,
  openHour,
  closeHour,
  timezone = DEFAULT_TIMEZONE,
}: ResolveSlotWindowInput): {
  startTime: Date;
  endTime: Date;
  startMinutes: number;
  endMinutes: number;
} {
  const start = parseTimeHHmm(startTimeStr);
  const rawEnd = parseTimeHHmm(endTimeStr);

  // Normalize "00:00" end times after a non-midnight start to 24:00.
  const normalizedEndMinutes =
    rawEnd.totalMinutes === 0 && start.totalMinutes > 0
      ? 24 * 60
      : rawEnd.totalMinutes;
  const normalizedEndStr =
    normalizedEndMinutes === 24 * 60 ? "24:00" : endTimeStr;

  if (
    !is15MinIncrement(start.totalMinutes) ||
    !is15MinIncrement(normalizedEndMinutes)
  ) {
    throw new BadRequestError(
      "Booking times must be in 15-minute increments",
    );
  }

  if (normalizedEndMinutes <= start.totalMinutes) {
    throw new BadRequestError("End time must be after start time");
  }

  if (
    start.totalMinutes < openHour * 60 ||
    normalizedEndMinutes > closeHour * 60
  ) {
    throw new BadRequestError(
      `Booking slot must fall within turf operating hours (${openHour}:00 - ${closeHour}:00)`,
    );
  }

  const startTimeUtc = turfLocalSlotToUtc(dateStr, startTimeStr, timezone);
  const endTimeUtc = turfLocalSlotToUtc(dateStr, normalizedEndStr, timezone);

  if (endTimeUtc.getTime() <= startTimeUtc.getTime()) {
    throw new BadRequestError("Invalid booking slot window for turf timezone");
  }

  const resolvedStart = getTurfLocalTimeParts(startTimeUtc, timezone);
  const resolvedEnd = getTurfLocalTimeParts(endTimeUtc, timezone);
  const { year, month, day } = assertValidDateParts(dateStr);
  const expectedEndDate =
    normalizedEndMinutes === 24 * 60
      ? new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10)
      : dateStr;
  const expectedEndHour =
    normalizedEndMinutes === 24 * 60
      ? 0
      : Math.floor(normalizedEndMinutes / 60);
  const expectedEndMinute =
    normalizedEndMinutes === 24 * 60 ? 0 : normalizedEndMinutes % 60;

  const startMatches =
    resolvedStart.date === dateStr &&
    resolvedStart.hour === start.hour &&
    resolvedStart.minute === start.minute;
  const endMatches =
    resolvedEnd.date === expectedEndDate &&
    resolvedEnd.hour === expectedEndHour &&
    resolvedEnd.minute === expectedEndMinute;
  const elapsedMinutes = Math.round(
    (endTimeUtc.getTime() - startTimeUtc.getTime()) / 60_000,
  );

  if (
    !startMatches ||
    !endMatches ||
    elapsedMinutes <= 0 ||
    elapsedMinutes % 15 !== 0
  ) {
    throw new BadRequestError("Invalid booking slot window for turf timezone");
  }

  return {
    startTime: startTimeUtc,
    endTime: endTimeUtc,
    startMinutes: start.totalMinutes,
    endMinutes: normalizedEndMinutes,
  };
}

/**
 * Rejects slots that started more than `toleranceMs` (default 60s) in the past.
 */
export function isPastSlot(
  slotStartUtc: Date,
  now: Date = new Date(),
  toleranceMs = 60_000,
): boolean {
  return slotStartUtc.getTime() < now.getTime() - toleranceMs;
}
