import { assertEquals, assertThrows } from "@std/assert";
import { findTargets, parseConfig } from "./config.ts";

const config = parseConfig([
  {
    channel: "1",
    events: [
      { event: "a", webhook: "https://discord.com/api/webhooks/1/x" },
      { event: "a", webhook: "https://discord.com/api/webhooks/2/y" },
      { event: "b", webhook: "https://discord.com/api/webhooks/3/z" },
    ],
  },
]);

Deno.test("findTargets returns all matching targets", () => {
  assertEquals(findTargets(config, "1", "a").length, 2);
  assertEquals(findTargets(config, "1", "c"), []);
  assertEquals(findTargets(config, "2", "a"), []);
});

Deno.test("parseConfig rejects invalid configs", () => {
  assertThrows(() => parseConfig({}));
  assertThrows(() => parseConfig([{ channel: "1" }]));
  assertThrows(() =>
    parseConfig([{ channel: "1", events: [{ event: "a", webhook: "nope" }] }])
  );
});

Deno.test("example.config.json is valid", async () => {
  // The example uses a placeholder webhook, so only check the structure
  const raw = JSON.parse(await Deno.readTextFile("example.config.json"));
  raw[0].events[0].webhook = "https://discord.com/api/webhooks/1/x";
  raw[0].events[0].threadId = null;
  parseConfig(raw);
});

Deno.test("parseConfig validates twitch-chat targets", () => {
  const chat = {
    event: "channel.raid",
    type: "twitch-chat",
    senderId: "9",
    message: "hi",
  };
  parseConfig([{ channel: "1", events: [chat] }]);
  for (
    const invalid of [
      { ...chat, senderId: "name" },
      { ...chat, message: "" },
      { ...chat, color: "pink" },
      { ...chat, direction: "sideways" },
      { ...chat, type: "slack" },
    ]
  ) {
    assertThrows(() => parseConfig([{ channel: "1", events: [invalid] }]));
  }
});

Deno.test("findTargets filters by direction", () => {
  const config = parseConfig([{
    channel: "1",
    events: [
      { event: "r", webhook: "https://x.test/both" },
      { event: "r", webhook: "https://x.test/out", direction: "outgoing" },
      { event: "r", webhook: "https://x.test/in", direction: "incoming" },
    ],
  }]);
  const hooks = (direction?: "outgoing" | "incoming") =>
    findTargets(config, "1", "r", direction).map((t) =>
      "webhook" in t ? t.webhook : ""
    );
  assertEquals(hooks("outgoing"), [
    "https://x.test/both",
    "https://x.test/out",
  ]);
  assertEquals(hooks("incoming"), ["https://x.test/both", "https://x.test/in"]);
  assertEquals(hooks().length, 3);
});
