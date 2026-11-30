// https://dev.twitch.tv/docs/eventsub/handling-webhook-events/

export const HEADER_MESSAGE_ID = "Twitch-Eventsub-Message-Id";
export const HEADER_MESSAGE_TIMESTAMP = "Twitch-Eventsub-Message-Timestamp";
export const HEADER_MESSAGE_SIGNATURE = "Twitch-Eventsub-Message-Signature";
export const HEADER_MESSAGE_TYPE = "Twitch-Eventsub-Message-Type";

export const MESSAGE_TYPE_VERIFICATION = "webhook_callback_verification";
export const MESSAGE_TYPE_NOTIFICATION = "notification";
export const MESSAGE_TYPE_REVOCATION = "revocation";

/** Twitch recommends rejecting messages older than 10 minutes. */
export const MAX_MESSAGE_AGE_MS = 10 * 60 * 1000;

export interface Subscription {
  id: string;
  type: string;
  version: string;
  status: string;
  condition: Record<string, string>;
}

export interface EventSubMessage {
  subscription: Subscription;
  // deno-lint-ignore no-explicit-any
  event?: Record<string, any>;
  challenge?: string;
}

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifySignature(
  secret: string,
  messageId: string | undefined,
  timestamp: string | undefined,
  body: string,
  signature: string | undefined,
): Promise<boolean> {
  if (!messageId || !timestamp || !signature) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(messageId + timestamp + body),
  );
  return constantTimeEqual(`sha256=${toHex(mac)}`, signature);
}

export function isTimestampFresh(timestamp: string, now = Date.now()) {
  const time = Date.parse(timestamp);
  return !Number.isNaN(time) && Math.abs(now - time) <= MAX_MESSAGE_AGE_MS;
}

/**
 * Remembers message IDs for as long as Twitch may still deliver them, so
 * retried deliveries don't produce duplicate Discord messages.
 */
export class MessageDeduplicator {
  #seen = new Map<string, number>();

  /** Returns true if the ID was seen before, otherwise records it. */
  isDuplicate(messageId: string, now = Date.now()): boolean {
    for (const [id, seenAt] of this.#seen) {
      if (now - seenAt <= MAX_MESSAGE_AGE_MS) break; // Map keeps insert order
      this.#seen.delete(id);
    }
    if (this.#seen.has(messageId)) return true;
    this.#seen.set(messageId, now);
    return false;
  }
}
