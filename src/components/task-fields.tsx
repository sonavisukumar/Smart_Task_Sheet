"use client";

import { CalendarDays, Check, CircleDashed, ChevronDown, ChevronUp, ChevronsUp, Equal, X } from "lucide-react";
import { useRef } from "react";
import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";
import { formatDate, isOpen, isOverdue, relativeDue } from "@/lib/tasks";
import {
  PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL,
  type Member, type Priority, type Status, type Task,
} from "@/lib/types";
import { Picker, type Option } from "./ui/picker";

export const STATUS_BG: Record<Status, string> = {
  pending: "bg-pending",
  in_progress: "bg-in_progress",
  blocked: "bg-blocked",
  completed: "bg-completed",
};
export const StatusDot = ({ status }: { status: Status }) => (
  <span className={cn("size-2.5 shrink-0 rounded-full", STATUS_BG[status])} />
);

const STATUS_PILL: Record<Status, string> = {
  pending: "bg-pending-soft text-pending-ink hover:bg-pending/35",
  in_progress: "bg-in_progress-soft text-in_progress-ink hover:bg-in_progress/30",
  blocked: "bg-blocked-soft text-blocked-ink hover:bg-blocked/25",
  completed: "bg-completed-soft text-completed-ink hover:bg-completed/30",
};

const PRIORITY_ICON = { critical: ChevronsUp, high: ChevronUp, medium: Equal, low: ChevronDown };
const PRIORITY_COLOR = { critical: "text-danger", high: "text-[#c2410c]", medium: "text-[#7d78a0]", low: "text-[#7d78a0]" };
export function PriorityIcon({ priority }: { priority: Priority }) {
  const Icon = PRIORITY_ICON[priority];
  return <Icon size={15} strokeWidth={2.6} className={cn("shrink-0", PRIORITY_COLOR[priority])} />;
}

/** A person's initials in their own color, or a dashed circle for nobody. */
export function Avatar({ person }: { person: Pick<Member, "id" | "name"> | null }) {
  const { colorOf } = useStore();
  if (!person) return <CircleDashed size={20} className="shrink-0 text-muted" />;
  const initials = person.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span aria-hidden
      style={{
        background: `color-mix(in srgb, ${colorOf(person.id)} 18%, white)`,
        color: `color-mix(in srgb, ${colorOf(person.id)} 80%, black)`,
      }}
      className="grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold">
      {initials}
    </span>
  );
}

/** The client's name with its color beside it. */
export function ClientLabel({ id }: { id: string }) {
  const { clientName, colorOf } = useStore();
  return (
    <span className="flex min-w-0 items-center gap-1.5" title={clientName(id)}>
      <ClientMark color={colorOf(id)} />
      <span className="truncate">{clientName(id)}</span>
    </span>
  );
}
export const ClientMark = ({ color }: { color: string }) => (
  <span aria-hidden className="size-2.5 shrink-0 rounded-[3px]" style={{ background: `color-mix(in srgb, ${color} 60%, white)` }} />
);

export const STATUS_OPTIONS: Option[] = STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s], icon: <StatusDot status={s} /> }));
export const PRIORITY_OPTIONS: Option[] = PRIORITIES.map((p) => ({
  value: p, label: PRIORITY_LABEL[p], icon: <PriorityIcon priority={p} />,
}));

/** Active clients, plus the one already chosen even if it is inactive now. */
export function useClientOptions(current?: string): Option[] {
  const { clients, colorOf } = useStore();
  return clients
    .filter((c) => c.is_active || c.id === current)
    .map((c) => ({
      value: c.id,
      label: c.is_active ? c.name : `${c.name} (inactive)`,
      icon: <ClientMark color={colorOf(c.id)} />,
    }));
}

export const memberOption = (m: Member): Option => ({
  value: m.id,
  label: m.is_active ? m.name : `${m.name} (inactive)`,
  icon: <Avatar person={m} />,
});
export function useMemberOptions(current?: string | null): Option[] {
  return [
    ...useStore().members.filter((m) => m.is_active || m.id === current).map(memberOption),
    { value: "none", label: "Unassigned", icon: <Avatar person={null} /> },
  ];
}

/** Finishes a task in one click, or reopens it. */
export function DoneButton({ task }: { task: Task }) {
  const { updateTask } = useStore();
  const done = !isOpen(task);
  return (
    <button type="button" title={done ? "Reopen" : "Mark done"} aria-label={`${done ? "Reopen" : "Mark done"}: ${task.title}`}
      onClick={(e) => {
        e.stopPropagation();
        // The next task may slide under the pointer, so the second half of a double click must not finish it too.
        if (e.detail < 2) updateTask(task.id, { status: done ? "pending" : "completed" });
      }}
      className={cn(
        "relative grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px] after:absolute after:-inset-2",
        done ? "border-[#1c8a53] bg-[#1c8a53] text-white" : "border-[#a89fd0] text-transparent hover:border-completed-ink hover:text-completed-ink",
      )}>
      <Check size={11} strokeWidth={3.5} />
    </button>
  );
}

// The four editors below work on a live task. They are the same component in
// every view, which is why an edit behaves the same wherever it is made.
type Edit = { task: Task; look?: "field" | "inline" };

export function StatusEditor({ task, look = "inline" }: Edit) {
  const { updateTask } = useStore();
  return (
    <Picker label="Status" look={look} value={task.status} options={STATUS_OPTIONS} hideIcon={look === "inline"}
      className={look === "inline" ? cn("mx-0 rounded-full px-2.5 py-0.5 text-[13px] font-medium", STATUS_PILL[task.status]) : undefined}
      onChange={(v) => updateTask(task.id, { status: v as Status })} />
  );
}

export function PriorityEditor({ task, look = "inline" }: Edit) {
  const { updateTask } = useStore();
  return (
    <Picker label="Priority" look={look} value={task.priority} options={PRIORITY_OPTIONS}
      onChange={(v) => updateTask(task.id, { priority: v as Priority })} />
  );
}

export function AssigneeEditor({ task, look = "inline" }: Edit) {
  const { updateTask } = useStore();
  return (
    <Picker label="Assigned to" look={look} value={task.assignee_id ?? "none"} options={useMemberOptions(task.assignee_id)}
      onChange={(v) => updateTask(task.id, { assignee_id: v === "none" ? null : v })} />
  );
}

export function DueDateEditor({ task, look = "inline" }: Edit) {
  const { updateTask, today } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const late = isOverdue(task, today);
  return (
    <span className={cn("group/due relative inline-flex items-center", look === "field" && "w-full")} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label={`Due date: ${task.due_date ? `${formatDate(task.due_date, today)}, ${relativeDue(task.due_date, today).toLowerCase()}` : "none"}`}
        title={task.due_date ? `Due ${formatDate(task.due_date, today)}` : undefined}
        onClick={() => input.current?.showPicker()}
        className={cn(
          "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md text-sm",
          look === "field" && "h-9 w-full border border-line-strong bg-surface px-3 hover:border-[#a89fd0]",
          look === "inline" && "-mx-1.5 px-1.5 py-1 hover:bg-line/70",
          late && "font-medium text-danger",
          isOpen(task) && task.due_date === today && "font-medium text-pending-ink",
          !task.due_date && "text-muted",
        )}
      >
        {look === "field" && <CalendarDays size={15} className="text-muted" />}
        {!task.due_date ? "No date" : look === "inline" && isOpen(task) ? relativeDue(task.due_date, today) : formatDate(task.due_date, today)}
        {task.due_date && isOpen(task) && look === "field" && (
          <span className={late ? "" : "text-muted"}>({relativeDue(task.due_date, today).toLowerCase()})</span>
        )}
      </button>
      {/* The browser's own date picker, opened by the button above. */}
      <input
        ref={input}
        type="date"
        tabIndex={-1}
        aria-hidden
        value={task.due_date ?? ""}
        onChange={(e) => updateTask(task.id, { due_date: e.target.value || null })}
        className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
      />
      {task.due_date && look === "field" && (
        <button type="button" aria-label="Clear due date" onClick={() => updateTask(task.id, { due_date: null })}
          className="absolute right-2 rounded p-1 text-muted hover:bg-hover hover:text-ink">
          <X size={14} />
        </button>
      )}
    </span>
  );
}
