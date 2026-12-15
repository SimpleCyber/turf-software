import { apiDelete, apiGet, apiPatch, apiPost } from "@/services/apiClient";
import type {
  BookingStatus,
  PaymentStatus,
  SerializedBooking,
  SubAdminPermissions,
  TenantRole,
} from "@/types/firebase";

export interface AdminBookingsParams {
  date?: string;
  status?: BookingStatus;
  limit?: number;
  cursor?: string | null;
}

export interface AdminBookingsResponse {
  bookings: SerializedBooking[];
  nextCursor: string | null;
  canViewPayments: boolean;
}

export interface AdminBookingDetailResponse {
  booking: SerializedBooking;
  canViewPayments: boolean;
}

export type BookingActionPayload =
  | { action: "APPROVE" }
  | { action: "REJECT"; rejectionReason?: string }
  | { action: "MARK_REMAINING_PAID" }
  | { action: "CANCEL" }
  | { action: "COMPLETE" }
  | { action: "NO_SHOW" };

export interface BookingPaymentProof {
  bookingId: string;
  turfId: string;
  totalAmount: number;
  reservationFee: number;
  remainingAmount: number;
  isRemainingPaid: boolean;
  paymentStatus: PaymentStatus;
  paymentScreenshotUrl: string | null;
  reviewedBy: string | null;
  reviewedAt: number | null;
  rejectionReason: string | null;
  remainingPaidAt: number | null;
}

export type AnalyticsRange = "today" | "month" | "year";

export interface TurfAnalyticsSportStat {
  count: number;
  revenue?: number;
}

export interface TurfAnalyticsDailyPoint {
  date: string;
  bookingCount: number;
  totalRevenue?: number;
  collectedPaid?: number;
  remainingDue?: number;
  pendingReview?: number;
}

export interface TurfAnalyticsResponse {
  range: AnalyticsRange;
  startDate: string;
  endDate: string;
  canViewPayments: boolean;
  bookingCount: number;
  totalRevenue?: number;
  collectedPaid?: number;
  remainingDue?: number;
  pendingReview?: number;
  bySport: Record<string, TurfAnalyticsSportStat>;
  dailySeries: TurfAnalyticsDailyPoint[];
}

export interface SerializedMember {
  uid: string;
  turfId: string;
  email: string;
  name: string;
  phone?: string;
  photoURL?: string;
  role: TenantRole;
  isActive: boolean;
  permissions: SubAdminPermissions;
  invitedBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface SerializedInvite {
  email: string;
  turfId: string;
  turfName: string;
  slug: string;
  name?: string;
  phone?: string;
  role: "sub_admin";
  permissions: SubAdminPermissions;
  invitedBy: string;
  status: "pending";
  createdAt: number;
  updatedAt: number;
}

export interface SubAdminsListResponse {
  members: SerializedMember[];
  invites: SerializedInvite[];
}

export interface InviteSubAdminInput {
  email: string;
  name?: string;
  phone?: string;
  permissions: SubAdminPermissions;
}

export interface UpdateSubAdminInput {
  targetUid?: string;
  targetEmail?: string;
  isActive?: boolean;
  permissions?: SubAdminPermissions;
}

export type SubAdminMutationResponse =
  | { kind: "member"; member: SerializedMember }
  | { kind: "invite"; invite: SerializedInvite };

/**
 * Fetches bounded, RBAC-scoped bookings for a turf (`canViewBookings`).
 * Payment fields are omitted server-side when the caller lacks `canViewPayments`.
 */
export async function getAdminBookings(
  turfId: string,
  params: AdminBookingsParams = {},
): Promise<AdminBookingsResponse> {
  const qs = new URLSearchParams();
  if (params.date) qs.set("date", params.date);
  if (params.status) qs.set("status", params.status);
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.cursor) qs.set("cursor", params.cursor);

  const query = qs.toString();
  return apiGet<AdminBookingsResponse>(
    `/api/turfs/${encodeURIComponent(turfId)}/bookings${query ? `?${query}` : ""}`,
    { requireAuth: true },
  );
}

/**
 * Fetches a single turf booking for admin review (`canViewBookings`).
 */
export async function getAdminBookingDetail(
  turfId: string,
  bookingId: string,
): Promise<AdminBookingDetailResponse> {
  return apiGet<AdminBookingDetailResponse>(
    `/api/turfs/${encodeURIComponent(turfId)}/bookings/${encodeURIComponent(bookingId)}`,
    { requireAuth: true },
  );
}

/**
 * Applies a state-transition action to a booking (`canManageBookings`).
 */
export async function updateBookingAction(
  turfId: string,
  bookingId: string,
  payload: BookingActionPayload,
): Promise<{ booking: SerializedBooking }> {
  return apiPatch<{ booking: SerializedBooking }>(
    `/api/turfs/${encodeURIComponent(turfId)}/bookings/${encodeURIComponent(bookingId)}`,
    payload,
    { requireAuth: true },
  );
}

/**
 * Fetches sensitive payment proof details (`canViewPayments` required, else 403).
 */
export async function getBookingPaymentProof(
  turfId: string,
  bookingId: string,
): Promise<BookingPaymentProof> {
  const data = await apiGet<{ payment: BookingPaymentProof }>(
    `/api/turfs/${encodeURIComponent(turfId)}/bookings/${encodeURIComponent(bookingId)}/payment`,
    { requireAuth: true },
  );
  return data.payment;
}

/**
 * Fetches bounded pre-aggregated daily/monthly/yearly analytics (`canViewAnalytics`).
 * Revenue fields are stripped server-side if `!canViewPayments`.
 */
export async function getTurfAnalytics(
  turfId: string,
  range: AnalyticsRange = "today",
  date?: string,
): Promise<TurfAnalyticsResponse> {
  const qs = new URLSearchParams({ range });
  if (date) qs.set("date", date);

  return apiGet<TurfAnalyticsResponse>(
    `/api/turfs/${encodeURIComponent(turfId)}/analytics?${qs.toString()}`,
    { requireAuth: true },
  );
}

/**
 * Lists active turf members and pending sub-admin email invites (`turf_admin` only).
 */
export async function getSubAdmins(
  turfId: string,
): Promise<SubAdminsListResponse> {
  return apiGet<SubAdminsListResponse>(
    `/api/turfs/${encodeURIComponent(turfId)}/sub-admins`,
    { requireAuth: true },
  );
}

/**
 * Invites a sub-admin by email (adds member immediately if account exists, or creates
 * a pending invite claimed upon verified sign-in).
 */
export async function inviteSubAdmin(
  turfId: string,
  payload: InviteSubAdminInput,
): Promise<SubAdminMutationResponse> {
  return apiPost<SubAdminMutationResponse>(
    `/api/turfs/${encodeURIComponent(turfId)}/sub-admins`,
    payload,
    { requireAuth: true },
  );
}

/**
 * Updates sub-admin permissions or active state (`turf_admin` only).
 */
export async function updateSubAdmin(
  turfId: string,
  payload: UpdateSubAdminInput,
): Promise<SubAdminMutationResponse> {
  return apiPatch<SubAdminMutationResponse>(
    `/api/turfs/${encodeURIComponent(turfId)}/sub-admins`,
    payload,
    { requireAuth: true },
  );
}

/**
 * Removes an active sub-admin member or revokes a pending email invite (`turf_admin` only).
 */
export async function removeSubAdmin(
  turfId: string,
  target: { targetUid?: string; targetEmail?: string },
): Promise<{ removed: true; targetUid?: string; targetEmail?: string }> {
  const qs = new URLSearchParams();
  if (target.targetUid) qs.set("uid", target.targetUid);
  if (target.targetEmail) qs.set("email", target.targetEmail);

  const query = qs.toString();
  return apiDelete<{ removed: true; targetUid?: string; targetEmail?: string }>(
    `/api/turfs/${encodeURIComponent(turfId)}/sub-admins${query ? `?${query}` : ""}`,
    target,
    { requireAuth: true },
  );
}
