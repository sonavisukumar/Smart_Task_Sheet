"use client";

import { Trash2, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { supabaseBrowser } from "@/lib/supabase/client";
import { formatDate, localDay } from "@/lib/tasks";
import { PRIORITY_LABEL, STATUS_LABEL, type Activity, type Comment, type Task } from "@/lib/types";
import { useUrlState } from "@/lib/url";
import { CategoryList } from "./new-task";
import { AssigneeEditor, DueDateEditor, PriorityEditor, StatusEditor, useClientOptions } from "./task-fields";
import { Button, Input, Textarea } from "./ui/basics";
import { Confirm } from "./ui/dialog";
import { Picker } from "./ui/picker";
import { SavedText } from "./ui/saved-text";

/** The task editor. Opens over any screen when the URL has ?task=… */
export function TaskPanel() {
  const { tasks } = useStore();
  const { get, set } = useUrlState();
  const id = get("task");
  const task = tasks.find((t) => t.id === id);
  const close = () => set({ task: null });

  return (
    <Dialog.Root open={Boolean(id)} onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/20" />
        <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={(e) => e.preventDefault()}
          className="fixed inset-y-0 right-0 z-50 w-full max-w-[600px] overflow-y-auto bg-surface shadow-2xl outline-none">
          {task ? <Editor key={task.id} task={task} onClose={close} /> : (
            <div className="p-6">
              <Dialog.Title className="text-lg font-semibold">Task not found</Dialog.Title>
              <p className="mt-1 text-sm text-muted">It may have been deleted.</p>
              <Button className="mt-4" onClick={close}>Close</Button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Editor({ task, onClose }: { task: Task; onClose: () => void }) {
  const { updateTask, deleteTask, today } = useStore();
  const clientOptions = useClientOptions(task.client_id);
  const save = (patch: Partial<Task>) => updateTask(task.id, patch);

  return (
    <div className="p-6">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-muted">
          Created {formatDate(localDay(task.created_at), today)}
          {task.completed_at && ` · Completed ${formatDate(localDay(task.completed_at), today)}`}
        </p>
        <div className="flex gap-1">
          <Confirm
            title="Delete this task?"
            body="The task, its comments and its history will be removed for good. To keep the record, mark it Completed instead."
            action="Delete task"
            onConfirm={async () => { if (await deleteTask(task.id)) { onClose(); toast.success("Task deleted"); } }}
            trigger={<Button variant="ghost" aria-label="Delete task" className="px-2"><Trash2 size={16} /></Button>}
          />
          <Button variant="ghost" aria-label="Close" className="px-2" onClick={onClose}><X size={18} /></Button>
        </div>
      </div>

      <Dialog.Title className="sr-only">{task.title}</Dialog.Title>
      <SavedText aria-label="Title" required rows={1} maxLength={300} value={task.title} onSave={(title) => save({ title })}
        className="-mx-2 min-h-0 w-[calc(100%+1rem)] resize-none border-transparent px-2 py-1 text-xl font-semibold leading-snug" />

      <dl className="mt-5 grid grid-cols-[7rem_1fr] items-center gap-y-2.5 text-sm [&>dt]:text-muted">
        <dt>Client</dt>
        <dd><Picker label="Client" value={task.client_id} options={clientOptions} onChange={(client_id) => save({ client_id })} /></dd>
        <dt>Assigned to</dt>
        <dd><AssigneeEditor task={task} look="field" /></dd>
        <dt>Status</dt>
        <dd><StatusEditor task={task} look="field" /></dd>
        <dt>Priority</dt>
        <dd><PriorityEditor task={task} look="field" /></dd>
        <dt>Due date</dt>
        <dd><DueDateEditor task={task} look="field" /></dd>
        <dt>Category</dt>
        <dd>
          <Input key={task.category} aria-label="Category" list="edit-task-categories" maxLength={60} placeholder="None"
            defaultValue={task.category}
            onBlur={(e) => { const category = e.target.value.trim(); if (category !== task.category) save({ category }); }} />
          <CategoryList id="edit-task-categories" />
        </dd>
      </dl>

      <h3 className="mb-1.5 mt-6 text-sm font-semibold">Description</h3>
      <SavedText aria-label="Description" placeholder="What needs doing and what done looks like"
        value={task.description} onSave={(description) => save({ description })} />
      <h3 className="mb-1.5 mt-5 text-sm font-semibold">Notes</h3>
      <SavedText aria-label="Notes" placeholder="Anything to remember. Do not include patient details."
        value={task.notes} onSave={(notes) => save({ notes })} />

      <Feed task={task} />
    </div>
  );
}

type FeedItem = { at: string; key: string } & ({ comment: Comment } | { activity: Activity });

function Feed({ task }: { task: Task }) {
  const { today } = useStore();
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    const db = supabaseBrowser();
    const [comments, activity] = await Promise.all([
      db.from("task_comments").select("*").eq("task_id", task.id),
      db.from("task_activity").select("*").eq("task_id", task.id),
    ]);
    if (comments.error || activity.error) return toast.error("Cannot load this task's history");
    setItems([
      ...(comments.data as Comment[]).map((c) => ({ at: c.created_at, key: `c${c.id}`, comment: c })),
      ...(activity.data as Activity[]).map((a) => ({ at: a.created_at, key: `a${a.id}`, activity: a })),
    ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)));
  }, [task.id]);

  // Reload when the task changes here, and when anything is logged elsewhere.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch returns
    load();
  }, [load, task.updated_at]);
  useEffect(() => {
    const db = supabaseBrowser();
    const on = { event: "INSERT" as const, schema: "public", filter: `task_id=eq.${task.id}` };
    const channel = db
      .channel(`task-${task.id}`)
      .on("postgres_changes", { ...on, table: "task_comments" }, load)
      .on("postgres_changes", { ...on, table: "task_activity" }, load)
      .subscribe();
    return () => { db.removeChannel(channel); };
  }, [load, task.id]);

  async function send() {
    if (!body.trim() || sending) return;
    setSending(true);
    const { error } = await supabaseBrowser().from("task_comments")
      .insert({ task_id: task.id, workspace_id: task.workspace_id, body: body.trim() });
    setSending(false);
    if (error) return toast.error("Comment not saved", { description: error.message });
    setBody("");
    load();
  }

  return (
    <section className="mt-8 border-t border-line pt-5">
      <h3 className="mb-2 text-sm font-semibold">Updates and history</h3>
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        <Textarea aria-label="Add an update" placeholder="Add an update" className="min-h-16" maxLength={5000}
          value={body} onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } }} />
        <div className="mt-2 flex justify-end">
          <Button type="submit" disabled={!body.trim() || sending}>Add update</Button>
        </div>
      </form>
      <ol className="mt-4 space-y-3 text-sm">
        {items?.map((item) => (
          <li key={item.key} className="flex gap-3">
            <time dateTime={item.at} className="w-28 shrink-0 text-muted">
              {formatDate(localDay(item.at), today)}, {new Date(item.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
            </time>
            {"comment" in item
              ? <p className="min-w-0 flex-1 whitespace-pre-wrap break-words rounded-md bg-hover px-3 py-2">{item.comment.body}</p>
              : <p className="min-w-0 flex-1 break-words text-muted">{describe(item.activity, today)}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

function describe({ field, old_value, new_value }: Activity, today: string): string {
  const show = (v: string | null, empty: string) => {
    if (!v) return empty;
    if (field === "status") return STATUS_LABEL[v as keyof typeof STATUS_LABEL];
    if (field === "priority") return PRIORITY_LABEL[v as keyof typeof PRIORITY_LABEL];
    if (field === "due_date") return formatDate(v, today);
    return v;
  };
  if (field === "created") return "Task created";
  if (field === "description" || field === "notes") return `${field === "notes" ? "Notes" : "Description"} edited`;
  const name = { due_date: "Due date", assignee: "Assigned to" }[field] ?? field[0].toUpperCase() + field.slice(1);
  const empty = field === "assignee" ? "Unassigned" : "none";
  return `${name} changed from ${show(old_value, empty)} to ${show(new_value, empty)}`;
}
