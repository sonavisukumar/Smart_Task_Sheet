import { AIError, askForJson, type AIFailure } from "@/lib/ai";
import { DRAFT_SCHEMA, INSTRUCTIONS, MAX_SENTENCE, describeRequest, isDate, isRawDraft, toDraft } from "@/lib/draft";
import { supabaseServer } from "@/lib/supabase/server";

// Runs only on the server, so the AI key never reaches the browser. It reads names and returns a draft.
// It has no way to create or change a task.

const problem = (status: number, message: string) => Response.json({ message }, { status });

const EXPLAIN: Record<AIFailure, string> = {
  "no-key": "AI drafting is not set up yet. Add your free Gemini key to .env.local. The README has the steps.",
  "bad-key": "Google did not accept the AI key in .env.local. Check that it was copied in full.",
  busy: "The AI service is busy or today's free limit is used up. Try again later or fill in the form yourself.",
  slow: "The AI service is taking too long right now. Try again in a minute or fill in the form yourself.",
  offline: "Cannot reach the AI service. Check your connection and try again.",
  "no-answer": "AI could not turn that into a task. Try wording it differently.",
};

export async function POST(request: Request) {
  const db = await supabaseServer();
  const { data: auth } = await db.auth.getClaims();
  if (!auth?.claims) return problem(401, "Sign in again to use AI drafting.");

  const body = await request.json().catch(() => null);
  const sentence = typeof body?.sentence === "string" ? body.sentence.trim() : "";
  if (!sentence || !isDate(body?.today)) return problem(400, "Describe the task first.");
  if (sentence.length > MAX_SENTENCE) return problem(400, `Keep it under ${MAX_SENTENCE} characters.`);

  // Row-level security limits both lists to the signed-in person's own workspace.
  const [clients, members] = await Promise.all([
    db.from("clients").select("id, name").eq("is_active", true).order("name"),
    db.from("team_members").select("id, name").eq("is_active", true).order("name"),
  ]);
  if (clients.error || members.error) return problem(502, "Cannot read your clients and team right now.");

  try {
    const answer = await askForJson(INSTRUCTIONS, describeRequest(sentence, body.today, clients.data, members.data), DRAFT_SCHEMA);
    if (!isRawDraft(answer)) throw new AIError("no-answer", "wrong shape");
    return Response.json(toDraft(answer, clients.data, members.data));
  } catch (error) {
    if (!(error instanceof AIError)) throw error;
    console.error("AI draft failed:", error.reason, error.message);
    return problem(error.reason === "no-key" ? 503 : 502, EXPLAIN[error.reason]);
  }
}
