"use client";

import { Plus } from "lucide-react";
import { RecordDialog } from "@/components/record-dialog";
import { SummaryTable } from "@/components/summary-table";
import { Avatar } from "@/components/task-fields";
import { Button, Card, Empty, PageHeader } from "@/components/ui/basics";
import { useStore } from "@/lib/store";
import { countTasks, groupBy } from "@/lib/tasks";

export default function TeamPage() {
  const { members, tasks, today, createMember } = useStore();
  const byPerson = groupBy(tasks, (t) => t.assignee_id);
  return (
    <>
      <PageHeader title="Team" sub={`${members.filter((m) => m.is_active).length} active`}>
        <RecordDialog title="Add team member" detailLabel="Role (optional)" inactiveHint=""
          onSave={async (v) => Boolean(await createMember({ name: v.name, role: v.detail }))}
          trigger={(open) => <Button variant="primary" onClick={open}><Plus size={16} /> Add team member</Button>} />
      </PageHeader>
      {members.length === 0 ? <Card><Empty title="No team members yet">Add the people you assign work to.</Empty></Card> : (
        <SummaryTable label="Name" detailLabel="Role" rows={members.map((m) => ({
          id: m.id, href: `/team/${m.id}`, name: m.name, detail: m.role, icon: <Avatar person={m} />, active: m.is_active,
          counts: countTasks(byPerson.get(m.id) ?? [], today),
        }))} />
      )}
    </>
  );
}
