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
