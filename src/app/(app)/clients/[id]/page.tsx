"use client";

import { Plus } from "lucide-react";
import { useParams } from "next/navigation";
import { useNewTask } from "@/components/new-task";
import { OpenAndDone } from "@/components/open-and-done";
import { RecordDialog } from "@/components/record-dialog";
import { Button, Card, Empty, PageHeader, Tag } from "@/components/ui/basics";
import { SavedText } from "@/components/ui/saved-text";
import { useStore } from "@/lib/store";

export default function ClientPage() {
  const { id } = useParams<{ id: string }>();
  const { clients, tasks, updateClient } = useStore();
  const newTask = useNewTask();
  const client = clients.find((c) => c.id === id);
  if (!client) return <Card><Empty title="Client not found">It may have been removed.</Empty></Card>;

  return (
    <>
      <PageHeader title={<>{client.name}{!client.is_active && <Tag>Inactive</Tag>}</>} sub={client.description}>
        <RecordDialog title="Edit client" detailLabel="Description" longDetail
          initial={{ name: client.name, detail: client.description, is_active: client.is_active }}
          inactiveHint="Inactive clients keep their history but cannot be chosen for new tasks."
          onSave={(v) => updateClient(id, { name: v.name, description: v.detail, is_active: v.is_active })}
          trigger={(open) => <Button onClick={open}>Edit</Button>} />
        {client.is_active && (
          <Button variant="primary" onClick={() => newTask({ client_id: id })}><Plus size={16} /> New task</Button>
        )}
      </PageHeader>
      <h2 className="mb-1.5 text-sm font-semibold">Client notes</h2>
      <SavedText key={id} aria-label="Client notes" className="mb-6 max-w-3xl" placeholder="Contacts, preferences, recurring deadlines"
        value={client.notes} onSave={(notes) => updateClient(id, { notes })} />
      <OpenAndDone hide="client" tasks={tasks.filter((t) => t.client_id === id)} />
    </>
  );
}
