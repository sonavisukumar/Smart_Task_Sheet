"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useNewTask } from "@/components/new-task";
import { Avatar, ClientMark, PriorityIcon, StatusDot } from "@/components/task-fields";
import { Button, Card, Empty, PageHeader } from "@/components/ui/basics";
import { Workload, WorkloadLegend } from "@/components/workload";
import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";
import {
  OPEN_STATUSES,
  compareTasks,
  countTasks,
  daysBetween,
  formatDate,
  groupBy,
  isOpen,
  isOverdue,
  duePhrase,
  urgentReasons,
} from "@/lib/tasks";
import { PRIORITY_LABEL, STATUS_LABEL, type Task } from "@/lib/types";
import { useUrlState } from "@/lib/url";

export default function Dashboard() {
  const { tasks, clients, members, today, loadSampleData, colorOf } = useStore();
  const newTask = useNewTask();

  if (clients.length === 0 && members.length === 0) {
    return (
      <Card className="mx-auto mt-16 max-w-lg p-8">
        <h1 className="text-xl font-semibold">Set up your workspace</h1>
        <p className="mt-2 text-sm text-muted">
          Look around with fictional clients, people and tasks first, or start with your own. Sample data can be removed
          at any time.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="primary" onClick={loadSampleData}>
            Load sample data
          </Button>
          <Link
            href="/clients"
            className="inline-flex h-9 items-center rounded-md border border-line-strong px-3 text-sm font-medium hover:bg-hover"
          >
            Add my clients
          </Link>
        </div>
      </Card>
    );
  }

  const counts = countTasks(tasks, today);
  const byPerson = groupBy(tasks, (t) => t.assignee_id);
  const byClient = groupBy(tasks, (t) => t.client_id);
  const open = tasks.filter(isOpen).sort(compareTasks);

  const attention = open
    .map((task) => ({
      task,
      reasons: [...urgentReasons(task, today), ...(task.assignee_id ? [] : ["Unassigned"])],
    }))
    .filter((a) => a.reasons.length > 0);
  const upcoming = open.filter((t) => t.due_date && t.due_date > today && daysBetween(today, t.due_date) <= 14);

  const unassigned = byPerson.get(null)?.filter(isOpen) ?? [];
  const people = members
    .map((m) => ({
      key: m.id,
      href: `/team/${m.id}`,
      label: m.name,
      icon: <Avatar person={m} />,
      counts: countTasks(byPerson.get(m.id) ?? [], today),
      show: m.is_active,
    }))
    .filter((r) => r.show || r.counts.open > 0)
    .sort((a, b) => b.counts.open - a.counts.open);
  if (unassigned.length > 0) {
    people.push({
      key: "none",
      href: `/tasks?person=none&status=${OPEN_STATUSES}`,
      label: "Unassigned",
      icon: <Avatar person={null} />,
      counts: countTasks(unassigned, today),
      show: true,
    });
  }
  const clientRows = clients
    .map((c) => ({
      key: c.id,
      href: `/clients/${c.id}`,
      label: c.name,
      icon: <ClientMark color={colorOf(c.id)} />,
      counts: countTasks(byClient.get(c.id) ?? [], today),
      show: c.is_active,
    }))
    .filter((r) => r.show || r.counts.open > 0)
    .sort((a, b) => b.counts.open - a.counts.open);

  const [y, m, d] = today.split("-").map(Number);
  const date = new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <>
      <PageHeader title="Dashboard" sub={date}>
        <Button variant="primary" onClick={() => newTask()}>
          <Plus size={16} /> New task
        </Button>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Active" tone={QUIET} value={counts.open} href={`/tasks?status=${OPEN_STATUSES}`} />
        <Stat label="Pending" tone={QUIET} value={counts.pending} href="/tasks?status=pending" />
        <Stat label="In progress" tone={QUIET} value={counts.in_progress} href="/tasks?status=in_progress" />
        <Stat
          label="Blocked"
          tone={counts.blocked ? "bg-blocked-soft text-blocked-ink" : QUIET}
          value={counts.blocked}
          href="/tasks?status=blocked"
        />
        <Stat
          label="Overdue"
          tone={counts.overdue ? "bg-danger-soft text-[#9d1c22]" : QUIET}
          value={counts.overdue}
          href="/tasks?due=overdue"
        />
        <Stat label="Completed" tone={QUIET} value={counts.completed} href="/tasks?status=completed" />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <Section title="Team workload" note="Open tasks per person" aside={<WorkloadLegend />}>
            <div className="p-2">
              {people.length ? <Workload rows={people} /> : <Empty title="No team members yet" />}
            </div>
          </Section>
          <Section title="Tasks by client" note="Open tasks per client" aside={<WorkloadLegend />}>
            <div className="p-2">
              {clientRows.length ? <Workload rows={clientRows} /> : <Empty title="No clients yet" />}
            </div>
          </Section>
        </div>
        <div className="min-w-0 space-y-6">
          <Section title="Needs attention" note="Overdue, due today, blocked or without an owner">
            <TaskList
              items={attention.map(({ task, reasons }) => ({
                task,
                note: reasons.join(", "),
                late: isOverdue(task, today),
              }))}
              empty="Nothing is late, due today, blocked or unassigned."
            />
          </Section>
          <Section title="Upcoming deadlines" note="Next 14 days">
            <TaskList
              items={upcoming.map((task) => ({
                task,
                note: duePhrase(task.due_date!, today),
                date: formatDate(task.due_date!, today),
              }))}
              empty="Nothing is due in the next 14 days."
            />
          </Section>
        </div>
      </div>
    </>
  );
}

/** Only the tiles that need someone are filled in. */
const QUIET = "border border-line bg-surface";

function Stat({ label, value, href, tone }: { label: string; value: number; href: string; tone: string }) {
  return (
    <Link href={href} className={cn("rounded-lg px-5 py-4 hover:shadow-md", tone)}>
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight">{value}</p>
    </Link>
  );
}

function Section(props: { title: string; note: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card>
      <header className="flex flex-wrap items-end justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <h2 className="font-semibold">{props.title}</h2>
          <p className="text-sm text-muted">{props.note}</p>
        </div>
        {props.aside}
      </header>
      {props.children}
    </Card>
  );
}

function TaskList({
  items,
  empty,
}: {
  items: { task: Task; note: string; date?: string; late?: boolean }[];
  empty: string;
}) {
  const { clientName, personName } = useStore();
  const { set } = useUrlState();
  if (items.length === 0) return <Empty title={empty} />;
  return (
    <ul className="max-h-[26rem] divide-y divide-line overflow-y-auto">
      {items.map(({ task, note, date, late }) => (
        <li key={task.id}>
          <button
            onClick={() => set({ task: task.id }, "push")}
            className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 px-4 py-2.5 text-left text-sm hover:bg-hover"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="flex" title={STATUS_LABEL[task.status]}>
                <StatusDot status={task.status} />
              </span>
              <span className="truncate font-medium">{task.title}</span>
              <span title={`${PRIORITY_LABEL[task.priority]} priority`}>
                <PriorityIcon priority={task.priority} />
              </span>
            </span>
            <span title={date} className={cn("whitespace-nowrap", late ? "font-medium text-danger" : "text-muted")}>
              {note}
            </span>
            <span className="col-span-2 truncate pl-[18px] text-muted">
              {clientName(task.client_id)} · {personName(task.assignee_id)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
