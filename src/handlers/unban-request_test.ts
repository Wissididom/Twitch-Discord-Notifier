import { assertEquals, assertStringIncludes } from "@std/assert";
import { unbanRequestCreate, unbanRequestResolve } from "./unban-request.ts";

const base = {
  id: "60",
  broadcaster_user_id: "1",
  broadcaster_user_login: "streamer",
  broadcaster_user_name: "Streamer",
  user_id: "2",
  user_login: "viewer",
  user_name: "Viewer",
};
const target = { event: "", webhook: "https://example.com" };
const ctx = { channelId: "1" };

Deno.test("create: builds embed and neutralises code fences", () => {
  const payload = unbanRequestCreate(
    {
      ...base,
      text: "please ``` @everyone",
      created_at: "2024-01-01T00:00:00Z",
    },
    target,
    ctx,
  )!;
  const embed = payload.embeds![0];
  assertEquals(embed.title, "New Unban Request (60) created");
  assertEquals(embed.fields!.map((f) => f.name), [
    "Broadcaster",
    "User",
    "Created at",
  ]);
  assertEquals(embed.fields![2].value, "<t:1704067200:F>");
  assertEquals(embed.description!.split("```").length, 3);
});

Deno.test("create: hideBroadcaster removes the field", () => {
  const payload = unbanRequestCreate(base, {
    ...target,
    hideBroadcaster: true,
  }, ctx)!;
  assertEquals(payload.embeds![0].fields!.map((f) => f.name), ["User"]);
  assertStringIncludes(payload.embeds![0].description!, "N/A");
});

Deno.test("resolve: colors by status and skips missing status", () => {
  const resolved = {
    ...base,
    moderator_user_id: "3",
    moderator_user_login: "mod",
    moderator_user_name: "Mod",
  };
  assertEquals(
    unbanRequestResolve({ ...resolved, status: "approved" }, target, ctx)!
      .embeds![0].color,
    0xaaff00,
  );
  assertEquals(
    unbanRequestResolve({ ...resolved, status: "canceled" }, target, ctx)!
      .embeds![0].color,
    0x808080,
  );
  assertEquals(unbanRequestResolve(resolved, target, ctx), null);
});
