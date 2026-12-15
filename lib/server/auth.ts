import { requireAdminAuth } from "@/lib/firebase-admin";
import { AuthError, ServiceUnavailableError } from "@/lib/server/errors";

export interface AuthenticatedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

/**
 * Extracts a Bearer token from an Authorization header.
 * Returns null if the header is missing or malformed.
 */
export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) {
    return null;
  }

  const match = header.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  return token ? token : null;
}

/**
 * Verifies the Firebase ID token from `Authorization: Bearer <token>` using
 * `verifyIdToken(token, true)` (checking revocation) and returns a normalized user.
 *
 * Fails closed with 401 on missing/invalid/revoked tokens and 503 if Admin Auth
 * credentials are missing on the server.
 */
export async function requireAuth(
  request: Request,
): Promise<AuthenticatedUser> {
  const token = extractBearerToken(request);
  if (!token) {
    throw new AuthError("Authentication required");
  }

  const adminAuth = requireAdminAuth();

  try {
    const decoded = await adminAuth.verifyIdToken(token, true);
    return {
      uid: decoded.uid,
      email: (decoded.email ?? "").trim().toLowerCase(),
      emailVerified: Boolean(decoded.email_verified),
      name: typeof decoded.name === "string" ? decoded.name.trim() : "",
    };
  } catch (error) {
    if (error instanceof ServiceUnavailableError) {
      throw error;
    }
    throw new AuthError("Invalid or expired session");
  }
}

/**
 * Optional auth helper: returns `null` when no Authorization header is sent,
 * while still rejecting invalid/expired tokens if an Authorization header exists.
 */
export async function getOptionalAuth(
  request: Request,
): Promise<AuthenticatedUser | null> {
  if (!request.headers.get("authorization")) {
    return null;
  }
  return requireAuth(request);
}
