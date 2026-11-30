// https://dev.twitch.tv/docs/eventsub/reference/channel (channel.raid)

import type { EmbedField } from "../discord.ts";
import { COLOR_PURPLE, field, userLink } from "./format.ts";
import type { EventContext, EventHandler } from "./types.ts";

export const raid: EventHandler = {
  // A raid subscription is either for outgoing (from_broadcaster_user_id) or
  // incoming (to_broadcaster_user_id) raids. If both channels of a raid have
  // a subscription, Twitch sends one notification per subscription, so only
  // route each notification to the side that subscribed.
  contexts: (event, { condition }) => {
    const contexts: EventContext[] = [];
    if (condition.from_broadcaster_user_id) {
      contexts.push({
        channelId: event.from_broadcaster_user_id,
        direction: "outgoing",
      });
    }
    if (condition.to_broadcaster_user_id) {
      contexts.push({
        channelId: event.to_broadcaster_user_id,
        direction: "incoming",
      });
    }
    return contexts;
  },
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
