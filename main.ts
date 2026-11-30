import { Hono } from "hono";
import { auth, authCallback } from "./auth.ts";
import { findTargets, loadConfig } from "./src/config.ts";
import { executeWebhook } from "./src/discord.ts";
import {
  type EventSubMessage,
  HEADER_MESSAGE_ID,
  HEADER_MESSAGE_SIGNATURE,
  HEADER_MESSAGE_TIMESTAMP,
  HEADER_MESSAGE_TYPE,
  isTimestampFresh,
  MESSAGE_TYPE_NOTIFICATION,
  MESSAGE_TYPE_REVOCATION,
  MESSAGE_TYPE_VERIFICATION,
  MessageDeduplicator,
  verifySignature,
} from "./src/eventsub.ts";
import { handlers } from "./src/handlers/index.ts";
import { requireEnv } from "./src/twitch.ts";

const secret = requireEnv("EVENTSUB_SECRET");
const config = await loadConfig(Deno.env.get("CONFIG_PATH") ?? "config.json");
const deduplicator = new MessageDeduplicator();

async function dispatch(message: EventSubMessage) {
  const { subscription, event } = message;
  const handler = handlers[subscription.type];
  if (!handler || !event) {
    console.log(`No handler for event type ${subscription.type}:`);
    console.log(JSON.stringify(event, null, 2));
    return;
  }
  const targets = findTargets(
    config,
    event.broadcaster_user_id,
    subscription.type,
  );
  if (targets.length === 0) {
    console.log(
      `${subscription.type} for ${event.broadcaster_user_id} is not configured, skipping`,
    );
    return;
  }
  const results = await Promise.allSettled(targets.map((target) => {
    const payload = handler(event, target);
    return payload
      ? executeWebhook(target.webhook, target.threadId, payload)
      : Promise.resolve();
  }));
  for (const result of results) {
    if (result.status === "rejected") console.error(result.reason);
  }
}

const app = new Hono();

app.get(
  "/",
  (c) => c.text("Twitch-Discord-Notifier EventSub Webhook Endpoint"),
);

app.get("/auth", auth);
app.get("/auth-callback", authCallback);

app.post("/", async (c) => {
  const messageId = c.req.header(HEADER_MESSAGE_ID);
  const timestamp = c.req.header(HEADER_MESSAGE_TIMESTAMP);
  const body = await c.req.text();
  const valid = await verifySignature(
    secret,
    messageId,
    timestamp,
    body,
    c.req.header(HEADER_MESSAGE_SIGNATURE),
  );
  if (!valid) {
    console.log("403 - Signatures didn't match.");
    return c.text("Forbidden", 403);
  }
  if (!isTimestampFresh(timestamp!)) {
    console.log(`Rejecting message ${messageId}: timestamp ${timestamp}`);
    return c.text("Message too old", 403);
  }

  let message: EventSubMessage;
  try {
    message = JSON.parse(body);
  } catch {
    return c.text("Invalid JSON", 400);
  }

  const messageType = c.req.header(HEADER_MESSAGE_TYPE);
  switch (messageType) {
    case MESSAGE_TYPE_VERIFICATION:
      return c.text(message.challenge ?? "", 200);
    case MESSAGE_TYPE_NOTIFICATION:
      if (!message.subscription?.type) {
        console.warn("subscription type not available:", message);
        return c.text("Payload has no subscription type", 400);
      }
      if (deduplicator.isDuplicate(messageId!)) {
        console.log(`Skipping duplicate message ${messageId}`);
        return c.body(null, 204);
      }
      // Answer Twitch right away; slow or failing Discord requests must not
      // cause Twitch to consider the delivery failed and revoke the
      // subscription.
      dispatch(message).catch(console.error);
      return c.body(null, 204);
    case MESSAGE_TYPE_REVOCATION:
      console.log(`${message.subscription.type} notifications revoked!`);
      console.log(`reason: ${message.subscription.status}`);
      console.log(
        `condition: ${JSON.stringify(message.subscription.condition, null, 2)}`,
      );
      return c.body(null, 204);
    default:
      console.log(`Unknown message type: ${messageType}`);
      return c.body(null, 204);
  }
});

const port = parseInt(Deno.env.get("PORT") || "3000");

Deno.serve({ port }, app.fetch);
