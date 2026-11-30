// https://dev.twitch.tv/docs/eventsub/reference/channel (channel.raid)

import type { EmbedField } from "../discord.ts";
import { COLOR_PURPLE, field, userLink } from "./format.ts";
import type { EventHandler } from "./types.ts";

export const raid: EventHandler = {
  contexts: (event) => [
    { channelId: event.from_broadcaster_user_id, direction: "outgoing" },
    { channelId: event.to_broadcaster_user_id, direction: "incoming" },
  ],
  discord: (event, target, { direction }) => {
    const outgoing = direction === "outgoing";
    const fields: EmbedField[] = [];
    if (!(target.hideBroadcaster && outgoing)) {
      fields.push(field("From", userLink(event, "from_broadcaster_user")));
    }
    if (!(target.hideBroadcaster && !outgoing)) {
      fields.push(field("To", userLink(event, "to_broadcaster_user")));
    }
    fields.push(field("Viewers", String(event.viewers)));
    return {
      embeds: [{
        color: COLOR_PURPLE,
        title: outgoing
          ? `Raiding ${event.to_broadcaster_user_name}`
          : `Raided by ${event.from_broadcaster_user_name}`,
        fields,
      }],
    };
  },
};
