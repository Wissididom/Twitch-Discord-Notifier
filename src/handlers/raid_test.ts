import { assertEquals } from "@std/assert";
import { raid } from "./raid.ts";

const event = {
  from_broadcaster_user_id: "1",
  from_broadcaster_user_login: "raider",
  from_broadcaster_user_name: "Raider",
  to_broadcaster_user_id: "2",
  to_broadcaster_user_login: "target",
  to_broadcaster_user_name: "Target",
  viewers: 42,
};
const target = { event: "channel.raid", webhook: "https://example.com" };

function subscription(condition: Record<string, string>) {
  return { id: "s", type: "channel.raid", version: "1", status: "", condition };
}

Deno.test("raid: routed only to the side that subscribed", () => {
  assertEquals(
    raid.contexts!(
      event,
      subscription({
        from_broadcaster_user_id: "1",
        to_broadcaster_user_id: "",
      }),
    ),
    [{ channelId: "1", direction: "outgoing" }],
  );
  assertEquals(
    raid.contexts!(event, subscription({ to_broadcaster_user_id: "2" })),
    [{ channelId: "2", direction: "incoming" }],
  );
});

Deno.test("raid: outgoing and incoming embeds", () => {
  const outgoing = raid.discord(event, target, {
    channelId: "1",
    direction: "outgoing",
  })!.embeds![0];
  assertEquals(outgoing.title, "Raiding Target");
  assertEquals(outgoing.fields!.map((f) => f.name), ["From", "To", "Viewers"]);
  assertEquals(outgoing.fields![2].value, "42");

  const incoming = raid.discord(event, { ...target, hideBroadcaster: true }, {
    channelId: "2",
    direction: "incoming",
  })!.embeds![0];
  assertEquals(incoming.title, "Raided by Raider");
  // hideBroadcaster hides the configured channel, here the raid target
  assertEquals(incoming.fields!.map((f) => f.name), ["From", "Viewers"]);
});
