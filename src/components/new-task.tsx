"use client";

import { Sparkles } from "lucide-react";
import { createContext, useContext, useEffect, useState } from "react";
import { toast } from "sonner";
import { MAX_SENTENCE, type Draft } from "@/lib/draft";
import { useStore } from "@/lib/store";
import { CATEGORY_SUGGESTIONS, type Priority, type Status, type TaskInput } from "@/lib/types";
import { PRIORITY_OPTIONS, STATUS_OPTIONS, useClientOptions, useMemberOptions } from "./task-fields";
import { Button, Field, Input, Textarea } from "./ui/basics";
import { Dialog } from "./ui/dialog";
import { Picker } from "./ui/picker";

type Preset = Partial<Pick<TaskInput, "client_id" | "assignee_id" | "status">>;
const NewTaskContext = createContext<(preset?: Preset) => void>(() => {});

/** Opens the New task dialog, optionally with some fields already chosen. */
export const useNewTask = () => useContext(NewTaskContext);

export function NewTaskProvider({ children }: { children: React.ReactNode }) {
  const [preset, setPreset] = useState<Preset | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, [role=dialog], [role=alertdialog], [role=menu]")) return;
      e.preventDefault();
      setPreset({});
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <NewTaskContext.Provider value={(p) => setPreset(p ?? {})}>
      {children}
      <Dialog open={preset !== null} onOpenChange={(open) => !open && setPreset(null)} title="New task">
        {preset && <NewTaskForm preset={preset} onDone={() => setPreset(null)} />}
      </Dialog>
    </NewTaskContext.Provider>
  );
}

export const CategoryList = ({ id }: { id: string }) => {
  const { tasks } = useStore();
  const all = new Set([...CATEGORY_SUGGESTIONS, ...tasks.map((t) => t.category).filter(Boolean)]);
  return <datalist id={id}>{[...all].sort().map((c) => <option key={c} value={c} />)}</datalist>;
};

/** Asks the server for a draft. Returns a message instead when that doesn't work. */
async function requestDraft(sentence: string, today: string): Promise<Draft | string> {
  try {
    const res = await fetch("/api/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sentence, today }),
    });
    const body = await res.json();
    return res.ok ? (body as Draft) : (body.message as string);
  } catch {
    return "AI drafting didn't work this time. Try again.";
  }
}

function SentenceBox({ onDraft, onFail }: { onDraft: (draft: Draft) => void; onFail: (sentence: string) => void }) {
  const { today } = useStore();
  const [sentence, setSentence] = useState("");
  const [state, setState] = useState<"idle" | "working" | Draft | string>("idle");
  const working = state === "working";

  async function run() {
    if (!sentence.trim() || working) return;
    setState("working");
    const result = await requestDraft(sentence.trim(), today);
    setState(result);
    if (typeof result === "string") onFail(sentence.trim());
    else onDraft(result);
  }

  return (
    <div className="rounded-lg bg-brand-soft p-3">
      <label htmlFor="new-task-sentence" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-brand-ink">
        <Sparkles size={15} /> Describe it in a sentence
      </label>
      <Textarea id="new-task-sentence" autoFocus maxLength={MAX_SENTENCE} value={sentence} className="min-h-16"
        placeholder="ABC needs a claims check. Assign it to Sam, high priority, due Friday."
        onChange={(e) => setSentence(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
          // Enter drafts. It never creates the task, not even with Cmd or Ctrl held.
          e.preventDefault();
          e.stopPropagation();
          run();
        }} />
      <div className="mt-2 flex items-start justify-between gap-3">
        <div role="status" className="text-sm">
          {state === "idle" && <p className="text-muted">Goes to Google Gemini with your client and team names. Sample data only.</p>}
          {working && <p className="text-muted">Drafting…</p>}
          {typeof state === "object" && (
            <>
              <p className="font-medium">Draft ready. Check it below. Nothing is saved until you choose Create task.</p>
              {state.questions.map((q) => <p key={q} className="mt-1 font-medium text-pending-ink">{q}</p>)}
            </>
          )}
          {typeof state === "string" && state !== "idle" && !working && <p className="font-medium text-danger">{state}</p>}
        </div>
        <Button onClick={run} disabled={!sentence.trim() || working}>Fill in the form</Button>
      </div>
    </div>
  );
}

function NewTaskForm({ preset, onDone }: { preset: Preset; onDone: () => void }) {
  const { createTask, clientName, personName, clients } = useStore();
  const [title, setTitle] = useState("");
  const [client, setClient] = useState(preset.client_id ?? "");
  const [person, setPerson] = useState(preset.assignee_id ?? "none");
  const [priority, setPriority] = useState<Priority>("medium");
  const [status, setStatus] = useState<Status>(preset.status ?? "pending");
  const [due, setDue] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [another, setAnother] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const clientOptions = useClientOptions(client);
  const memberOptions = useMemberOptions(person);

  /** Fills in what the sentence said and leaves every other field as it was. */
  function fill(draft: Draft) {
    setProblem("");
    if (draft.title) setTitle(draft.title);
    if (draft.client_id) setClient(draft.client_id);
    if (draft.assignee_id) setPerson(draft.assignee_id);
    if (draft.priority) setPriority(draft.priority);
    if (draft.due_date) setDue(draft.due_date);
    if (draft.notes) setNotes(draft.notes);
  }

  async function submit() {
    if (saving) return;
    if (!title.trim()) return setProblem("Give the task a title.");
    if (!client) return setProblem("Choose a client.");
    setProblem("");
    setSaving(true);
    const task = await createTask({
      title: title.trim(), client_id: client, assignee_id: person === "none" ? null : person,
      priority, status, due_date: due || null, category: category.trim(), description, notes,
    });
    setSaving(false);
    if (!task) return;
    toast.success("Task created", { description: `${clientName(task.client_id)} · ${personName(task.assignee_id)}` });
    if (!another) return onDone();
    // Keep client, person, priority and date: the next task is often similar.
    setTitle("");
    setDescription("");
    setNotes("");
    document.getElementById("new-task-title")?.focus();
  }

  if (clients.length === 0) {
    return <p className="text-sm text-muted">Add a client first. Every task belongs to one.</p>;
  }
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => { e.preventDefault(); submit(); }}
      onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); } }}
    >
      {/* If AI is unavailable the sentence becomes the title, so nothing typed is lost. */}
      <SentenceBox onDraft={fill} onFail={(sentence) => setTitle((t) => t || sentence.slice(0, 300))} />
      <Field label="Task">
        <Input id="new-task-title" maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)}
          placeholder="Validate monthly claims file" className="h-10 text-base" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled label="Client">
          <Picker label="Client" value={client} options={clientOptions} onChange={setClient} placeholder="Choose a client" />
        </Labelled>
        <Labelled label="Assigned to">
          <Picker label="Assigned to" value={person} options={memberOptions} onChange={setPerson} />
        </Labelled>
        <Labelled label="Priority">
          <Picker label="Priority" value={priority} options={PRIORITY_OPTIONS} onChange={(v) => setPriority(v as Priority)} />
        </Labelled>
        <Field label="Due date">
          <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </Field>
        <Labelled label="Status">
          <Picker label="Status" value={status} options={STATUS_OPTIONS} onChange={(v) => setStatus(v as Status)} />
        </Labelled>
        <Field label="Category (optional)">
          <Input list="new-task-categories" maxLength={60} value={category} onChange={(e) => setCategory(e.target.value)} />
          <CategoryList id="new-task-categories" />
        </Field>
      </div>
      <Field label="Description (optional)">
        <Textarea className="min-h-16" value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <Field label="Notes (optional)">
        <Textarea className="min-h-16" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      {problem && <p role="alert" className="text-sm font-medium text-danger">{problem}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-brand" checked={another} onChange={(e) => setAnother(e.target.checked)} />
          Create another
        </label>
        <div className="flex gap-2">
          <Button onClick={onDone}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={saving}>{saving ? "Creating…" : "Create task"}</Button>
        </div>
      </div>
    </form>
  );
}

/** Like Field, for controls that already carry their own accessible name. */
const Labelled = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <span className="mb-1.5 block text-sm font-medium">{label}</span>
    {children}
  </div>
);
