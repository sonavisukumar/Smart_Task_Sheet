"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { DoneMark } from "@/components/done-mark";
import { ClientLabel, DoneButton } from "@/components/task-fields";
import { Button, Card, PageHeader } from "@/components/ui/basics";
import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";
import { compareTasks, doneToday, duePhrase, focusTasks, isOpen, urgentReasons } from "@/lib/tasks";
import type { Task } from "@/lib/types";
import { useUrlState } from "@/lib/url";

const NEXT = 4;

/** One task to start with and a few after it. Everything else stays out of sight. */
export default function FocusPage() {
  const { tasks, today } = useStore();
  const { set } = useUrlState();
  const [all, setAll] = useState(false);
  const open = (id: string) => set({ task: id }, "push");

  const [first, ...rest] = focusTasks(tasks, today);
  const shown = all ? rest : rest.slice(0, NEXT);
  const done = doneToday(tasks, today);
  const upcoming = tasks.filter((t) => isOpen(t) && t.due_date !== null && t.due_date > today).sort(compareTasks)[0];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Focus" sub="Only what is late, due today or blocked.">
        {done.length > 0 && (
          <p className="flex items-center gap-2 rounded-full bg-completed-soft py-1.5 pl-2 pr-3.5 text-sm font-medium text-completed-ink">
            {/* The key replays the pop each time the count changes. */}
            <DoneMark key={done.length} />
            {done.length} done today
          </p>
        )}
      </PageHeader>

      {first ? (
        <StartHere key={first.id} task={first} onOpen={() => open(first.id)} />
      ) : (
        <Card className="px-6 py-10 text-center">
          <p className="text-lg font-semibold">Nothing needs you right now</p>
          {upcoming && (
            <p className="mt-1 text-sm text-muted">
              Next up:{" "}
              <button className="font-medium text-brand-ink underline" onClick={() => open(upcoming.id)}>{upcoming.title}</button>
              , {duePhrase(upcoming.due_date!, today).toLowerCase()}
            </p>
          )}
        </Card>
      )}

      {rest.length > 0 && (
        <section className="mt-8" aria-label="After that">
          <h2 className="mb-2 text-sm font-semibold">After that</h2>
          <Card>
            <ul className="divide-y divide-line">
              {shown.map((t) => <Row key={t.id} task={t} onOpen={() => open(t.id)} />)}
            </ul>
          </Card>
          {rest.length > NEXT && (
            <Button variant="ghost" className="mt-2" onClick={() => setAll(!all)}>
              {all ? "Show fewer" : `Show ${rest.length - NEXT} more`}
            </Button>
          )}
        </section>
      )}

      {done.length > 0 && (
        <section className="mt-8" aria-label="Done today">
          <h2 className="mb-2 text-sm font-semibold">Done today</h2>
          <ul className="space-y-2 text-sm text-muted">
            {done.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4">
                <DoneButton task={t} />
                <button className="truncate text-left hover:underline" onClick={() => open(t.id)}>{t.title}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function StartHere({ task, onOpen }: { task: Task; onOpen: () => void }) {
  const { updateTask } = useStore();
  return (
    <Card className="border-2 border-brand p-6" aria-label="Start here">
      <p className="text-sm font-semibold text-brand-ink">Start here</p>
      <h2 className="mt-1 text-xl font-semibold leading-snug">{task.title}</h2>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <Reasons task={task} />
        <Who task={task} />
      </div>
      {task.notes && <p className="mt-4 line-clamp-2 text-sm text-muted">{task.notes}</p>}
      <div className="mt-5 flex gap-2">
        {/* Ignores the second half of a double click, which would land on the next task. */}
        <Button variant="primary" onClick={(e) => e.detail < 2 && updateTask(task.id, { status: "completed" })}>
          <Check size={16} /> Mark done
        </Button>
        <Button onClick={onOpen}>Open task</Button>
      </div>
    </Card>
  );
}

function Row({ task, onOpen }: { task: Task; onOpen: () => void }) {
  return (
    <li onClick={onOpen} className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm hover:bg-hover">
      <DoneButton task={task} />
      <div className="min-w-0 flex-1">
        <button className="block max-w-full truncate text-left font-medium" onClick={(e) => { e.stopPropagation(); onOpen(); }}>{task.title}</button>
        <Who task={task} />
      </div>
      <Reasons task={task} />
    </li>
  );
}

function Who({ task }: { task: Task }) {
  const { personName } = useStore();
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-muted">
      <ClientLabel id={task.client_id} /> · <span className="shrink-0">{personName(task.assignee_id)}</span>
    </span>
  );
}

function Reasons({ task }: { task: Task }) {
  const { today } = useStore();
  return (
    <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
      {urgentReasons(task, today).map((reason) => (
        <span key={reason} className={cn(
          "whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-medium",
          reason === "Blocked" ? "bg-blocked-soft text-blocked-ink"
          : reason === "Due today" ? "bg-[#fff0c2] text-pending-ink"
          : "bg-danger-soft text-[#9d1c22]",
        )}>
          {reason}
        </span>
      ))}
    </span>
  );
}
