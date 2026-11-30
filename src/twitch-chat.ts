// Sends chat messages and announcements with an app access token.
// The sender must have granted this app user:write:chat and user:bot
// (+ moderator:manage:announcements for announcements), and the broadcaster
// channel:bot (not needed for messages if the sender is a moderator there).
// https://dev.twitch.tv/docs/api/reference/#send-chat-message
// https://dev.twitch.tv/docs/api/reference/#send-chat-announcement

import type { TwitchChatTarget } from "./config.ts";
import type { TwitchEvent } from "./handlers/types.ts";
import { getAppAccessToken } from "./twitch.ts";

export const MAX_MESSAGE_LENGTH = 500;

/** Replaces `<field>` with the event's top-level field of the same name. */
export function renderTemplate(template: string, event: TwitchEvent) {
  const text = template.replace(/<([a-z0-9_]+)>/gi, (match, key) => {
    const value = event[key];
    return typeof value === "string" || typeof value === "number"
      ? String(value)
      : match;
  });
  return text.length > MAX_MESSAGE_LENGTH
    ? text.slice(0, MAX_MESSAGE_LENGTH - 1) + "…"
    : text;
}

export class TwitchChat {
  #token?: Promise<string>;
  #tokenExpiresAt = 0;

  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
  ) {}

  #getToken(): Promise<string> {
    if (!this.#token || Date.now() >= this.#tokenExpiresAt) {
      // App tokens last ~60 days; refresh hourly to be safe and simple
      this.#tokenExpiresAt = Date.now() + 60 * 60 * 1000;
      this.#token = getAppAccessToken(this.clientId, this.clientSecret);
      this.#token.catch(() => (this.#token = undefined));
    }
    return this.#token;
  }

  // deno-lint-ignore no-explicit-any
  async #post(path: string, body: unknown, retry = true): Promise<any> {
    const res = await fetch(`https://api.twitch.tv/helix/${path}`, {
      method: "POST",
      headers: {
        "Client-ID": this.clientId,
        Authorization: `Bearer ${await this.#getToken()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    if (res.status === 401 && retry) {
      // Token revoked or expired: get a new one once
      this.#token = undefined;
      return this.#post(path, body, false);
    }
    if (!res.ok) {
      throw new Error(
        `POST ${path.split("?")[0]} failed (${res.status}): ${text}`,
      );
    }
    return text ? JSON.parse(text) : null;
  }

  async send(
    broadcasterId: string,
    target: TwitchChatTarget,
    event: TwitchEvent,
  ): Promise<void> {
    const message = renderTemplate(target.message, event);
    if (target.announcement) {
      const params = new URLSearchParams({
        broadcaster_id: broadcasterId,
        moderator_id: target.senderId,
      });
      await this.#post(`chat/announcements?${params}`, {
        message,
        color: target.color,
      });
      return;
    }
    const result = await this.#post("chat/messages", {
      broadcaster_id: broadcasterId,
      sender_id: target.senderId,
      message,
    });
    const sent = result?.data?.[0];
    if (sent && !sent.is_sent) {
      throw new Error(
        `Twitch dropped chat message in ${broadcasterId}: ${
          JSON.stringify(sent.drop_reason)
        }`,
      );
    }
  }
}
