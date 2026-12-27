"use client";

import { Plus } from "lucide-react";
import { RecordDialog } from "@/components/record-dialog";
import { ClientMark } from "@/components/task-fields";
import { SummaryTable } from "@/components/summary-table";
import { Button, Card, Empty, PageHeader } from "@/components/ui/basics";
import { useStore } from "@/lib/store";
import { countTasks, groupBy } from "@/lib/tasks";

export default function ClientsPage() {
  const { clients, tasks, today, createClient, colorOf } = useStore();
  const byClient = groupBy(tasks, (t) => t.client_id);
  return (
    <>
      <PageHeader title="Clients" sub={`${clients.filter((c) => c.is_active).length} active`}>
        <RecordDialog title="Add client" detailLabel="Description (optional)" longDetail inactiveHint=""
          onSave={async (v) => Boolean(await createClient({ name: v.name, description: v.detail }))}
          trigger={(open) => <Button variant="primary" onClick={open}><Plus size={16} /> Add client</Button>} />
      </PageHeader>
      {clients.length === 0 ? <Card><Empty title="No clients yet">Add the clients your team works for. Every task belongs to one.</Empty></Card> : (
        <SummaryTable label="Client" detailLabel="Description" rows={clients.map((c) => ({
          id: c.id, href: `/clients/${c.id}`, name: c.name, detail: c.description, icon: <ClientMark color={colorOf(c.id)} />, active: c.is_active,
          counts: countTasks(byClient.get(c.id) ?? [], today),
        }))} />
      )}
    </>
  );
}
