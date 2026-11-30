// Manage EventSub webhook subscriptions for this app.
// https://dev.twitch.tv/docs/api/reference/#create-eventsub-subscription

import { parseArgs } from "@std/cli/parse-args";
import {
  getAppAccessToken,
  getUser,
  helix,
  requireEnv,
} from "../src/twitch.ts";

const USAGE = `Usage: deno task subs <command>

Commands:
  list [--status <status>] [--type <type>]
      List all EventSub subscriptions of this app
  create <type> <channel> [--moderator <login>] [--direction <direction>]
         [--version <version>]
      Subscribe to <type> for the channel (login name), e.g.
      create channel.unban_request.create somestreamer --moderator somemod
      create channel.raid somestreamer --direction incoming
      --direction (channel.raid only): outgoing (default) or incoming
  delete <subscription id>...
      Delete subscriptions

Environment: TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET, EVENTSUB_SECRET,
EVENTSUB_CALLBACK_URL (public URL of this app), MODERATOR_LOGIN (default for
--moderator)`;

/** Subscription types whose condition also needs a moderator user ID. */
const NEEDS_MODERATOR = new Set([
  "channel.unban_request.create",
  "channel.unban_request.resolve",
]);

const args = parseArgs(Deno.args, {
  string: ["status", "type", "moderator", "direction", "version"],
  boolean: ["help"],
  alias: { h: "help" },
});
const [command, ...rest] = args._.map(String);

if (args.help || !command) {
  console.log(USAGE);
  Deno.exit(command ? 0 : 1);
}

const clientId = requireEnv("TWITCH_CLIENT_ID");
const token = await getAppAccessToken(
  clientId,
  requireEnv("TWITCH_CLIENT_SECRET"),
);

async function userId(login: string) {
  const user = await getUser(clientId, token, { login: login.toLowerCase() });
  if (!user) throw new Error(`Twitch user ${login} not found`);
  return user.id;
}

switch (command) {
  case "list": {
    const params = new URLSearchParams();
    if (args.status) params.set("status", args.status);
    if (args.type) params.set("type", args.type);
    const rows = [];
    let after: string | undefined;
    do {
      if (after) params.set("after", after);
      const page = await helix(
        clientId,
        token,
        `eventsub/subscriptions?${params}`,
      );
      for (const sub of page.data) {
        rows.push({
          id: sub.id,
          type: `${sub.type} v${sub.version}`,
          status: sub.status,
          condition: Object.entries(sub.condition)
            .filter(([, v]) => v)
            .map(([k, v]) => `${k}=${v}`)
            .join(" "),
          callback: sub.transport.callback,
        });
      }
      after = page.pagination?.cursor;
    } while (after);
    if (rows.length) console.table(rows);
    else console.log("No subscriptions.");
    break;
  }
  case "create": {
    const [type, channel] = rest;
    if (!type || !channel) {
      console.error(USAGE);
      Deno.exit(1);
    }
    const condition: Record<string, string> = {};
    if (type === "channel.raid") {
      const direction = args.direction ?? "outgoing";
      if (direction !== "outgoing" && direction !== "incoming") {
        throw new Error("--direction must be outgoing or incoming");
      }
      const side = direction === "outgoing" ? "from" : "to";
      condition[`${side}_broadcaster_user_id`] = await userId(channel);
    } else {
      condition.broadcaster_user_id = await userId(channel);
    }
    if (NEEDS_MODERATOR.has(type)) {
      const moderator = args.moderator ?? Deno.env.get("MODERATOR_LOGIN");
      if (!moderator) {
        throw new Error(`${type} needs --moderator or MODERATOR_LOGIN`);
      }
      condition.moderator_user_id = await userId(moderator);
    }
    const result = await helix(clientId, token, "eventsub/subscriptions", {
      method: "POST",
      body: JSON.stringify({
        type,
        version: args.version ?? "1",
        condition,
        transport: {
          method: "webhook",
          callback: requireEnv("EVENTSUB_CALLBACK_URL"),
          secret: requireEnv("EVENTSUB_SECRET"),
        },
      }),
    });
    const sub = result.data[0];
    console.log(`Created ${sub.type} subscription ${sub.id} (${sub.status})`);
    break;
  }
  case "delete": {
    if (rest.length === 0) {
      console.error(USAGE);
      Deno.exit(1);
    }
    for (const id of rest) {
      await helix(
        clientId,
        token,
        `eventsub/subscriptions?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      console.log(`Deleted ${id}`);
    }
    break;
  }
  default:
    console.error(`Unknown command: ${command}\n\n${USAGE}`);
    Deno.exit(1);
}
