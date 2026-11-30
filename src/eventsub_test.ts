import { assert, assertFalse } from "@std/assert";
import {
  isTimestampFresh,
  MAX_MESSAGE_AGE_MS,
  MessageDeduplicator,
  verifySignature,
} from "./eventsub.ts";

const ID = "id1";
const TIMESTAMP = "2024-01-01T00:00:00Z";
const BODY = '{"subscription":{}}';

async function sign(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)),
  );
  return "sha256=" +
    Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.test("verifySignature accepts a valid signature", async () => {
  const signature = await sign("secret", ID + TIMESTAMP + BODY);
  assert(await verifySignature("secret", ID, TIMESTAMP, BODY, signature));
});

Deno.test("verifySignature rejects wrong or missing signatures", async () => {
  const signature = await sign("secret", ID + TIMESTAMP + BODY);
  const wrongSecret = await sign("other", ID + TIMESTAMP + BODY);
  assertFalse(
    await verifySignature("secret", ID, TIMESTAMP, BODY, wrongSecret),
  );
  assertFalse(await verifySignature("secret", ID, TIMESTAMP, "{}", signature));
  assertFalse(
    await verifySignature("secret", ID, TIMESTAMP, BODY, "sha256=ab"),
  );
  assertFalse(await verifySignature("secret", ID, TIMESTAMP, BODY, undefined));
  assertFalse(
    await verifySignature("secret", undefined, TIMESTAMP, BODY, signature),
  );
});

Deno.test("isTimestampFresh", () => {
  const time = Date.parse(TIMESTAMP);
  assert(isTimestampFresh(TIMESTAMP, time + MAX_MESSAGE_AGE_MS));
  assertFalse(isTimestampFresh(TIMESTAMP, time + MAX_MESSAGE_AGE_MS + 1));
  assertFalse(isTimestampFresh("not a date", time));
});

Deno.test("MessageDeduplicator detects repeats and forgets old IDs", () => {
  const dedup = new MessageDeduplicator();
  assertFalse(dedup.isDuplicate("a", 0));
  assert(dedup.isDuplicate("a", 1000));
  assertFalse(dedup.isDuplicate("b", 2000));
  // Once older than the max age, "a" is pruned and counts as new again
  assertFalse(dedup.isDuplicate("a", MAX_MESSAGE_AGE_MS + 1));
});
