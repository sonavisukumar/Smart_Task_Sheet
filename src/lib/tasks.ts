import { PRIORITIES, STATUSES, type Status, type Task } from "./types";

// Every view is built from these pure functions over the one task list.

export function toISODate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Whole days from one calendar date to another. Not affected by time zones or DST. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export const isOpen = (t: Task) => t.status !== "completed";

export const isOverdue = (t: Task, today: string) => isOpen(t) && t.due_date !== null && t.due_date < today;

export function formatDate(date: string, today: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  });
}

export function relativeDue(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "1 day late";
  if (days < 0) return `${-days} days late`;
  // Further out, rounded down so it never sounds later than it is. The exact date is one hover away.
  if (days >= 60) return `In ${Math.floor(days / 30)} months`;
  if (days >= 14) return `In ${Math.floor(days / 7)} weeks`;
  return `In ${days} days`;
}

/** The same words as a phrase that stands alone: "Due tomorrow", "3 days late". */
export function duePhrase(date: string, today: string): string {
  const words = relativeDue(date, today);
  return date < today ? words : `Due ${words.toLowerCase()}`;
}

/** The calendar day of a timestamp on this computer. */
export const localDay = (timestamp: string) => toISODate(new Date(timestamp));

export function relativePast(date: string, today: string): string {
  const days = daysBetween(date, today);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return days < 14 ? `${days} days ago` : formatDate(date, today);
}

/** Tasks completed today, newest first. */
export const doneToday = (tasks: Task[], today: string): Task[] =>
  tasks.filter((t) => t.completed_at !== null && localDay(t.completed_at) === today).sort(compareTasks);

/** Why an open task needs someone now. Empty when it can wait. */
export function urgentReasons(t: Task, today: string): string[] {
  if (!isOpen(t)) return [];
  const reasons: string[] = [];
  if (t.due_date !== null && t.due_date <= today) reasons.push(duePhrase(t.due_date, today));
  if (t.status === "blocked") reasons.push("Blocked");
  return reasons;
}

/** The Focus view: overdue, due today or blocked, most important first, then longest waiting. */
export const focusTasks = (tasks: Task[], today: string): Task[] =>
  tasks
    .filter((t) => urgentReasons(t, today).length > 0)
    .sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || compareTasks(a, b));

/** Every task falls in exactly one of these, so unticking one hides only that group. */
export const DUE_GROUPS = {
  overdue: "Overdue",
  today: "Due today",
  week: "Next 7 days",
  month: "8 to 30 days",
  later: "Later than 30 days",
  none: "No due date",
  past: "Past, completed",
} as const;

export function dueGroup(t: Task, today: string): keyof typeof DUE_GROUPS {
  if (t.due_date === null) return "none";
  const days = daysBetween(today, t.due_date);
  if (days < 0) return isOpen(t) ? "overdue" : "past";
  if (days === 0) return "today";
  if (days <= 7) return "week";
  return days <= 30 ? "month" : "later";
}

export const OPEN_STATUSES: Status[] = STATUSES.filter((s) => s !== "completed");

/** The checked values of one filter. null means everything, including anything added later. */
export type Checked = string[] | null;
export type Filters = {
  q: string;
  client: Checked;
  /** member ids, and "none" for unassigned */
  person: Checked;
  priority: Checked;
  status: Checked;
  due: Checked;
};
export const CHECK_KEYS = ["client", "person", "priority", "status", "due"] as const;
export type CheckKey = (typeof CHECK_KEYS)[number];
export const FILTER_KEYS = ["q", ...CHECK_KEYS] as const;

const NOTHING = "-";
/** Reads one filter from the URL. The employee view starts with completed work unticked. */
export function parseChecked(key: CheckKey, raw: string, view: string): Checked {
  if (raw === NOTHING) return [];
  if (!raw) return key === "status" && view === "employee" ? OPEN_STATUSES : null;
  const values = raw.split(",");
  return key === "status" && STATUSES.every((s) => values.includes(s)) ? null : values;
}
/** The reverse. null removes the filter from the URL. */
export function formatChecked(key: CheckKey, values: string[], optionCount: number, view: string): string | null {
  if (values.length === 0) return NOTHING;
  if (values.length === optionCount && !(key === "status" && view === "employee")) return null;
  return values.join(",");
}

const allows = (checked: Checked, value: string) => checked === null || checked.includes(value);

/** `names` lets search match the client and person as well as the task's own text. */
export function filterTasks(
  tasks: Task[],
  f: Filters,
  today: string,
  names: { client: (id: string) => string; person: (id: string | null) => string },
): Task[] {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  return tasks.filter((t) => {
    if (!allows(f.client, t.client_id)) return false;
    if (!allows(f.person, t.assignee_id ?? "none")) return false;
    if (!allows(f.priority, t.priority)) return false;
    if (!allows(f.status, t.status)) return false;
    if (!allows(f.due, dueGroup(t, today))) return false;
    if (words.length === 0) return true;
    const text = [t.title, t.description, t.notes, t.category, names.client(t.client_id), names.person(t.assignee_id)]
      .join(" ")
      .toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** Open work first, soonest due first, then most urgent. Completed work last, newest first. */
export function compareTasks(a: Task, b: Task): number {
  if (isOpen(a) !== isOpen(b)) return isOpen(a) ? -1 : 1;
  if (!isOpen(a)) return (b.completed_at ?? "").localeCompare(a.completed_at ?? "");
  const due = (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999");
  if (due !== 0) return due;
  const priority = PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority);
  return priority !== 0 ? priority : a.title.localeCompare(b.title);
}

export type Counts = Record<Status, number> & { open: number; overdue: number; total: number };

export function countTasks(tasks: Task[], today: string): Counts {
  const counts = { open: 0, overdue: 0, total: tasks.length } as Counts;
  for (const s of STATUSES) counts[s] = 0;
  for (const t of tasks) {
    counts[t.status]++;
    if (isOpen(t)) counts.open++;
    if (isOverdue(t, today)) counts.overdue++;
  }
  return counts;
}

export function groupBy<K>(tasks: Task[], key: (t: Task) => K): Map<K, Task[]> {
  const groups = new Map<K, Task[]>();
  for (const t of tasks) {
    const k = key(t);
    const group = groups.get(k);
    if (group) group.push(t);
    else groups.set(k, [t]);
  }
  return groups;
}
