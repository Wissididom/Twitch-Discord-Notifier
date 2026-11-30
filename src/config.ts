export interface EventTarget {
  /** EventSub subscription type, e.g. `channel.unban_request.create` */
  event: string;
  /** Discord webhook URL */
  webhook: string;
  /** ID of the thread to post into, or null to post into the channel */
  threadId?: string | null;
  /** Hide the broadcaster field in the embed */
  hideBroadcaster?: boolean;
}

export interface ChannelConfig {
  /** Twitch broadcaster user ID */
  channel: string;
  events: EventTarget[];
}

export type Config = ChannelConfig[];

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Invalid config: ${message}`);
}

export function parseConfig(raw: unknown): Config {
  assert(Array.isArray(raw), "top level must be an array");
  raw.forEach((channel, i) => {
    assert(
      typeof channel?.channel === "string" && channel.channel.length > 0,
      `[${i}].channel must be a non-empty string`,
    );
    assert(Array.isArray(channel.events), `[${i}].events must be an array`);
    channel.events.forEach((target: EventTarget, j: number) => {
      const path = `[${i}].events[${j}]`;
      assert(typeof target?.event === "string", `${path}.event missing`);
      assert(
        typeof target.webhook === "string" &&
          URL.canParse(target.webhook),
        `${path}.webhook must be a URL`,
      );
      assert(
        target.threadId == null || typeof target.threadId === "string",
        `${path}.threadId must be a string or null`,
      );
    });
  });
  return raw as Config;
}

export async function loadConfig(path = "config.json"): Promise<Config> {
  return parseConfig(JSON.parse(await Deno.readTextFile(path)));
}

export function findTargets(
  config: Config,
  channelId: string,
  eventType: string,
): EventTarget[] {
  return config
    .filter((c) => c.channel === channelId)
    .flatMap((c) => c.events)
    .filter((e) => e.event === eventType);
}
