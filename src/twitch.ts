export interface TwitchUser {
  id: string;
  login: string;
  display_name: string;
}

export function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Environment variable ${name} is not set`);
  return value;
}

export async function getUser(
  clientId: string,
  accessToken: string,
  query?: { id?: string; login?: string },
): Promise<TwitchUser | undefined> {
  const url = new URL("https://api.twitch.tv/helix/users");
  if (query?.id) url.searchParams.set("id", query.id);
  if (query?.login) url.searchParams.set("login", query.login);
  const res = await fetch(url, {
    headers: {
      "Client-ID": clientId,
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Get Users failed (${res.status}): ${await res.text()}`);
  }
  return (await res.json()).data[0];
}

/** Gets an app access token via the client credentials flow. */
export async function getAppAccessToken(
  clientId: string,
  clientSecret: string,
): Promise<string> {
  const res = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    }),
  });
  if (!res.ok) {
    throw new Error(
      `Getting app token failed (${res.status}): ${await res.text()}`,
    );
  }
  return (await res.json()).access_token;
}

/** Calls a Helix endpoint and throws with the response body on failure. */
export async function helix(
  clientId: string,
  accessToken: string,
  path: string,
  init: RequestInit = {},
  // deno-lint-ignore no-explicit-any
): Promise<any> {
  const res = await fetch(`https://api.twitch.tv/helix/${path}`, {
    ...init,
    headers: {
      "Client-ID": clientId,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(
      `${init.method ?? "GET"} ${path} failed (${res.status}): ${text}`,
    );
  }
  return text ? JSON.parse(text) : null;
}
