"use client";

import { MessageSquareText } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";
import { formatDate, localDay, relativePast } from "@/lib/tasks";
import type { Task } from "@/lib/types";
import { useUrlState } from "@/lib/url";
import { AssigneeEditor, ClientLabel, DoneButton, DueDateEditor, PriorityEditor, StatusEditor } from "./task-fields";
import { Button } from "./ui/basics";

const STEP = 100;

export function TaskTable({
  tasks,
  hide,
  showCompletedDate,
}: {
  tasks: Task[];
  /** Leave out the column the surrounding group already states. */
  hide?: "client" | "person";
  showCompletedDate?: boolean;
}) {
  const { today } = useStore();
  const { set } = useUrlState();
  const [limit, setLimit] = useState(STEP);
  const open = (id: string) => set({ task: id }, "push");

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] table-fixed text-sm">
        <thead>
          <tr className="border-b border-line text-left text-muted [&>th]:px-4 [&>th]:py-2.5 [&>th]:font-medium">
            <th>Task</th>
            {hide !== "client" && <th className="w-48">Client</th>}
            {hide !== "person" && <th className="w-40">Assigned to</th>}
            <th className="w-32">Priority</th>
            <th className="w-36">Status</th>
            <th className="w-32">{showCompletedDate ? "Completed" : "Due"}</th>
          </tr>
        </thead>
        <tbody>
          {tasks.slice(0, limit).map((t) => (
            <tr
              key={t.id}
              onClick={() => open(t.id)}
              className="cursor-pointer border-b border-line last:border-0 hover:bg-hover/70 [&>td]:px-4 [&>td]:py-1.5"
            >
              <td>
                <div className="flex items-center gap-3">
                  <DoneButton task={t} />
                  <button
                    className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left"
                    onClick={(e) => {
                      e.stopPropagation();
                      open(t.id);
                    }}
                  >
                    <span
                      title={t.title}
                      className={cn("truncate font-medium", t.status === "completed" && "text-muted")}
                    >
                      {t.title}
                    </span>
                    {t.notes && <MessageSquareText size={14} aria-label="Has notes" className="shrink-0 text-muted" />}
                  </button>
                </div>
              </td>
              {hide !== "client" && (
                <td>
                  <ClientLabel id={t.client_id} />
                </td>
              )}
              {hide !== "person" && (
                <td>
                  <AssigneeEditor task={t} />
                </td>
              )}
              <td>
                <PriorityEditor task={t} />
              </td>
              <td>
                <StatusEditor task={t} />
              </td>
              <td>
                {showCompletedDate ? (
                  t.completed_at && (
                    <span title={formatDate(localDay(t.completed_at), today)}>
                      {relativePast(localDay(t.completed_at), today)}
                    </span>
                  )
                ) : (
                  <DueDateEditor task={t} />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {tasks.length > limit && (
        <div className="border-t border-line p-3 text-center">
          <Button variant="ghost" onClick={() => setLimit(limit + STEP)}>
            Show more ({tasks.length - limit} left)
          </Button>
        </div>
      )}
    </div>
  );
}
