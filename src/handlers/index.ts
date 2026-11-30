import type { EventHandler } from "./types.ts";
import { unbanRequestCreate, unbanRequestResolve } from "./unban-request.ts";

/**
 * Maps EventSub subscription types to their handlers.
 * To support a new event, add a handler module and register it here.
 */
export const handlers: Record<string, EventHandler> = {
  "channel.unban_request.create": unbanRequestCreate,
  "channel.unban_request.resolve": unbanRequestResolve,
};

export type { EventHandler };
