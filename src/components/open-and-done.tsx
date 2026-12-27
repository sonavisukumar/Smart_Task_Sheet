"use client";

import { compareTasks, isOpen } from "@/lib/tasks";
import type { Task } from "@/lib/types";
import { TaskTable } from "./task-table";
import { Card, Empty } from "./ui/basics";

/** Everything for one client or person: open work, then completed history. */
export function OpenAndDone({ tasks, hide }: { tasks: Task[]; hide: "client" | "person" }) {
  const sorted = [...tasks].sort(compareTasks);
  const open = sorted.filter(isOpen);
  const done = sorted.filter((t) => !isOpen(t));
  return (
    <div className="space-y-6">
      <Card>
        <h2 className="border-b border-line px-4 py-3 font-semibold">Open tasks <span className="font-normal text-muted">{open.length}</span></h2>
        {open.length ? <TaskTable tasks={open} hide={hide} /> : <Empty title="No open tasks" />}
      </Card>
      <Card>
        <h2 className="border-b border-line px-4 py-3 font-semibold">Completed <span className="font-normal text-muted">{done.length}</span></h2>
        {done.length ? <TaskTable tasks={done} hide={hide} showCompletedDate /> : <Empty title="Nothing completed yet" />}
      </Card>
    </div>
  );
}
