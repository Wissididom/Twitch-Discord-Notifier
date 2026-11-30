import type { EmbedField } from "../discord.ts";

export const COLOR_RED = 0xcc3333;
export const COLOR_GREEN = 0xaaff00;
export const COLOR_GRAY = 0x808080;
export const COLOR_PURPLE = 0x9146ff; // Twitch purple

/** Formats a Twitch user (prefix e.g. `user`, `broadcaster_user`) as a link. */
export function userLink(
  // deno-lint-ignore no-explicit-any
  event: Record<string, any>,
  prefix: string,
) {
  const login = event[`${prefix}_login`];
  return `[\`${
    event[`${prefix}_name`]
  }\` (\`${login}\`)](<https://www.twitch.tv/${login}>) (ID: ${
    event[`${prefix}_id`]
  })`;
}

export function viewercardLink(broadcasterLogin: string, userLogin: string) {
  return `[Open Viewercard](<https://www.twitch.tv/popout/${broadcasterLogin}/viewercard/${userLogin}>)`;
}

export function field(name: string, value: string): EmbedField {
  return { name, value, inline: false };
}
