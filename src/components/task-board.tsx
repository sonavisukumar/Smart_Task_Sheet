"use client";

import { DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";
import { countTasks, groupBy, isOpen, isOverdue, type Checked } from "@/lib/tasks";
import { STATUSES, STATUS_LABEL, type Status, type Task } from "@/lib/types";
import { useUrlState } from "@/lib/url";
import { useNewTask } from "./new-task";
import { AssigneeEditor, Avatar, ClientLabel, DoneButton, DueDateEditor, PriorityEditor, StatusDot, StatusEditor } from "./task-fields";
import { Button } from "./ui/basics";

type Column = {
  id: string;
  name: string;
  icon: React.ReactNode;
  href?: string;
  /** Background color, as CSS. */
  tint: string;
  tasks: Task[];
  onAdd: () => void;
};

const STATUS_TINT: Record<Status, string> = {
  pending: "var(--color-pending-soft)",
  in_progress: "var(--color-in_progress-soft)",
  blocked: "var(--color-blocked-soft)",
  completed: "var(--color-completed-soft)",
};
/** Only work that needs someone now gets a colored edge. */
const edge = (task: Task, today: string) =>
  isOverdue(task, today) ? "border-l-danger"
  : task.status === "blocked" ? "border-l-blocked"
  : isOpen(task) && task.due_date === today ? "border-l-pending"
  : "border-l-line";

type BoardProps = {
  tasks: Task[];
  /** The columns ticked in the filter, or null for all of them. */
  show: Checked;
};

/** One column per status. Dragging a card changes its status. */
export function StatusBoard({ tasks, show }: BoardProps) {
  const { updateTask } = useStore();
  const newTask = useNewTask();
  const groups = groupBy(tasks, (t) => t.status);
  return (
    <Board
      columns={STATUSES.filter((s) => !show || show.includes(s)).map((status) => ({
        id: status,
        name: STATUS_LABEL[status],
        icon: <StatusDot status={status} />,
        tint: STATUS_TINT[status],
        tasks: groups.get(status) ?? [],
        onAdd: () => newTask({ status }),
      }))}
      onMove={(task, status) => updateTask(task.id, { status: status as Status })}
    />
  );
}

/** One column per person, plus one for work without an owner. Dragging a card reassigns it. */
export function EmployeeBoard({ tasks, show }: BoardProps) {
  const { members, updateTask, colorOf } = useStore();
  const newTask = useNewTask();
  const groups = groupBy(tasks, (t) => t.assignee_id);
  return (
    <Board
      columns={[
        ...members
          .filter((m) => m.is_active || groups.has(m.id))
          .map((m) => ({
            id: m.id,
            name: m.name,
            icon: <Avatar person={m} />,
            href: `/team/${m.id}`,
            tint: `color-mix(in srgb, ${colorOf(m.id)} 6%, white)`,
            tasks: groups.get(m.id) ?? [],
            onAdd: () => newTask({ assignee_id: m.id }),
          })),
        { id: "none", name: "Unassigned", icon: <Avatar person={null} />, tint: "#f3f3f6", tasks: groups.get(null) ?? [], onAdd: () => newTask() },
      ].filter((c) => !show || show.includes(c.id))}
      onMove={(task, person) => updateTask(task.id, { assignee_id: person === "none" ? null : person })}
    />
  );
}

function Board({ columns, onMove }: { columns: Column[]; onMove: (task: Task, columnId: string) => void }) {
  const [dragging, setDragging] = useState<Task | null>(null);
  // A small movement starts a drag; anything less is a click that opens the task.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  return (
    <DndContext
      id="board"
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={(e) => setDragging(columns.flatMap((c) => c.tasks).find((t) => t.id === e.active.id) ?? null)}
      onDragCancel={() => setDragging(null)}
      onDragEnd={({ active, over }) => {
        const from = columns.find((c) => c.tasks.some((t) => t.id === active.id));
        const task = from?.tasks.find((t) => t.id === active.id);
        if (task && over && over.id !== from?.id) onMove(task, String(over.id));
        setDragging(null);
      }}
    >
      <div className="overflow-x-auto p-0.5 pb-2">
        <div className="grid auto-cols-[minmax(13.5rem,1fr)] grid-flow-col gap-3">
          {columns.map((c) => <BoardColumn key={c.id} {...c} />)}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>{dragging && <Card task={dragging} lifted />}</DragOverlay>
    </DndContext>
  );
}

const STEP = 30;

function BoardColumn({ id, name, icon, href, tint, tasks, onAdd }: Column) {
  const { today } = useStore();
  const { setNodeRef, isOver } = useDroppable({ id });
  const [limit, setLimit] = useState(STEP);
  const { overdue } = countTasks(tasks, today);
  return (
    <section ref={setNodeRef} aria-label={name} style={{ background: tint }}
      className={cn("flex min-h-[60vh] flex-col rounded-lg p-2", isOver && "ring-2 ring-brand")}>
      <header className="flex items-center gap-2 px-2 py-1.5">
        {icon}
        <h2 className="truncate text-sm font-semibold">{href ? <Link href={href} className="hover:underline">{name}</Link> : name}</h2>
        <span className="text-sm tabular-nums text-muted">{tasks.length}</span>
        {overdue > 0 && <span className="whitespace-nowrap text-xs font-medium text-danger">{overdue} overdue</span>}
        <button aria-label={`New task: ${name}`} onClick={onAdd}
          className="ml-auto rounded p-1 text-muted hover:bg-white/70 hover:text-ink">
          <Plus size={16} />
        </button>
      </header>
      <div className="mt-1 flex flex-col gap-2">
        {tasks.slice(0, limit).map((t) => <DraggableCard key={t.id} task={t} />)}
        {tasks.length > limit && (
          <Button variant="ghost" onClick={() => setLimit(limit + STEP)}>Show more ({tasks.length - limit} left)</Button>
        )}
      </div>
    </section>
  );
}

function DraggableCard({ task }: { task: Task }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: task.id });
  return (
    <div ref={setNodeRef} {...listeners} className={cn("touch-manipulation", isDragging && "opacity-40")}>
      <Card task={task} />
    </div>
  );
}

function Card({ task, lifted }: { task: Task; lifted?: boolean }) {
  const { today } = useStore();
  const { set } = useUrlState();
  const open = () => set({ task: task.id }, "push");
  return (
    <article onClick={open}
      className={cn("cursor-pointer rounded-md border border-l-4 border-line bg-surface p-3 shadow-xs hover:shadow-md", edge(task, today), lifted && "shadow-lg")}>
      <div className="text-xs text-muted"><ClientLabel id={task.client_id} /></div>
      <div className="mt-1 flex items-start gap-2">
        <button className="min-w-0 flex-1 text-left text-sm font-medium leading-snug" onClick={(e) => { e.stopPropagation(); open(); }}>
          {task.title}
        </button>
        <DoneButton task={task} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <AssigneeEditor task={task} />
        <DueDateEditor task={task} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <PriorityEditor task={task} />
        {/* Status and assignee can be changed here too, for keyboard and touch. */}
        <StatusEditor task={task} />
      </div>
    </article>
  );
}
