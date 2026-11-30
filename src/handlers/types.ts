import type { EventTarget } from "../config.ts";
import type { WebhookPayload } from "../discord.ts";

/**
 * Turns an EventSub event into a Discord webhook payload.
 * Return null to skip sending anything for this event.
 */
export type EventHandler = (
  // deno-lint-ignore no-explicit-any
  event: Record<string, any>,
  target: EventTarget,
) => WebhookPayload | null;
