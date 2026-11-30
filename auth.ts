// Authorization code flow. A moderator/broadcaster visits /auth once to grant
// this app the scopes EventSub needs to create subscriptions for their channel.
// https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/#authorization-code-grant-flow

import type { Context } from "hono";
import { getUser, requireEnv } from "./src/twitch.ts";

const DEFAULT_SCOPES = ["moderator:read:unban_requests"];

function getScopes(): string[] {
  const scopes = Deno.env.get("TWITCH_SCOPES");
  return scopes ? scopes.split(/[\s,]+/).filter(Boolean) : DEFAULT_SCOPES;
}

export function auth(c: Context) {
  const url = new URL("https://id.twitch.tv/oauth2/authorize");
  url.searchParams.set("client_id", requireEnv("TWITCH_CLIENT_ID"));
  url.searchParams.set("redirect_uri", requireEnv("TWITCH_REDIRECT_URI"));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", getScopes().join(" "));
  return c.redirect(url.toString());
}

export async function authCallback(c: Context) {
  const { code, error, error_description: errorDescription } = c.req.query();
  if (error) {
    return c.text(
      `The following error occurred:\n${error}${
        errorDescription ? `\n${errorDescription}` : ""
      }`,
      400,
    );
  }
  if (!code) {
    return c.text(
      "This endpoint is intended to be redirected to from Twitch's auth flow. It is not meant to be called directly",
      400,
    );
  }
  const clientId = requireEnv("TWITCH_CLIENT_ID");
  const tokenResponse = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: requireEnv("TWITCH_CLIENT_SECRET"),
      code,
      grant_type: "authorization_code",
      redirect_uri: requireEnv("TWITCH_REDIRECT_URI"),
    }),
  });
  if (!tokenResponse.ok) {
    return c.text(await tokenResponse.text(), 502);
  }
  const { access_token: accessToken } = await tokenResponse.json();
  const user = await getUser(clientId, accessToken);
  if (!user) return c.text("Got tokens, but could not look up the user", 502);
  const name = user.display_name.toLowerCase() === user.login
    ? user.display_name
    : `${user.display_name} (${user.login})`;
  return c.text(`Got Tokens for ${name}`);
}
