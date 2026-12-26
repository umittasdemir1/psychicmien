/** One request to OpenAI that answers with a JSON object. Env: OPENAI_API_KEY, OPENAI_MODEL (required), OPENAI_EFFORT. */
export async function ask(instructions: string, input: string): Promise<Record<string, unknown>> {
  const key = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL?.trim();
  if (!key || !model) throw new Error("OPENAI_API_KEY and OPENAI_MODEL must be set");
  const effort = process.env.OPENAI_EFFORT?.trim();
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      instructions,
      input,
      text: { format: { type: "json_object" } },
      ...(effort ? { reasoning: { effort } } : {}),
      store: false,
    }),
    signal: AbortSignal.timeout(300_000),
  });
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).replace(/sk-[A-Za-z0-9_-]+/g, "sk-…").slice(0, 300);
    throw new Error(`OpenAI ${res.status}: ${body}`);
  }
  const data = (await res.json()) as { output?: { type?: string; content?: { type?: string; text?: string }[] }[] };
  const text = (data.output ?? [])
    .filter((o) => o.type === "message")
    .flatMap((o) => o.content ?? [])
    .filter((c) => c.type === "output_text")
    .map((c) => c.text ?? "")
    .join("");
  return JSON.parse(text) as Record<string, unknown>;
}
