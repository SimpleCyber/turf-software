import {
  cert,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { ServiceUnavailableError } from "@/lib/server/errors";

export interface TestAdminOverrides {
  db?: Firestore | object | null;
  auth?: Auth | object | null;
}

declare global {
  var __turfAdminOverride: TestAdminOverrides | undefined;
}

let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;
let cachedAuth: Auth | null = null;

function isTestEnvironment(): boolean {
  return process.env.NODE_ENV === "test";
}

function normalizePrivateKey(raw?: string): string | undefined {
  if (!raw) return undefined;
  let key = raw.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, "\n").trim();
}

function getServiceAccountFromEnv(): ServiceAccount | null {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);

  if (projectId && clientEmail && privateKey) {
    return {
      projectId,
      clientEmail,
      privateKey,
    };
  }

  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id,
          clientEmail: parsed.client_email,
          privateKey: normalizePrivateKey(parsed.private_key) ?? parsed.private_key,
        };
      }
    } catch {
      // ignore malformed JSON
    }
  }

  return null;
}

function getOrInitializeAdminApp(): App | null {
  if (cachedApp) {
    return cachedApp;
  }

  const existing = getApps();
  if (existing.length > 0) {
    cachedApp = existing[0];
    return cachedApp;
  }

  const serviceAccount = getServiceAccountFromEnv();
  if (!serviceAccount) {
    return null;
  }

  cachedApp = initializeApp({
    credential: cert(serviceAccount),
  });
  return cachedApp;
}

/**
 * Registers in-memory Firestore/Auth test doubles strictly during Vitest runs
 * (`NODE_ENV === "test"`). Throws immediately in any non-test environment so
 * zero backdoors can exist in development or production builds.
 */
export function setTestAdminOverrides(
  overrides: TestAdminOverrides | null,
): void {
  if (!isTestEnvironment()) {
    throw new Error(
      "setTestAdminOverrides can only be called when NODE_ENV === 'test'",
    );
  }
  globalThis.__turfAdminOverride = overrides ?? undefined;
}

/**
 * Fail-closed Firestore Admin accessor.
 * Throws 503 ServiceUnavailableError when server credentials are missing.
 */
export function requireAdminDb(): Firestore {
  if (isTestEnvironment() && globalThis.__turfAdminOverride?.db) {
    return globalThis.__turfAdminOverride.db as Firestore;
  }

  if (cachedDb) {
    return cachedDb;
  }

  const app = getOrInitializeAdminApp();
  if (!app) {
    throw new ServiceUnavailableError(
      "Server database credentials are not configured",
    );
  }

  cachedDb = getFirestore(app);
  return cachedDb;
}

/**
 * Fail-closed Firebase Admin Auth accessor.
 * Throws 503 ServiceUnavailableError when server credentials are missing.
 */
export function requireAdminAuth(): Auth {
  if (isTestEnvironment() && globalThis.__turfAdminOverride?.auth) {
    return globalThis.__turfAdminOverride.auth as Auth;
  }

  if (cachedAuth) {
    return cachedAuth;
  }

  const app = getOrInitializeAdminApp();
  if (!app) {
    throw new ServiceUnavailableError(
      "Server authentication credentials are not configured",
    );
  }

  cachedAuth = getAuth(app);
  return cachedAuth;
}

const initialApp = getOrInitializeAdminApp();

/**
 * Optional pre-initialized exports for inspection; server routes must call
 * `requireAdminDb()` / `requireAdminAuth()` so missing credentials fail closed.
 */
export const adminDb: Firestore | null = initialApp
  ? getFirestore(initialApp)
  : null;
export const adminAuth: Auth | null = initialApp ? getAuth(initialApp) : null;

export default initialApp;
