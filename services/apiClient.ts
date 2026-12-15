"use client";

import { auth } from "@/lib/firebase";
import type { AdminTurfAccess } from "@/contexts/AuthContext";

/**
 * Shape of the non-production E2E user override injected on `window.__TURF_E2E_USER__`
 * during Playwright offline tests (`NODE_ENV !== "production" && NEXT_PUBLIC_E2E_TEST_MODE === "true"`).
 */
export interface E2ETestUserOverride {
  uid: string;
  email: string;
  emailVerified?: boolean;
  displayName?: string;
  phone?: string;
  photoURL?: string;
  token?: string;
  adminTurfs?: AdminTurfAccess[];
  isSuperAdmin?: boolean;
}

declare global {
  interface Window {
    __TURF_E2E_USER__?: E2ETestUserOverride | null;
  }
}

/**
 * Checks whether the strictly non-production E2E test-auth hook is enabled.
 * Always evaluates to `false` in production builds (`NODE_ENV === "production"`).
 */
export function isE2ETestModeEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.NEXT_PUBLIC_E2E_TEST_MODE === "true"
  );
}

/**
 * Reads the E2E user override from `window.__TURF_E2E_USER__` only when
 * non-production E2E mode is active.
 */
export function getE2ETestUser(): E2ETestUserOverride | null {
  if (!isE2ETestModeEnabled() || typeof window === "undefined") {
    return null;
  }
  return window.__TURF_E2E_USER__ ?? null;
}

/**
 * Structured error thrown by `apiClient` when an `/api/*` endpoint returns a non-2xx status.
 */
export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    status: number,
    message: string,
    code = "API_ERROR",
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Resolves the current Firebase ID token (or non-production E2E test token).
 * Returns `null` when no signed-in user exists.
 */
export async function getAuthToken(forceRefresh = false): Promise<string | null> {
  const e2eUser = getE2ETestUser();
  if (e2eUser) {
    return e2eUser.token ?? `e2e-token-${e2eUser.uid}`;
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    return null;
  }

  try {
    return await currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export interface ApiFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  /** When true, throws `ApiError(401)` client-side if no auth token is available. */
  requireAuth?: boolean;
  /** Optional explicit token override. */
  token?: string | null;
}

/**
 * Shared fetch wrapper for all `/api/*` requests.
 * Automatically attaches `Authorization: Bearer <Firebase ID token>`, serializes JSON
 * bodies (while preserving `FormData` uploads), and normalizes structured API errors.
 */
export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const {
    body,
    requireAuth = false,
    token: explicitToken,
    headers: customHeaders,
    ...restInit
  } = options;

  const token =
    explicitToken !== undefined ? explicitToken : await getAuthToken();

  if (requireAuth && !token) {
    throw new ApiError(401, "Authentication required", "UNAUTHENTICATED");
  }

  const headers = new Headers(customHeaders);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let resolvedBody: BodyInit | undefined;
  if (body instanceof FormData) {
    resolvedBody = body;
  } else if (body !== undefined) {
    if (!headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    resolvedBody = JSON.stringify(body);
  }

  const response = await fetch(path, {
    ...restInit,
    headers,
    body: resolvedBody,
  });

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");

  let payload: unknown = null;
  if (isJson) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  } else {
    try {
      const text = await response.text();
      payload = text || null;
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const errObj =
      payload && typeof payload === "object"
        ? (payload as { error?: string; message?: string; code?: string })
        : null;
    const message =
      errObj?.error ||
      errObj?.message ||
      `Request failed with status ${response.status}`;
    const code = errObj?.code || `HTTP_${response.status}`;
    throw new ApiError(response.status, message, code, payload);
  }

  return payload as T;
}

export function apiGet<T>(
  path: string,
  options: Omit<ApiFetchOptions, "method" | "body"> = {},
): Promise<T> {
  return apiFetch<T>(path, { ...options, method: "GET" });
}

export function apiPost<T>(
  path: string,
  body?: unknown,
  options: Omit<ApiFetchOptions, "method" | "body"> = {},
): Promise<T> {
  return apiFetch<T>(path, { ...options, method: "POST", body });
}

export function apiPatch<T>(
  path: string,
  body?: unknown,
  options: Omit<ApiFetchOptions, "method" | "body"> = {},
): Promise<T> {
  return apiFetch<T>(path, { ...options, method: "PATCH", body });
}

export function apiDelete<T>(
  path: string,
  body?: unknown,
  options: Omit<ApiFetchOptions, "method" | "body"> = {},
): Promise<T> {
  return apiFetch<T>(path, { ...options, method: "DELETE", body });
}
