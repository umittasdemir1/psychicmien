/**
 * OpenAI Responses API call (server only). OpenAI recommends Responses over Chat Completions for GPT-6.x reasoning
 * models (developers.openai.com/api/docs/guides/text, checked 2026-11-19). The key is a Worker secret
 * (OPENAI_API_KEY) and never logged; errors carry the HTTP status and a short provider message only.
 */
export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface Completion {
  text: string;
  model: string;
  inputTokens: number;
  /** Input tokens served from OpenAI's prompt cache (billed cheaper). */
  cachedTokens: number;
  outputTokens: number;
}

/** retryable: worth another attempt later (rate limit, overload, timeout, network). Not: bad key, model, request, no quota. */
export class OpenAIError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
  }
}

export type Fetch = typeof fetch;

export const EFFORTS = ["none", "low", "medium", "high", "xhigh", "max"] as const;
export type Effort = (typeof EFFORTS)[number];

interface ResponsesBody {
  model?: string;
  status?: string;
  incomplete_details?: { reason?: string } | null;
  output?: { type?: string; content?: { type?: string; text?: string }[] }[];
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    input_tokens_details?: { cached_tokens?: number };
  };
}

/** Joins every output_text part of every message item (the output array can also hold reasoning items). */
export function outputText(data: ResponsesBody): string {
  return (data.output ?? [])
    .filter((o) => o.type === "message")
    .flatMap((o) => o.content ?? [])
    .filter((c) => c.type === "output_text" && typeof c.text === "string")
    .map((c) => c.text)
    .join("")
    .trim();
}

export async function chat(
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  o: {
    maxTokens?: number;
    effort?: Effort | "";
    timeoutMs?: number;
    fetchImpl?: Fetch;
  } = {},
): Promise<Completion> {
  const instructions = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const input = messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role, content: m.content }));
  let res: Response;
  try {
    res = await (o.fetchImpl ?? fetch)("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        ...(instructions ? { instructions } : {}),
        input,
        max_output_tokens: o.maxTokens ?? 32000,
        ...(o.effort ? { reasoning: { effort: o.effort } } : {}),
        store: false,
      }),
      signal: AbortSignal.timeout(o.timeoutMs ?? 300_000),
    });
  } catch (e) {
    throw new OpenAIError(`OpenAI bağlantı hatası (${e instanceof Error ? e.name : "?"})`, true);
  }
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).replace(/sk-[A-Za-z0-9_-]+/g, "sk-…");
    let msg = body.slice(0, 300);
    let code = "";
    try {
      const err = (
        JSON.parse(body) as {
          error?: { message?: string; code?: string; type?: string };
        }
      ).error;
      msg = err?.message?.slice(0, 300) ?? msg;
      code = err?.code ?? err?.type ?? "";
    } catch {
      /* not JSON */
    }
    // OpenAI's prompt filter sometimes flags an ordinary reading that passed before with the same text; the same
    // request is simply tried again later (no change to the content), up to the normal 3 attempts.
    const flagged = res.status === 400 && /flagged|usage polic/i.test(msg);
    const retryable = (res.status === 429 && code !== "insufficient_quota") || res.status === 408 || res.status >= 500 || flagged;
    throw new OpenAIError(`OpenAI ${res.status}: ${msg}`, retryable);
  }
  const data = (await res.json()) as ResponsesBody;
  if (data.status === "incomplete") throw new OpenAIError(`OpenAI cevabı yarım kaldı (${data.incomplete_details?.reason ?? "?"})`, false);
  const text = outputText(data);
  if (!text) throw new OpenAIError(`OpenAI boş cevap döndü (${data.status ?? "?"})`, true);
  return {
    text,
    model: data.model ?? model,
    inputTokens: data.usage?.input_tokens ?? 0,
    cachedTokens: data.usage?.input_tokens_details?.cached_tokens ?? 0,
    outputTokens: data.usage?.output_tokens ?? 0,
  };
}
