"use client";

import { PencilLine } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CategoryList, SENTENCE_ID, type Preset } from "@/components/new-task";
import { ClientLabel, PRIORITY_OPTIONS, STATUS_OPTIONS, useClientOptions, useMemberOptions } from "@/components/task-fields";
import { Button, Card, Field, Input, Textarea } from "@/components/ui/basics";
import { Picker } from "@/components/ui/picker";
import { cn } from "@/lib/cn";
import { MAX_SENTENCE, type Draft } from "@/lib/draft";
import { useStore } from "@/lib/store";
import type { Priority, Status, TaskInput } from "@/lib/types";
import { useUrlState } from "@/lib/url";

const JUST_ADDED = 5;

type Fields = Required<TaskInput>;

export default function NewTaskPage() {
  const { clients, members } = useStore();
  const params = useSearchParams();
  const [round, setRound] = useState(0);
  const [added, setAdded] = useState<string[]>([]);

  const known = (rows: { id: string }[], id: string | null) => rows.find((r) => r.id === id)?.id;
  const preset: Preset = {
    client_id: known(clients, params.get("client")),
    assignee_id: known(members, params.get("person")),
    status: STATUS_OPTIONS.find((o) => o.value === params.get("status"))?.value as Status | undefined,
  };

  if (clients.length === 0) {
    return (
      <div className="mx-auto max-w-2xl pt-[18vh] text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Add a client first</h1>
        <p className="mt-2 text-sm text-muted">
          Every task belongs to a client. <Link href="/clients" className="font-medium text-brand-ink underline">Go to Clients</Link>
        </p>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-2xl">
      {/* A new key starts a fresh sheet: after each task, and when another + button was used. */}
      <Composer
        key={`${params.get("client")}|${params.get("person")}|${params.get("status")}|${round}`}
        preset={preset}
        onRestart={() => setRound((r) => r + 1)}
        onCreated={(id) => { setAdded((ids) => [id, ...ids].slice(0, JUST_ADDED)); setRound((r) => r + 1); }}
      />
      <JustAdded ids={added} />
    </div>
  );
}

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

const blank = (preset: Preset): Fields => ({
  title: "", client_id: preset.client_id ?? "", assignee_id: preset.assignee_id ?? null, priority: "medium",
  status: preset.status ?? "pending", due_date: null, category: "", description: "", notes: "",
});

/** What a draft puts in the form. Anything the sentence didn't mention is left out. */
function fromDraft({ title, client_id, assignee_id, priority, due_date, notes }: Draft): Partial<Fields> {
  const said = Object.entries({ title, client_id, assignee_id, priority, due_date, notes }).filter(([, value]) => value);
  return Object.fromEntries(said);
}

/** One box to type in. The fields appear below it once there is a draft, or on request. */
function Composer({ preset, onRestart, onCreated }: { preset: Preset; onRestart: () => void; onCreated: (id: string) => void }) {
  const { today, createTask, clientName, personName } = useStore();
  const box = useRef<HTMLTextAreaElement>(null);
  const [sentence, setSentence] = useState("");
  const [working, setWorking] = useState(false);
  const [result, setResult] = useState<{ sentence: string; draft: Draft | null; message: string } | null>(null);
  const [filled, setFilled] = useState<Partial<Fields>>({});
  const [task, setTask] = useState(() => blank(preset));
  const [open, setOpen] = useState(false);

  // Also runs when the page is shown again, because Next.js keeps it in the background.
  useEffect(() => box.current?.focus(), []);

  const text = sentence.trim();
  // Drafting the same sentence again would only undo edits made since.
  const canDraft = text !== "" && !working && !(result?.draft && result.sentence === text);

  async function draft() {
    if (!canDraft) return;
    setWorking(true);
    const answer = await requestDraft(text, today);
    setWorking(false);
    const failed = typeof answer === "string";
    // If AI is unavailable the sentence becomes the title, so nothing typed is lost.
    const next = failed ? { title: text.slice(0, 300) } : fromDraft(answer);
    setTask((now) => {
      const start = blank(preset);
      // Clear what the last draft filled in, but keep what was typed or chosen by hand.
      const kept = Object.entries(now).map(([k, v]) => [k, k in filled && filled[k as keyof Fields] === v ? start[k as keyof Fields] : v]);
      return { ...(Object.fromEntries(kept) as Fields), ...next };
    });
    setFilled(next);
    setResult({ sentence: text, draft: failed ? null : answer, message: failed ? answer : "" });
    setOpen(true);
  }

  const already = [
    preset.client_id && `for ${clientName(preset.client_id)}`,
    preset.assignee_id && `assigned to ${personName(preset.assignee_id)}`,
    preset.status && `status ${STATUS_OPTIONS.find((o) => o.value === preset.status)?.label}`,
  ].filter(Boolean).join(", ");

  return (
    <div className={cn(!open && "pt-[18vh]")}>
      <h1 className={cn("font-semibold tracking-tight", open ? "mb-4 text-2xl" : "mb-6 text-center text-3xl")}>
        {open ? "New task" : "What needs to get done?"}
      </h1>
      <div className="sheet relative overflow-hidden rounded-lg border border-line-strong bg-surface py-3 pl-14 pr-3 shadow-sm focus-within:border-brand">
        <textarea ref={box} id={SENTENCE_ID} aria-label="Describe the task in a sentence" maxLength={MAX_SENTENCE} value={sentence}
          className={cn("field-sizing-content block max-h-60 ruled w-full resize-none text-lg leading-8 outline-none! placeholder:text-[#7d78a0]", open ? "min-h-8" : "min-h-24")}
          placeholder="ABC needs a claims check. Assign it to Sam, high priority, due Friday."
          onChange={(e) => setSentence(e.target.value)}
          onKeyDown={(e) => {
            // Enter only ever drafts. It never creates the task.
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            draft();
          }} />
        <div className="mt-2 flex items-center justify-between gap-3">
          <p role="status" className="text-sm text-muted">{working ? "Drafting…" : ""}</p>
          <button type="button" aria-label="Draft the task" onClick={draft} disabled={!canDraft}
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand text-white hover:bg-brand-dark disabled:bg-line disabled:text-muted">
            <PencilLine size={18} />
          </button>
        </div>
      </div>

      {!open && (
        <div className="mt-4 text-center text-sm text-muted">
          {already && <p className="mb-2">Starts {already}</p>}
          <Button variant="ghost" onClick={() => setOpen(true)}>Fill in the details myself</Button>
        </div>
      )}

      {open && (
        <div className="rise mt-5">
          <div role="status" className="mb-4 space-y-1 text-sm font-medium empty:hidden">
            {result?.message && <p className="text-danger">{result.message}</p>}
            {result?.draft && <p>Here&apos;s your draft. Check it, then create the task.</p>}
            {result?.draft?.questions.map((q) => <p key={q} className="text-pending-ink">{q}</p>)}
          </div>
          <TaskForm task={task} busy={working} change={(edit) => setTask((now) => ({ ...now, ...edit }))} onRestart={onRestart}
            onSubmit={async () => {
              const saved = await createTask({ ...task, title: task.title.trim(), category: task.category.trim() });
              if (!saved) return;
              toast.success("Task created");
              onCreated(saved.id);
            }} />
        </div>
      )}
    </div>
  );
}

function TaskForm({ task, busy, change, onSubmit, onRestart }: {
  task: Fields; busy: boolean; change: (edit: Partial<Fields>) => void; onSubmit: () => Promise<void>; onRestart: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const clientOptions = useClientOptions(task.client_id);
  const memberOptions = useMemberOptions(task.assignee_id ?? "none");

  async function submit() {
    if (saving || busy) return;
    if (!task.title.trim()) return setProblem("Give the task a title.");
    if (!task.client_id) return setProblem("Choose a client.");
    setProblem("");
    setSaving(true);
    await onSubmit();
    setSaving(false);
  }

  return (
    <Card className="p-5">
      <form
        className="space-y-4"
        onSubmit={(e) => { e.preventDefault(); submit(); }}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); } }}
      >
        <Field label="Task">
          <Input maxLength={300} value={task.title} onChange={(e) => change({ title: e.target.value })} className="h-10 text-base" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled label="Client">
            <Picker label="Client" value={task.client_id} options={clientOptions} onChange={(v) => change({ client_id: v })} placeholder="Choose a client" />
          </Labelled>
          <Labelled label="Assigned to">
            <Picker label="Assigned to" value={task.assignee_id ?? "none"} options={memberOptions} onChange={(v) => change({ assignee_id: v === "none" ? null : v })} />
          </Labelled>
          <Labelled label="Priority">
            <Picker label="Priority" value={task.priority} options={PRIORITY_OPTIONS} onChange={(v) => change({ priority: v as Priority })} />
          </Labelled>
          <Field label="Due date">
            <Input type="date" value={task.due_date ?? ""} onChange={(e) => change({ due_date: e.target.value || null })} />
          </Field>
          <Labelled label="Status">
            <Picker label="Status" value={task.status} options={STATUS_OPTIONS} onChange={(v) => change({ status: v as Status })} />
          </Labelled>
          <Field label="Category (optional)">
            <Input list="new-task-categories" maxLength={60} value={task.category} onChange={(e) => change({ category: e.target.value })} />
            <CategoryList id="new-task-categories" />
          </Field>
        </div>
        <Field label="Description (optional)">
          <Textarea className="min-h-16" value={task.description} onChange={(e) => change({ description: e.target.value })} />
        </Field>
        <Field label="Notes (optional)">
          <Textarea className="min-h-16" value={task.notes} onChange={(e) => change({ notes: e.target.value })} />
        </Field>
        {problem && <p role="alert" className="text-sm font-medium text-danger">{problem}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button onClick={onRestart} disabled={saving}>Start over</Button>
          <Button type="submit" variant="primary" disabled={saving || busy}>{saving ? "Creating…" : "Create task"}</Button>
        </div>
      </form>
    </Card>
  );
}

/** What was written on this sheet so far, so several tasks can go in one after another. */
function JustAdded({ ids }: { ids: string[] }) {
  const { tasks, personName } = useStore();
  const { set } = useUrlState();
  const shown = ids.flatMap((id) => tasks.find((t) => t.id === id) ?? []);
  if (shown.length === 0) return null;
  return (
    <section className="mt-8" aria-label="Just added">
      <h2 className="mb-2 text-sm font-semibold">Just added</h2>
      <Card>
        <ul className="divide-y divide-line">
          {shown.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
              <button className="truncate text-left font-medium hover:underline" onClick={() => set({ task: t.id }, "push")}>{t.title}</button>
              <span className="flex shrink-0 items-center gap-1.5 text-muted"><ClientLabel id={t.client_id} /> · {personName(t.assignee_id)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

/** Like Field, for controls that already carry their own accessible name. */
const Labelled = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <span className="mb-1.5 block text-sm font-medium">{label}</span>
    {children}
  </div>
);
