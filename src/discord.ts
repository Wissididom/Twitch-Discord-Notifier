export interface EmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface Embed {
  title?: string;
  description?: string;
  color?: number;
  fields?: EmbedField[];
  timestamp?: string;
}

export interface WebhookPayload {
  content?: string;
  embeds?: Embed[];
}

const MAX_ATTEMPTS = 3;

function buildWebhookUrl(webhookUrl: string, threadId?: string | null) {
  const url = new URL(webhookUrl);
  url.searchParams.set("wait", "true");
  if (threadId) url.searchParams.set("thread_id", threadId);
  return url;
}

/**
 * Executes a Discord webhook. Retries on rate limits (429) and server errors,
 * throws if the message could not be delivered.
 */
export async function executeWebhook(
  webhookUrl: string,
  threadId: string | null | undefined,
  payload: WebhookPayload,
): Promise<void> {
  const body = JSON.stringify({
    ...payload,
    // Never ping anyone, no matter what users put into their messages
    allowed_mentions: { parse: [] },
  });
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const res = await fetch(buildWebhookUrl(webhookUrl, threadId), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (res.ok) {
      await res.body?.cancel();
      return;
    }
    const text = await res.text();
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt === MAX_ATTEMPTS) {
      throw new Error(`Discord webhook failed (${res.status}): ${text}`);
    }
    let delaySeconds = attempt;
    if (res.status === 429) {
      delaySeconds = Number(res.headers.get("Retry-After")) ||
        Number(JSON.parse(text || "{}").retry_after) || delaySeconds;
    }
    await new Promise((r) => setTimeout(r, delaySeconds * 1000));
  }
}

/** Makes user-provided text safe to put inside a ``` code block. */
export function codeBlock(text: string | null | undefined, maxLength = 3900) {
  if (!text) return "```N/A```";
  let safe = text.replaceAll("```", "`\u200b`\u200b`");
  if (safe.length > maxLength) safe = safe.slice(0, maxLength - 1) + "…";
  return "```" + safe + "```";
}

export function unixTimestamp(iso: string, style = "F") {
  return `<t:${Math.floor(Date.parse(iso) / 1000)}:${style}>`;
}
