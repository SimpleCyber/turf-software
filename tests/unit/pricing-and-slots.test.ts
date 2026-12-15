import { describe, expect, it } from "vitest";
import { calculateBookingPrice } from "@/lib/pricing";
import { BadRequestError } from "@/lib/server/errors";
import {
  getOperatingHourBoundsUtc,
  getTurfLocalDate,
  getTurfLocalTimeParts,
  isPastSlot,
  isValidTimezone,
  resolveSlotWindowUtc,
  turfLocalSlotToUtc,
} from "@/lib/server/time";
import { toTurfLocalSlotHours } from "@/lib/server/turf-queries";

describe("canonical pricing & timezone slot calculations", () => {
  describe("calculateBookingPrice", () => {
    const baseTurf = {
      pricingDefaults: {
        cricket: 1200,
        football: 1500,
        badminton: 600,
      },
      paymentConfig: {
        upiId: "turf@okaxis",
        advancePaymentAmount: 70,
      },
    };

    it("resolves hourly rate priority: court.sportPrices -> court.pricePerHour -> turf.pricingDefaults", () => {
      const start = new Date("2026-12-20T10:00:00.000Z");
      const end = new Date("2026-12-20T11:30:00.000Z"); // 1.5h

      // 1. court.sportPrices[sport] takes precedence
      const bySportPrice = calculateBookingPrice({
        sport: "CRICKET",
        startTime: start,
        endTime: end,
        turf: baseTurf,
        court: {
          pricePerHour: 1000,
          sportPrices: { CRICKET: 1400 },
        },
      });
      expect(bySportPrice).toEqual({
        hourlyRate: 1400,
        durationHours: 1.5,
        totalAmount: 2100,
        reservationFee: 70,
        remainingAmount: 2030,
      });

      // 2. Falls back to court.pricePerHour when sportPrices lacks that sport
      const byCourtBase = calculateBookingPrice({
        sport: "FOOTBALL",
        startTime: start,
        endTime: end,
        turf: baseTurf,
        court: {
          pricePerHour: 1000,
          sportPrices: { CRICKET: 1400 },
        },
      });
      expect(byCourtBase).toEqual({
        hourlyRate: 1000,
        durationHours: 1.5,
        totalAmount: 1500,
        reservationFee: 70,
        remainingAmount: 1430,
      });

      // 3. Falls back to turf.pricingDefaults when no court is supplied
      const byTurfDefault = calculateBookingPrice({
        sport: "BADMINTON",
        startTime: start,
        endTime: end,
        turf: baseTurf,
        court: null,
      });
      expect(byTurfDefault).toEqual({
        hourlyRate: 600,
        durationHours: 1.5,
        totalAmount: 900,
        reservationFee: 70,
        remainingAmount: 830,
      });
    });

    it("handles 15-minute increments and caps reservationFee at totalAmount", () => {
      const start = Date.UTC(2026, 11, 20, 10, 0, 0);
      const end = Date.UTC(2026, 11, 20, 10, 15, 0); // 0.25h

      const result = calculateBookingPrice({
        sport: "BADMINTON",
        startTime: start,
        endTime: end,
        turf: {
          pricingDefaults: { cricket: 400, football: 400, badminton: 200 },
          paymentConfig: { upiId: "a@b", advancePaymentAmount: 100 },
        },
      });

      expect(result).toEqual({
        hourlyRate: 200,
        durationHours: 0.25,
        totalAmount: 50,
        reservationFee: 50,
        remainingAmount: 0,
      });
    });

    it("rejects non-15-minute increments and end <= start", () => {
      const start = Date.UTC(2026, 11, 20, 10, 0, 0);
      expect(() =>
        calculateBookingPrice({
          sport: "CRICKET",
          startTime: start,
          endTime: start,
          turf: baseTurf,
        }),
      ).toThrow();

      expect(() =>
        calculateBookingPrice({
          sport: "CRICKET",
          startTime: start,
          endTime: start + 20 * 60_000,
          turf: baseTurf,
        }),
      ).toThrow();
    });
  });

  describe("turf.timezone conversion (Intl.DateTimeFormat)", () => {
    it("validates IANA timezones cleanly", () => {
      expect(isValidTimezone("Asia/Kolkata")).toBe(true);
      expect(isValidTimezone("America/New_York")).toBe(true);
      expect(isValidTimezone("Mars/Olympus")).toBe(false);
      expect(isValidTimezone("")).toBe(false);
      expect(isValidTimezone(null)).toBe(false);
    });

    it("resolves turf-local date & fractional hours across midnight UTC rollovers", () => {
      // 2026-12-15T19:00:00Z = 2026-12-16 00:30 in Asia/Kolkata (+05:30)
      const instant = new Date("2026-12-15T19:00:00.000Z");
      expect(getTurfLocalDate(instant, "Asia/Kolkata")).toBe("2026-12-16");
      const istParts = getTurfLocalTimeParts(instant, "Asia/Kolkata");
      expect(istParts.hour).toBe(0);
      expect(istParts.minute).toBe(30);
      expect(istParts.fractionalHour).toBe(0.5);

      // Same instant is 2026-12-15 14:00 in America/New_York (EST -05:00)
      expect(getTurfLocalDate(instant, "America/New_York")).toBe("2026-12-15");
      const nyParts = getTurfLocalTimeParts(instant, "America/New_York");
      expect(nyParts.hour).toBe(14);
      expect(nyParts.minute).toBe(0);
    });

    it("converts turf-local slots to exact UTC timestamps across IST and DST zones", () => {
      // 06:00 Asia/Kolkata -> 00:30 UTC same day
      const istSlot = turfLocalSlotToUtc("2026-12-20", "06:00", "Asia/Kolkata");
      expect(istSlot.toISOString()).toBe("2026-12-20T00:30:00.000Z");

      // America/New_York winter (EST = UTC-5) vs summer (EDT = UTC-4)
      const nyWinter = turfLocalSlotToUtc(
        "2026-01-15",
        "10:00",
        "America/New_York",
      );
      expect(nyWinter.toISOString()).toBe("2026-01-15T15:00:00.000Z");

      const nySummer = turfLocalSlotToUtc(
        "2026-07-15",
        "10:00",
        "America/New_York",
      );
      expect(nySummer.toISOString()).toBe("2026-07-15T14:00:00.000Z");

      // 24:00 resolves to 00:00 of the next local day
      const istMidnight = turfLocalSlotToUtc(
        "2026-12-20",
        "24:00",
        "Asia/Kolkata",
      );
      expect(istMidnight.toISOString()).toBe("2026-12-20T18:30:00.000Z");
    });
  });

  describe("midnight 00:00 / 24:00 end times & operating hours", () => {
    it("normalizes 00:00 endTime to 24:00 and preserves 24:00 fractional endHour", () => {
      const windowFromZero = resolveSlotWindowUtc({
        dateStr: "2026-12-20",
        startTimeStr: "22:30",
        endTimeStr: "00:00",
        openHour: 6,
        closeHour: 24,
        timezone: "Asia/Kolkata",
      });

      const windowFrom24 = resolveSlotWindowUtc({
        dateStr: "2026-12-20",
        startTimeStr: "22:30",
        endTimeStr: "24:00",
        openHour: 6,
        closeHour: 24,
        timezone: "Asia/Kolkata",
      });

      expect(windowFromZero.startMinutes).toBe(22 * 60 + 30);
      expect(windowFromZero.endMinutes).toBe(24 * 60);
      expect(windowFromZero.startTime.getTime()).toBe(
        windowFrom24.startTime.getTime(),
      );
      expect(windowFromZero.endTime.getTime()).toBe(
        windowFrom24.endTime.getTime(),
      );

      const gridHours = toTurfLocalSlotHours(
        windowFromZero.startTime.getTime(),
        windowFromZero.endTime.getTime(),
        "Asia/Kolkata",
      );
      expect(gridHours).toEqual({ startHour: 22.5, endHour: 24 });
    });

    it("rejects slots outside operating hours or with invalid bounds", () => {
      expect(() =>
        resolveSlotWindowUtc({
          dateStr: "2026-12-20",
          startTimeStr: "05:30",
          endTimeStr: "06:30",
          openHour: 6,
          closeHour: 23,
          timezone: "Asia/Kolkata",
        }),
      ).toThrow(BadRequestError);

      expect(() =>
        resolveSlotWindowUtc({
          dateStr: "2026-12-20",
          startTimeStr: "22:00",
          endTimeStr: "00:00",
          openHour: 6,
          closeHour: 23,
          timezone: "Asia/Kolkata",
        }),
      ).toThrow(BadRequestError);

      expect(() =>
        getOperatingHourBoundsUtc("2026-12-20", 22, 22, "Asia/Kolkata"),
      ).toThrow(BadRequestError);

      const bounds = getOperatingHourBoundsUtc(
        "2026-12-20",
        6,
        24,
        "Asia/Kolkata",
      );
      expect(bounds.closeUtc.getTime() - bounds.openUtc.getTime()).toBe(
        18 * 60 * 60 * 1000,
      );
    });
  });

  describe("isPastSlot", () => {
    it("respects the 60-second tolerance window before marking a slot past", () => {
      const now = new Date("2026-12-20T12:00:00.000Z");
      const withinTolerance = new Date(now.getTime() - 30_000);
      const pastTolerance = new Date(now.getTime() - 61_000);
      const futureSlot = new Date(now.getTime() + 60_000);

      expect(isPastSlot(withinTolerance, now)).toBe(false);
      expect(isPastSlot(pastTolerance, now)).toBe(true);
      expect(isPastSlot(futureSlot, now)).toBe(false);
    });
  });
});
