// https://dev.twitch.tv/docs/eventsub/eventsub-subscription-types/#channelunban_requestcreate
// https://dev.twitch.tv/docs/eventsub/eventsub-subscription-types/#channelunban_requestresolve

import { codeBlock, unixTimestamp } from "../discord.ts";
import type { EmbedField } from "../discord.ts";
import type { DiscordFormatter } from "./types.ts";
import {
  COLOR_GRAY,
  COLOR_GREEN,
  COLOR_RED,
  field,
  userLink,
  viewercardLink,
} from "./format.ts";

export const unbanRequestCreate: DiscordFormatter = (event, target) => {
  const fields: EmbedField[] = [];
  if (!target.hideBroadcaster) {
    fields.push(field("Broadcaster", userLink(event, "broadcaster_user")));
  }
  fields.push(
    field(
      "User",
      `${userLink(event, "user")} - ${
        viewercardLink(event.broadcaster_user_login, event.user_login)
      }`,
    ),
  );
  if (event.created_at) {
    fields.push(field("Created at", unixTimestamp(event.created_at)));
  }
  return {
    embeds: [{
      color: COLOR_RED,
      title: event.id
        ? `New Unban Request (${event.id}) created`
        : "New Unban Request created",
      fields,
      description: `**Request Text:**\n${codeBlock(event.text)}`,
    }],
  };
};

const STATUS_COLORS: Record<string, number> = {
  approved: COLOR_GREEN,
  denied: COLOR_RED,
};

export const unbanRequestResolve: DiscordFormatter = (event, target) => {
  if (!event.status) return null;
  const fields: EmbedField[] = [];
  if (event.id) fields.push(field("Unban Request ID", event.id));
  fields.push(field("Status", event.status));
  if (!target.hideBroadcaster) {
    fields.push(field("Broadcaster", userLink(event, "broadcaster_user")));
  }
  if (event.moderator_user_id) {
    fields.push(field("Moderator", userLink(event, "moderator_user")));
  }
  fields.push(
    field(
      "User",
      `${userLink(event, "user")} - ${
        viewercardLink(event.broadcaster_user_login, event.user_login)
      }`,
    ),
  );
  return {
    embeds: [{
      color: STATUS_COLORS[event.status] ?? COLOR_GRAY,
      title: event.id
        ? `Unban Request ${event.id} ${event.status}`
        : `Unban Request ${event.status}`,
      fields,
      description: `**Resolution Text:**\n${codeBlock(event.resolution_text)}`,
    }],
  };
};
