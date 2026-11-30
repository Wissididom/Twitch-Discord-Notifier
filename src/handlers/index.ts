import type { EventHandler } from "./types.ts";
import { raid } from "./raid.ts";
import { unbanRequestCreate, unbanRequestResolve } from "./unban-request.ts";

/**
 * Maps EventSub subscription types to their handlers.
 * To support a new event, add a handler module and register it here.
 */
export const handlers: Record<string, EventHandler> = {
  "channel.raid": raid,
  "channel.unban_request.create": { discord: unbanRequestCreate },
  "channel.unban_request.resolve": { discord: unbanRequestResolve },
};

export type { EventHandler };
