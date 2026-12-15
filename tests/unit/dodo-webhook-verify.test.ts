import { Webhook } from "standardwebhooks";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  parseWebhookTimestampMs,
  verifyDodoWebhook,
} from "@/lib/server/dodo";
import { AuthError, ServiceUnavailableError } from "@/lib/server/errors";

const TEST_SIGNING_SECRET = Buffer.from(
  "unit-test-dodo-webhook-signing-key",
  "utf8",
).toString("base64");

const WRONG_SIGNING_SECRET = Buffer.from(
  "different-dodo-webhook-signing-key",
  "utf8",
).toString("base64");

function signTestWebhook(
  rawBody: string,
  secret: string,
  msgId = "msg_test_001",
  timestampDate = new Date(),
): {
  webhookId: string;
  webhookTimestamp: string;
  webhookSignature: string;
} {
  const signer = new Webhook(secret);
  const signature = signer.sign(msgId, timestampDate, rawBody);
  const unixSeconds = String(Math.floor(timestampDate.getTime() / 1000));
  return {
    webhookId: msgId,
    webhookTimestamp: unixSeconds,
    webhookSignature: signature,
  };
}

describe("Dodo Payments webhook signature verification", () => {
  const originalSecret = process.env.DODO_PAYMENTS_WEBHOOK_SECRET;

  beforeEach(() => {
    process.env.DODO_PAYMENTS_WEBHOOK_SECRET = TEST_SIGNING_SECRET;
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.DODO_PAYMENTS_WEBHOOK_SECRET;
    } else {
      process.env.DODO_PAYMENTS_WEBHOOK_SECRET = originalSecret;
    }
  });

  it("verifies a valid standardwebhooks-signed payload with Headers or plain record", () => {
    const now = new Date();
    const payload = JSON.stringify({
      type: "subscription.active",
      timestamp: now.toISOString(),
      data: {
        subscription_id: "sub_123",
        metadata: { turfId: "turf_abc" },
      },
    });

    const signed = signTestWebhook(payload, TEST_SIGNING_SECRET, "msg_ok_1", now);

    const headersObj = new Headers({
      "webhook-id": signed.webhookId,
      "webhook-timestamp": signed.webhookTimestamp,
      "webhook-signature": signed.webhookSignature,
    });

    const verifiedFromHeaders = verifyDodoWebhook(payload, headersObj);
    expect(verifiedFromHeaders.webhookId).toBe("msg_ok_1");
    expect(verifiedFromHeaders.event.type).toBe("subscription.active");
    expect(verifiedFromHeaders.eventTimestampMs).toBe(
      Number(signed.webhookTimestamp) * 1000,
    );

    const verifiedFromRecord = verifyDodoWebhook(payload, {
      "webhook-id": signed.webhookId,
      "webhook-timestamp": signed.webhookTimestamp,
      "webhook-signature": signed.webhookSignature,
    });
    expect(verifiedFromRecord.webhookId).toBe("msg_ok_1");
  });

  it("rejects tampered payloads with 401 AuthError", () => {
    const now = new Date();
    const originalBody = JSON.stringify({
      type: "subscription.active",
      data: { metadata: { turfId: "turf_legit" } },
    });
    const tamperedBody = JSON.stringify({
      type: "subscription.active",
      data: { metadata: { turfId: "turf_attacker" } },
    });

    const signed = signTestWebhook(
      originalBody,
      TEST_SIGNING_SECRET,
      "msg_tamper_1",
      now,
    );

    expect(() =>
      verifyDodoWebhook(tamperedBody, {
        "webhook-id": signed.webhookId,
        "webhook-timestamp": signed.webhookTimestamp,
        "webhook-signature": signed.webhookSignature,
      }),
    ).toThrow(AuthError);
  });

  it("rejects payloads signed with the wrong secret with 401 AuthError", () => {
    const now = new Date();
    const rawBody = JSON.stringify({ type: "subscription.renewed" });
    const signed = signTestWebhook(
      rawBody,
      WRONG_SIGNING_SECRET,
      "msg_wrong_secret",
      now,
    );

    try {
      verifyDodoWebhook(rawBody, {
        "webhook-id": signed.webhookId,
        "webhook-timestamp": signed.webhookTimestamp,
        "webhook-signature": signed.webhookSignature,
      });
      expect.unreachable("Expected AuthError to be thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(AuthError);
      expect((error as AuthError).status).toBe(401);
    }
  });

  it("rejects missing webhook signature headers with 401 AuthError", () => {
    const rawBody = JSON.stringify({ type: "subscription.active" });

    expect(() =>
      verifyDodoWebhook(rawBody, {
        "webhook-id": "msg_missing_1",
      }),
    ).toThrow(AuthError);

    expect(() => verifyDodoWebhook(rawBody, new Headers())).toThrow(AuthError);
  });

  it("fails closed with 503 ServiceUnavailableError when DODO_PAYMENTS_WEBHOOK_SECRET is missing", () => {
    delete process.env.DODO_PAYMENTS_WEBHOOK_SECRET;
    const rawBody = JSON.stringify({ type: "subscription.active" });

    expect(() =>
      verifyDodoWebhook(rawBody, {
        "webhook-id": "msg_1",
        "webhook-timestamp": String(Math.floor(Date.now() / 1000)),
        "webhook-signature": "v1,dummy",
      }),
    ).toThrow(ServiceUnavailableError);
  });

  it("parses Unix seconds, Unix milliseconds, and ISO timestamps cleanly", () => {
    expect(parseWebhookTimestampMs("1797320000")).toBe(1797320000 * 1000);
    expect(parseWebhookTimestampMs("1797320000123")).toBe(1797320000123);
    expect(parseWebhookTimestampMs(null, "2026-12-15T10:00:00.000Z")).toBe(
      Date.parse("2026-12-15T10:00:00.000Z"),
    );
  });
});
