// The only file that knows which AI service is used. To switch services, change this file.
// Server only: GEMINI_API_KEY has no NEXT_PUBLIC_ prefix, so it is never sent to the browser.

// Tried in order. Flash-Lite comes first because it answers in seconds: on the free tier the larger
// gemini-3.8-flash often stalls for 30 seconds or more. The second is for when the first is busy or slow.
const MODELS = [
  { name: "gemini-3.5-flash-lite", seconds: 15 },
  { name: "gemini-3.6-flash", seconds: 25 },
];
const URL = "https://generativelanguage.googleapis.com/v1beta/interactions";

export type AIFailure = "no-key" | "bad-key" | "busy" | "slow" | "offline" | "no-answer";
export class AIError extends Error {
  constructor(readonly reason: AIFailure, detail: string = reason) {
    super(detail);
  }
}

type Reply = {
  status?: string;
  steps?: { type: string; content?: { type: string; text?: string }[] }[];
};

/** Asks for one answer in the shape of a JSON Schema. The caller must still check the values. */
export async function askForJson(instructions: string, input: string, schema: object): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AIError("no-key");

  let failure = new AIError("no-answer");
  for (const model of MODELS) {
    try {
      return await ask(model, key, instructions, input, schema);
    } catch (error) {
      if (!(error instanceof AIError)) throw error;
      failure = error;
      console.warn(`AI: ${model.name} failed: ${error.reason} (${error.message})`);
      // Another model cannot help with these.
      if (error.reason === "bad-key" || error.reason === "offline") break;
    }
  }
  throw failure;
}

async function ask(model: (typeof MODELS)[number], key: string, instructions: string, input: string, schema: object): Promise<unknown> {
  let res: Response;
  let text: string;
  try {
    res = await fetch(URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        model: model.name,
        system_instruction: instructions,
        input,
        response_format: { type: "text", mime_type: "application/json", schema },
        generation_config: { thinking_level: "low", max_output_tokens: 4000 },
        store: false,
      }),
      signal: AbortSignal.timeout(model.seconds * 1000),
    });
    text = await res.text();
  } catch (error) {
    const { name, cause } = error as Error & { cause?: { code?: string } };
    throw new AIError(name === "TimeoutError" ? "slow" : "offline", cause?.code ?? name);
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403 || text.includes("API_KEY_INVALID")) throw new AIError("bad-key", `HTTP ${res.status}`);
    if (res.status === 429 || res.status >= 500) throw new AIError("busy", `HTTP ${res.status}`);
    throw new AIError("no-answer", `HTTP ${res.status}`);
  }

  try {
    const reply = JSON.parse(text) as Reply;
    if (reply.status !== "completed") throw new Error(`status ${reply.status}`);
    const answer = reply.steps?.findLast((s) => s.type === "model_output")?.content;
    return JSON.parse((answer ?? []).map((c) => (c.type === "text" ? c.text : "")).join(""));
  } catch (error) {
    // A parse error can quote the answer, so only its kind is kept.
    throw new AIError("no-answer", error instanceof SyntaxError ? "unreadable answer" : (error as Error).message);
  }
}
