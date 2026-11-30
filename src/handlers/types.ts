import type { Direction, DiscordTarget } from "../config.ts";
import type { WebhookPayload } from "../discord.ts";

// deno-lint-ignore no-explicit-any
export type TwitchEvent = Record<string, any>;

/** A configured channel an event belongs to. */
export interface EventContext {
  /** Broadcaster user ID, matched against `channel` in the config */
  channelId: string;
  /** For events between two channels, which side `channelId` is on */
  direction?: Direction;
}

export interface EventHandler {
  /**
   * Channels whose config should be checked for this event.
   * Defaults to the event's `broadcaster_user_id`.
   */
  contexts?: (event: TwitchEvent) => EventContext[];
  /**
   * Turns the event into a Discord webhook payload.
   * Return null to skip sending anything for this event.
   */
  discord: (
    event: TwitchEvent,
    target: DiscordTarget,
    context: EventContext,
  ) => WebhookPayload | null;
}

export function defaultContexts(event: TwitchEvent): EventContext[] {
  return [{ channelId: event.broadcaster_user_id }];
}

export type DiscordFormatter = EventHandler["discord"];
