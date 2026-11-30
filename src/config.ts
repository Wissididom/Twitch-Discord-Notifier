export type Direction = "outgoing" | "incoming";

interface BaseTarget {
  /** EventSub subscription type, e.g. `channel.unban_request.create` */
  event: string;
  /**
   * Only for events between two channels (`channel.raid`): react only to
   * raids by this channel (`outgoing`) or to this channel (`incoming`).
   * Both if omitted.
   */
  direction?: Direction;
}

export interface DiscordTarget extends BaseTarget {
  type?: "discord";
  /** Discord webhook URL */
  webhook: string;
  /** ID of the thread to post into, or null to post into the channel */
  threadId?: string | null;
  /** Hide the field of the configured channel in the embed */
  hideBroadcaster?: boolean;
}

export const ANNOUNCEMENT_COLORS = [
  "blue",
  "green",
  "orange",
  "purple",
  "primary",
] as const;

export interface TwitchChatTarget extends BaseTarget {
  type: "twitch-chat";
  /** User ID of the account that sends the message */
  senderId: string;
  /** Message template, `<field>` is replaced with the event's field */
  message: string;
  /** Send as announcement instead of a normal chat message */
  announcement?: boolean;
  /** Announcement color, defaults to the channel's primary color */
  color?: typeof ANNOUNCEMENT_COLORS[number];
}

export type EventTarget = DiscordTarget | TwitchChatTarget;

export interface ChannelConfig {
  /** Twitch broadcaster user ID */
  channel: string;
  events: EventTarget[];
}

export type Config = ChannelConfig[];

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Invalid config: ${message}`);
}

function validateTarget(target: EventTarget, path: string) {
  assert(typeof target?.event === "string", `${path}.event missing`);
  assert(
    target.direction == null ||
      ["outgoing", "incoming"].includes(target.direction),
    `${path}.direction must be "outgoing" or "incoming"`,
  );
  switch (target.type ?? "discord") {
    case "discord": {
      const t = target as DiscordTarget;
      assert(
        typeof t.webhook === "string" && URL.canParse(t.webhook),
        `${path}.webhook must be a URL`,
      );
      assert(
        t.threadId == null || typeof t.threadId === "string",
        `${path}.threadId must be a string or null`,
      );
      break;
    }
    case "twitch-chat": {
      const t = target as TwitchChatTarget;
      assert(
        typeof t.senderId === "string" && /^\d+$/.test(t.senderId),
        `${path}.senderId must be a Twitch user ID`,
      );
      assert(
        typeof t.message === "string" && t.message.length > 0,
        `${path}.message must be a non-empty string`,
      );
      assert(
        t.color == null || ANNOUNCEMENT_COLORS.includes(t.color),
        `${path}.color must be one of ${ANNOUNCEMENT_COLORS.join(", ")}`,
      );
      break;
    }
    default:
      assert(false, `${path}.type must be "discord" or "twitch-chat"`);
  }
}

export function parseConfig(raw: unknown): Config {
  assert(Array.isArray(raw), "top level must be an array");
  raw.forEach((channel, i) => {
    assert(
      typeof channel?.channel === "string" && channel.channel.length > 0,
      `[${i}].channel must be a non-empty string`,
    );
    assert(Array.isArray(channel.events), `[${i}].events must be an array`);
    channel.events.forEach((target: EventTarget, j: number) =>
      validateTarget(target, `[${i}].events[${j}]`)
    );
  });
  return raw as Config;
}

export async function loadConfig(path = "config.json"): Promise<Config> {
  return parseConfig(JSON.parse(await Deno.readTextFile(path)));
}

export function usesTwitchChat(config: Config) {
  return config.some((c) => c.events.some((e) => e.type === "twitch-chat"));
}

export function findTargets(
  config: Config,
  channelId: string,
  eventType: string,
  direction?: Direction,
): EventTarget[] {
  return config
    .filter((c) => c.channel === channelId)
    .flatMap((c) => c.events)
    .filter((e) => e.event === eventType)
    .filter((e) => !e.direction || !direction || e.direction === direction);
}
