import { assertEquals, assertRejects } from "@std/assert";
import type { TwitchChatTarget } from "./config.ts";
import { renderTemplate, TwitchChat } from "./twitch-chat.ts";

const event = {
  to_broadcaster_user_login: "target",
  to_broadcaster_user_name: "Target",
  viewers: 42,
};

Deno.test("renderTemplate replaces every known field", () => {
  assertEquals(
    renderTemplate(
      "<to_broadcaster_user_name>: twitch.tv/<to_broadcaster_user_login> (<viewers>) <to_broadcaster_user_name> <unknown>",
      event,
    ),
    "Target: twitch.tv/target (42) Target <unknown>",
  );
  assertEquals(renderTemplate("x".repeat(600), event).length, 500);
});

interface Call {
  url: string;
  auth: string | null;
  body: unknown;
}

/** Replaces fetch with a fake Twitch API for the duration of `fn`. */
async function withFakeTwitch(
  responses: Record<string, Response[]>,
  fn: (calls: Call[]) => Promise<void>,
) {
  const calls: Call[] = [];
  let tokenCount = 0;
  const original = globalThis.fetch;
  const fakeFetch = (input: string | URL, init?: RequestInit) => {
    const url = new URL(input.toString());
    if (url.host === "id.twitch.tv") {
      return Response.json({ access_token: `token${++tokenCount}` });
    }
    const key = url.pathname.replace("/helix/", "");
    calls.push({
      url: url.toString(),
      auth: new Headers(init?.headers).get("Authorization"),
      body: JSON.parse(String(init?.body)),
    });
    return responses[key].shift()!;
  };
  globalThis.fetch =
    ((input: string | URL, init?: RequestInit) =>
      Promise.resolve(fakeFetch(input, init))) as typeof fetch;
  try {
    await fn(calls);
  } finally {
    globalThis.fetch = original;
  }
}

const sent = () =>
  Response.json({ data: [{ message_id: "m", is_sent: true }] });
const target: TwitchChatTarget = {
  event: "channel.raid",
  type: "twitch-chat",
  senderId: "9",
  message:
    "<to_broadcaster_user_name>: https://twitch.tv/<to_broadcaster_user_login>",
};

Deno.test("send: chat message into the configured channel", async () => {
  await withFakeTwitch({ "chat/messages": [sent()] }, async (calls) => {
    await new TwitchChat("cid", "secret").send("1", target, event);
    assertEquals(calls[0].body, {
      broadcaster_id: "1",
      sender_id: "9",
      message: "Target: https://twitch.tv/target",
    });
    assertEquals(calls[0].auth, "Bearer token1");
  });
});

Deno.test("send: announcement", async () => {
  await withFakeTwitch(
    { "chat/announcements": [new Response(null, { status: 204 })] },
    async (calls) => {
      await new TwitchChat("cid", "secret").send(
        "1",
        { ...target, announcement: true, color: "purple" },
        event,
      );
      const url = new URL(calls[0].url);
      assertEquals(url.searchParams.get("broadcaster_id"), "1");
      assertEquals(url.searchParams.get("moderator_id"), "9");
      assertEquals(calls[0].body, {
        message: "Target: https://twitch.tv/target",
        color: "purple",
      });
    },
  );
});

Deno.test("send: dropped messages are reported", async () => {
  const dropped = Response.json({
    data: [{
      message_id: "",
      is_sent: false,
      drop_reason: { code: "msg_duplicate", message: "duplicate" },
    }],
  });
  await withFakeTwitch({ "chat/messages": [dropped] }, async () => {
    await assertRejects(
      () => new TwitchChat("cid", "secret").send("1", target, event),
      Error,
      "msg_duplicate",
    );
  });
});

Deno.test("send: gets a new token once on 401", async () => {
  await withFakeTwitch(
    { "chat/messages": [new Response("", { status: 401 }), sent()] },
    async (calls) => {
      await new TwitchChat("cid", "secret").send("1", target, event);
      assertEquals(calls.map((c) => c.auth), [
        "Bearer token1",
        "Bearer token2",
      ]);
    },
  );
});
