import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";
import {
  OPEN_STATUSES, compareTasks, countTasks, daysBetween, doneToday, dueGroup, duePhrase, filterTasks, focusTasks, formatChecked, groupBy, isOverdue,
  parseChecked, relativeDue, type Filters,
} from "./tasks";
import { STATUSES, type Task } from "./types";

const today = "2026-12-27";
const none: Filters = { q: "", client: null, person: null, priority: null, status: null, due: null };
const names = {
  client: (id: string) => ({ abc: "ABC Health Plan", lake: "Lakeside Hospital" })[id] ?? "",
  person: (id: string | null) => (id === "sam" ? "Sam" : ""),
};
let n = 0;
const task = (over: Partial<Task>): Task => ({
  id: String(++n), workspace_id: "w", title: "Task", description: "", notes: "", category: "",
  client_id: "abc", assignee_id: "sam", status: "pending", priority: "medium", due_date: null,
  completed_at: null, is_sample: false, created_at: "", updated_at: "", ...over,
});
const filter = (tasks: Task[], f: Partial<Filters>) => filterTasks(tasks, { ...none, ...f }, today, names);

describe("due dates", () => {
  it("is overdue only after the due day, and never once completed", () => {
    expect(isOverdue(task({ due_date: "2026-12-26" }), today)).toBe(true);
    expect(isOverdue(task({ due_date: today }), today)).toBe(false);
    expect(isOverdue(task({ due_date: "2026-12-01", status: "completed" }), today)).toBe(false);
  });
  it("counts calendar days across a clock change and a year end", () => {
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(relativeDue("2026-12-26", today)).toBe("1 day late");
  });
});

it("says dates in plain words, never later than they are", () => {
  expect(["2026-12-24", today, "2026-12-28", "2027-01-09", "2027-01-16", "2027-02-24", "2027-02-25"].map((d) => duePhrase(d, today)))
    .toEqual(["3 days late", "Due today", "Due tomorrow", "Due in 13 days", "Due in 2 weeks", "Due in 8 weeks", "Due in 2 months"]);
});

describe("focus", () => {
  it("holds only open work that is late, due today or blocked, most important first", () => {
    const late = task({ due_date: "2026-12-20", priority: "low" });
    const now = task({ due_date: today, priority: "critical" });
    const stuck = task({ status: "blocked", priority: "low" });
    const others = [
      task({ due_date: "2026-12-28", priority: "critical" }), task({}),
      task({ due_date: "2026-12-20", status: "completed" }),
    ];
    expect(focusTasks([...others, stuck, late, now], today)).toEqual([now, late, stuck]);
  });
  it("counts what was completed on this calendar day", () => {
    const at = (d: Date) => task({ status: "completed", completed_at: d.toISOString() });
    const early = at(new Date(2026, 11, 27, 0, 5));
    expect(doneToday([early, at(new Date(2026, 11, 26, 23, 55)), task({})], today)).toEqual([early]);
  });
});

describe("filters", () => {
  const a = task({ title: "Validate monthly claims file", priority: "high", due_date: "2026-12-30" });
  const b = task({ client_id: "lake", assignee_id: null, status: "completed" });
  const c = task({ client_id: "lake", status: "blocked", due_date: "2026-12-20" });
  const all = [a, b, c];
  it("searches task text, client and person together", () => {
    expect(filter(all, { q: "sam claims abc" })).toEqual([a]);
    expect(filter(all, { q: "lakeside" })).toEqual([b, c]);
  });
  it("combines filters", () => {
    expect(filter(all, { client: ["lake"], status: ["pending", "blocked"] })).toEqual([c]);
    expect(filter(all, { client: ["lake", "abc"], status: OPEN_STATUSES })).toEqual([a, c]);
    expect(filter(all, { person: ["none"] })).toEqual([b]);
    expect(filter(all, { priority: [] })).toEqual([]);
  });
  it("puts every task in one due group", () => {
    const due = (due_date: string | null, status: Task["status"] = "pending") => dueGroup(task({ due_date, status }), today);
    expect(["2026-12-26", today, "2026-12-28", "2027-01-03", "2027-01-04", "2027-01-26", "2027-01-27", null].map((d) => due(d)))
      .toEqual(["overdue", "today", "week", "week", "month", "month", "later", "none"]);
    expect(due("2026-12-01", "completed")).toBe("past");
  });
  it("keeps checkbox choices in the URL", () => {
    expect(parseChecked("status", "", "")).toBe(null);
    expect(parseChecked("status", "", "employee")).toEqual(OPEN_STATUSES);
    // In the employee view "everything" must be written out, or it would read back as the default.
    const everything = formatChecked("status", [...STATUSES], 4, "employee")!;
    expect(parseChecked("status", everything, "employee")).toBe(null);
    expect(formatChecked("status", [...STATUSES], 4, "board")).toBe(null);
    expect(parseChecked("client", formatChecked("client", [], 3, "")!, "")).toEqual([]);
  });
  it("groups the same task objects, never copies", () => {
    expect(groupBy(all, (t) => t.client_id).get("abc")![0]).toBe(a);
    expect(groupBy(all, (t) => t.assignee_id).get("sam")![0]).toBe(a);
  });
  it("counts", () => {
    expect(countTasks(all, today)).toMatchObject({ total: 3, open: 2, overdue: 1, completed: 1, blocked: 1, pending: 1 });
  });
  it("sorts open before completed, then by date, then by priority", () => {
    const urgent = task({ due_date: "2026-12-30", priority: "critical" });
    expect([b, a, urgent, c].sort(compareTasks)).toEqual([c, urgent, a, b]);
  });
});

it("only redirects inside the app", () => {
  expect(safeNext("/tasks?view=board")).toBe("/tasks?view=board");
  for (const bad of ["https://evil.test", "//evil.test", "/\\evil.test", "", null]) expect(safeNext(bad)).toBe("/");
});
