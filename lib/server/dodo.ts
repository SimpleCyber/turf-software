import DodoPayments from "dodopayments";
import { Webhook, WebhookVerificationError } from "standardwebhooks";
import { AuthError, ServiceUnavailableError } from "@/lib/server/errors";

export type DodoEnvironment = "live_mode" | "test_mode";

export interface DodoCheckoutInput {
  turfId: string;
  slug: string;
  turfName: string;
  ownerUid: string;
  customerEmail: string;
  customerName: string;
  returnUrl: string;
}

export interface DodoCheckoutResult {
  sessionId: string;
  checkoutUrl: string;
}

export interface VerifiedDodoWebhook {
  webhookId: string;
  eventTimestampMs: number;
  event: {
    type?: string;
    timestamp?: string;
    data?: Record<string, unknown>;
  };
}

export interface TestDodoClientOverride {
  checkoutSessions: {
    create: (params: Record<string, unknown>) => Promise<{
      session_id: string;
      checkout_url?: string | null;
    }>;
    retrieve: (sessionId: string) => Promise<{
      id: string;
      payment_id?: string | null;
      payment_status?: string | null;
    }>;
  };
  subscriptions?: {
    retrieve: (subscriptionId: string) => Promise<{
      subscription_id?: string;
      status?: string;
      next_billing_date?: string | null;
      customer?: { customer_id?: string };
    }>;
  };
}

declare global {
  var __turfDodoOverride: TestDodoClientOverride | undefined;
}

/**
 * Allows Vitest API integration tests (`NODE_ENV === "test"`) to stub Dodo
 * checkout/status API calls offline without touching production code paths.
 */
export function setTestDodoClient(
  override: TestDodoClientOverride | null,
): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error(
      "setTestDodoClient can only be called when NODE_ENV === 'test'",
    );
  }
  globalThis.__turfDodoOverride = override ?? undefined;
}

/**
 * Reads Dodo Payments configuration exclusively from server environment
 * variables (never hardcoded, never NEXT_PUBLIC_*).
 */
export function getDodoConfig(): {
  apiKey: string;
  productId: string;
  environment: DodoEnvironment;
} {
  const apiKey = process.env.DODO_PAYMENTS_API_KEY?.trim();
  const productId = process.env.DODO_PAYMENTS_PRODUCT_ID?.trim();
  const rawEnv = process.env.DODO_PAYMENTS_ENVIRONMENT?.trim();
  const environment: DodoEnvironment =
    rawEnv === "live_mode" ? "live_mode" : "test_mode";

  if (!apiKey || !productId) {
    throw new ServiceUnavailableError(
      "Dodo Payments server configuration is missing",
    );
  }

  return { apiKey, productId, environment };
}

/**
 * Instantiates a server-only DodoPayments SDK client.
 */
export function getDodoClient(): DodoPayments | TestDodoClientOverride {
  if (process.env.NODE_ENV === "test" && globalThis.__turfDodoOverride) {
    return globalThis.__turfDodoOverride;
  }

  const { apiKey, environment } = getDodoConfig();
  return new DodoPayments({
    bearerToken: apiKey,
    environment,
  });
}

/**
 * Creates a Dodo Payments monthly subscription checkout session for a turf.
 */
export async function createDodoCheckoutSession(
  input: DodoCheckoutInput,
): Promise<DodoCheckoutResult> {
  const { productId } = getDodoConfig();
  const client = getDodoClient();

  const session = await client.checkoutSessions.create({
    product_cart: [{ product_id: productId, quantity: 1 }],
    customer: {
      email: input.customerEmail,
      name: input.customerName || input.turfName,
    },
    metadata: {
      turfId: input.turfId,
      ownerUid: input.ownerUid,
      slug: input.slug,
    },
    return_url: input.returnUrl,
  });

  if (!session.checkout_url) {
    throw new ServiceUnavailableError(
      "Dodo Payments did not return a checkout URL",
    );
  }

  return {
    sessionId: session.session_id,
    checkoutUrl: session.checkout_url,
  };
}

/**
 * Retrieves checkout session status for post-checkout return reconciliation.
 */
export async function retrieveDodoCheckoutSession(sessionId: string) {
  const client = getDodoClient();
  return client.checkoutSessions.retrieve(sessionId);
}

/**
 * Retrieves an existing Dodo subscription record by ID.
 */
export async function retrieveDodoSubscription(subscriptionId: string) {
  const client = getDodoClient();
  if (!client.subscriptions) {
    throw new ServiceUnavailableError(
      "Subscription retrieval is unavailable on the current Dodo client",
    );
  }
  return client.subscriptions.retrieve(subscriptionId);
}

function readHeader(
  headers: Headers | Record<string, string | undefined>,
  name: string,
): string | null {
  if (headers instanceof Headers) {
    return headers.get(name);
  }
  const direct = headers[name] ?? headers[name.toLowerCase()];
  return direct ?? null;
}

/**
 * Parses Dodo `webhook-timestamp` (Unix seconds, Unix ms, or ISO string) into epoch ms.
 */
export function parseWebhookTimestampMs(
  timestampHeader: string | null,
  payloadTimestamp?: unknown,
): number {
  if (timestampHeader) {
    const trimmed = timestampHeader.trim();
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric) && numeric > 0) {
      return numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
    }
    const parsed = Date.parse(trimmed);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  if (typeof payloadTimestamp === "string") {
    const parsed = Date.parse(payloadTimestamp);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return Date.now();
}

/**
 * Verifies a raw Dodo Payments webhook payload using `standardwebhooks`
 * and `process.env.DODO_PAYMENTS_WEBHOOK_SECRET`.
 *
 * Rejects missing headers or invalid signatures with 401 AuthError before
 * any database mutation can occur.
 */
export function verifyDodoWebhook(
  rawBody: string,
  headers: Headers | Record<string, string | undefined>,
): VerifiedDodoWebhook {
  const secret = process.env.DODO_PAYMENTS_WEBHOOK_SECRET?.trim();
  if (!secret) {
    throw new ServiceUnavailableError(
      "Dodo webhook secret is not configured",
    );
  }

  const webhookId = readHeader(headers, "webhook-id")?.trim();
  const webhookTimestamp = readHeader(headers, "webhook-timestamp")?.trim();
  const webhookSignature = readHeader(headers, "webhook-signature")?.trim();

  if (!webhookId || !webhookTimestamp || !webhookSignature) {
    throw new AuthError(
      "Missing webhook signature headers",
      "INVALID_WEBHOOK_SIGNATURE",
    );
  }

  try {
    const verifier = new Webhook(secret);
    const verified = verifier.verify(rawBody, {
      "webhook-id": webhookId,
      "webhook-timestamp": webhookTimestamp,
      "webhook-signature": webhookSignature,
    }) as {
      type?: string;
      timestamp?: string;
      data?: Record<string, unknown>;
    };

    const eventTimestampMs = parseWebhookTimestampMs(
      webhookTimestamp,
      verified?.timestamp,
    );

    return {
      webhookId,
      eventTimestampMs,
      event: verified,
    };
  } catch (error) {
    if (error instanceof WebhookVerificationError || error instanceof Error) {
      throw new AuthError(
        "Invalid webhook signature",
        "INVALID_WEBHOOK_SIGNATURE",
      );
    }
    throw new AuthError(
      "Invalid webhook signature",
      "INVALID_WEBHOOK_SIGNATURE",
    );
  }
}
