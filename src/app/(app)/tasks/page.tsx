"use client";

import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useNewTask } from "@/components/new-task";
import { EmployeeBoard, StatusBoard } from "@/components/task-board";
import { ClientMark } from "@/components/task-fields";
import { TaskFilters, useFilteredTasks } from "@/components/task-filters";
import { TaskTable } from "@/components/task-table";
import { Button, Card, Empty, PageHeader } from "@/components/ui/basics";
import { useStore } from "@/lib/store";
import { CHECK_KEYS, countTasks, groupBy } from "@/lib/tasks";
import type { Task } from "@/lib/types";
import { useUrlState } from "@/lib/url";

const TITLES: Record<string, string> = { client: "Tasks by client", employee: "Tasks by employee", board: "Board" };

export default function TasksPage() {
  const { tasks, clients, members, colorOf } = useStore();
  const { get } = useUrlState();
  const { filters, filtered, active } = useFilteredTasks();
  const newTask = useNewTask();
  const view = get("view");

  const isBoard = view === "board" || (view === "employee" && members.length > 0);
  // Without filters, the client view still lists clients who have no tasks.
  const noGroups = view === "client" ? !clients.length : !isBoard;

  const total = `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`;
  const count = filtered.length < tasks.length ? `${filtered.length} of ${total}` : total;
  const sub = view === "employee" ? `${count}. Drag a card to another person to reassign it.` : count;
  const nothingTicked = CHECK_KEYS.some((k) => filters[k]?.length === 0);

  const body = () => {
    if (view === "board") return <StatusBoard tasks={filtered} show={filters.status} />;
    if (view === "employee") return <EmployeeBoard tasks={filtered} show={filters.person} />;
    if (view === "client") {
      const groups = groupBy(filtered, (t) => t.client_id);
      return clients
        .filter((c) => groups.has(c.id) || (!active && c.is_active))
        .map((c) => (
          <Group key={c.id} name={c.name} color={colorOf(c.id)} href={`/clients/${c.id}`} tasks={groups.get(c.id) ?? []}
            onAdd={() => newTask({ client_id: c.id })} />
        ));
    }
    return filtered.length > 0 && <Card><TaskTable tasks={filtered} /></Card>;
  };

  return (
    <>
      <PageHeader title={TITLES[view] ?? "All tasks"} sub={sub}>
        <Button variant="primary" onClick={() => newTask()}><Plus size={16} /> New task</Button>
      </PageHeader>
      <TaskFilters filters={filters} active={active} />
      {filtered.length === 0 && (nothingTicked || (active ? !isBoard : noGroups)) ? (
        <Card>
          {active
            ? <Empty title="No tasks match these filters">Tick more boxes, change the search or choose Clear.</Empty>
            : <Empty title="No tasks yet">Press N, or use New task, to record the first one.</Empty>}
        </Card>
      ) : <div className="space-y-4">{body()}</div>}
    </>
  );
}

function Group(props: {
  name: string; color: string; href: string; tasks: Task[]; onAdd: () => void;
}) {
  const { today } = useStore();
  const counts = countTasks(props.tasks, today);
  return (
    <Card>
      <details open className="group">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 group-open:border-b group-open:border-line">
          <ChevronDown size={16} className="-rotate-90 text-muted group-open:rotate-0" />
          <ClientMark color={props.color} />
          <h2 className="font-semibold">
            <Link href={props.href} className="hover:underline">{props.name}</Link>
          </h2>
          <span className="ml-auto text-sm text-muted">
            {counts.open} open, {counts.completed} completed
            {counts.overdue > 0 && <span className="font-medium text-danger">, {counts.overdue} overdue</span>}
          </span>
          <button aria-label={`New task for ${props.name}`} onClick={(e) => { e.preventDefault(); props.onAdd(); }}
            className="rounded p-1 text-muted hover:bg-hover hover:text-ink"><Plus size={16} /></button>
        </summary>
        {props.tasks.length ? <TaskTable tasks={props.tasks} hide="client" /> : <p className="px-4 py-4 text-sm text-muted">No tasks yet.</p>}
      </details>
    </Card>
  );
}
