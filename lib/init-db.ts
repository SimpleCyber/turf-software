/**
 * DEPRECATED: Single-tenant Firestore court seeding has been removed as part of the
 * multi-tenant SaaS architecture (SPEC.md §2 & §9).
 *
 * Turfs and their courts are now provisioned atomically per tenant via
 * self-serve onboarding (`POST /api/turfs/onboarding`) and managed per turf via
 * `/api/turfs/[turfId]/courts`.
 */
export async function initializeCourts(): Promise<void> {
  // Intentional no-op: legacy single-tenant seeding is disabled.
}
