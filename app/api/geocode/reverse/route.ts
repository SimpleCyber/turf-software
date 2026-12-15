import { NextResponse } from "next/server";
import {
  BadRequestError,
  ServiceUnavailableError,
  toErrorResponse,
} from "@/lib/server/errors";

interface NominatimAddress {
  road?: string;
  suburb?: string;
  neighbourhood?: string;
  residential?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  county?: string;
  state?: string;
  country?: string;
  postcode?: string;
}

interface NominatimResponse {
  display_name?: string;
  address?: NominatimAddress;
}

/**
 * GET /api/geocode/reverse?lat=...&lng=...
 *
 * Reverse-geocodes coordinates via OpenStreetMap Nominatim with timeout and
 * compliant `User-Agent` header for onboarding location auto-detection.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const lat = Number(searchParams.get("lat"));
    const lng = Number(searchParams.get("lng"));

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      throw new BadRequestError("Valid lat and lng query parameters are required");
    }

    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat,
    )}&lon=${encodeURIComponent(lng)}&addressdetails=1`;

    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          "User-Agent": "TurfSaaS/1.0 (https://turf-software.local)",
          "Accept-Language": "en",
        },
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new ServiceUnavailableError(
        "Reverse geocoding service timed out",
        "GEOCODE_UNAVAILABLE",
      );
    }

    if (!response.ok) {
      throw new ServiceUnavailableError(
        "Reverse geocoding service is currently unavailable",
        "GEOCODE_UNAVAILABLE",
      );
    }

    const data = (await response.json()) as NominatimResponse;
    const addr = data.address ?? {};

    const streetParts = [
      addr.road,
      addr.neighbourhood || addr.suburb || addr.residential,
    ].filter((part): part is string => Boolean(part && part.trim()));

    const address =
      streetParts.length > 0
        ? streetParts.join(", ")
        : (data.display_name ?? "").split(",").slice(0, 2).join(",").trim();

    const city =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.municipality ||
      addr.county ||
      "";
    const state = addr.state ?? "";
    const country = addr.country ?? "";
    const postalCode = addr.postcode ?? "";

    return NextResponse.json({
      address,
      city,
      state,
      country,
      postalCode,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
