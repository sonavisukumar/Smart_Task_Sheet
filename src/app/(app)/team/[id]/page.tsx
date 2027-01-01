"use client";

import { Plus } from "lucide-react";
import { useParams } from "next/navigation";
import { useNewTask } from "@/components/new-task";
import { OpenAndDone } from "@/components/open-and-done";
import { RecordDialog } from "@/components/record-dialog";
import { Button, Card, Empty, PageHeader, Tag } from "@/components/ui/basics";
import { useStore } from "@/lib/store";
import { countTasks } from "@/lib/tasks";

export default function MemberPage() {
  const { id } = useParams<{ id: string }>();
  const { members, tasks, today, updateMember } = useStore();
  const newTask = useNewTask();
  const member = members.find((m) => m.id === id);
  if (!member) return <Card><Empty title="Team member not found">They may have been removed.</Empty></Card>;

  const mine = tasks.filter((t) => t.assignee_id === id);
  const counts = countTasks(mine, today);
  const clients = new Set(mine.filter((t) => t.status !== "completed").map((t) => t.client_id)).size;
  const facts = [
    ["Open", counts.open], ["Pending", counts.pending], ["In progress", counts.in_progress], ["Blocked", counts.blocked],
    ["Overdue", counts.overdue], ["Completed", counts.completed], ["Clients with open work", clients],
  ] as const;

  return (
    <>
      <PageHeader title={<>{member.name}{!member.is_active && <Tag>Inactive</Tag>}</>} sub={member.role}>
        <RecordDialog title="Edit team member" detailLabel="Role"
          initial={{ name: member.name, detail: member.role, is_active: member.is_active }}
          inactiveHint="Inactive people keep their history but cannot be given new tasks. Reassign their open tasks."
          onSave={(v) => updateMember(id, { name: v.name, role: v.detail, is_active: v.is_active })}
          trigger={(open) => <Button onClick={open}>Edit</Button>} />
        {member.is_active && (
          <Button variant="primary" onClick={() => newTask({ assignee_id: id })}><Plus size={16} /> New task</Button>
        )}
      </PageHeader>
      <dl className="mb-6 flex flex-wrap gap-x-8 gap-y-3 text-sm">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted">{label}</dt>
            <dd className={`text-xl font-semibold ${label === "Overdue" && value > 0 ? "text-danger" : ""}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <OpenAndDone hide="person" tasks={mine} />
    </>
  );
}
