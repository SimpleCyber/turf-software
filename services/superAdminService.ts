import { apiGet } from "@/services/apiClient";
import type {
  SuperAdminTurfSummary,
  SuperAdminUserSummary,
  TurfStatus,
} from "@/types/firebase";

export interface SuperAdminSummaryResponse {
  totalTurfs: number;
  publishedTurfs: number;
  unpublishedTurfs: number;
  suspendedTurfs: number;
  activeSubscriptions: number;
  activeTrials?: number;
  totalUsers?: number;
}

export interface SuperAdminTurfsPageResponse {
  turfs: SuperAdminTurfSummary[];
  nextCursor: string | null;
}

export interface SuperAdminUsersPageResponse {
  users: SuperAdminUserSummary[];
  nextCursor: string | null;
}

/**
 * Strictly read-only Super Admin aggregate counts (`GET /api/super-admin/summary`).
 * Server enforces `SUPER_ADMIN_EMAILS`; non-super-admins receive 403.
 */
export async function getSuperAdminSummary(): Promise<SuperAdminSummaryResponse> {
  return apiGet<SuperAdminSummaryResponse>("/api/super-admin/summary", {
    requireAuth: true,
  });
}

/**
 * Strictly read-only paginated platform turf inspector (`GET /api/super-admin/turfs`).
 * Manual admin creation, removal, blocking, payment overrides, and UPI config
 * have been completely removed per SPEC.md §3.2.
 */
export async function getSuperAdminTurfs(options: {
  limit?: number;
  cursor?: string | null;
  status?: TurfStatus;
} = {}): Promise<SuperAdminTurfsPageResponse> {
  const params = new URLSearchParams();
  if (options.limit !== undefined) {
    params.set("limit", String(options.limit));
  }
  if (options.cursor) {
    params.set("cursor", options.cursor);
  }
  if (options.status) {
    params.set("status", options.status);
  }

  const query = params.toString();
  return apiGet<SuperAdminTurfsPageResponse>(
    `/api/super-admin/turfs${query ? `?${query}` : ""}`,
    { requireAuth: true },
  );
}

/**
 * Strictly read-only paginated platform user directory (`GET /api/super-admin/users`).
 */
export async function getSuperAdminUsers(options: {
  limit?: number;
  cursor?: string | null;
} = {}): Promise<SuperAdminUsersPageResponse> {
  const params = new URLSearchParams();
  if (options.limit !== undefined) {
    params.set("limit", String(options.limit));
  }
  if (options.cursor) {
    params.set("cursor", options.cursor);
  }

  const query = params.toString();
  return apiGet<SuperAdminUsersPageResponse>(
    `/api/super-admin/users${query ? `?${query}` : ""}`,
    { requireAuth: true },
  );
}
