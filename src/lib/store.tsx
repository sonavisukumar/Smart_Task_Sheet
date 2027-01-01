"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { PostgrestError, RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { toast } from "sonner";
import { DoneMark } from "@/components/done-mark";
import { assignColors } from "./colors";
import { supabaseBrowser } from "./supabase/client";
import { doneToday, toISODate } from "./tasks";
import type { Client, Member, Task, TaskInput, TaskPatch, Workspace } from "./types";

// The single source of truth in the browser. Every screen reads `tasks` from
// here and writes through `updateTask`, so views cannot drift apart. Supabase
// Realtime feeds the same list, which keeps other open windows in step.

type ClientPatch = Partial<Pick<Client, "name" | "description" | "notes" | "is_active">>;
type MemberPatch = Partial<Pick<Member, "name" | "role" | "is_active">>;

type Store = {
  workspace: Workspace;
  tasks: Task[];
  clients: Client[];
  members: Member[];
  /** Today's date on this computer, YYYY-MM-DD. Rolls over at midnight. */
  today: string;
  clientName: (id: string) => string;
  personName: (id: string | null) => string;
  /** The color of a client or person. */
  colorOf: (id: string) => string;
  createTask: (input: TaskInput) => Promise<Task | null>;
  updateTask: (id: string, patch: TaskPatch) => Promise<void>;
  deleteTask: (id: string) => Promise<boolean>;
  createClient: (input: ClientPatch & { name: string }) => Promise<Client | null>;
  updateClient: (id: string, patch: ClientPatch) => Promise<boolean>;
  createMember: (input: MemberPatch & { name: string }) => Promise<Member | null>;
  updateMember: (id: string, patch: MemberPatch) => Promise<boolean>;
  loadSampleData: () => Promise<void>;
  clearSampleData: () => Promise<void>;
};

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}

const PAGE = 1000; // Supabase returns at most this many rows per request.

async function fetchAll<T>(table: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabaseBrowser().from(table).select("*").order("id").range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data as T[]));
    if (data.length < PAGE) return rows;
  }
}

const upsert = <T extends { id: string }>(rows: T[], row: T): T[] =>
  rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? row : r)) : [...rows, row];

const byName = <T extends { name: string }>(rows: T[]) => [...rows].sort((a, b) => a.name.localeCompare(b.name));

function explain(error: PostgrestError): string {
  if (error.code === "23505") return "That name is already in use.";
  if (error.code === "23503") return "This is still linked to other records.";
  if (/fetch|network/i.test(error.message)) return "Cannot reach the database. Check your connection and try again.";
  return error.message;
}
const fail = (what: string, error: PostgrestError) => toast.error(what, { description: explain(error) });

export function StoreProvider({ children, fallback }: { children: React.ReactNode; fallback: React.ReactNode }) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [today, setToday] = useState(() => toISODate(new Date()));

  // Saves still in flight, per task. Edits to one task are sent in order, and
  // incoming copies of it are ignored until the last save returns, so a slow
  // reply can never overwrite a newer edit on screen.
  // `saved` is the last version the database confirmed: what to show if a save fails.
  const saving = useRef(new Map<string, { count: number; chain: Promise<unknown>; saved: Task }>());
  const isSaving = (id: string) => saving.current.has(id);

  const latestTasks = useRef(tasks);
  useEffect(() => {
    latestTasks.current = tasks;
  }, [tasks]);

  const refresh = useCallback(async () => {
    try {
      const [t, c, m] = await Promise.all([
        fetchAll<Task>("tasks"),
        fetchAll<Client>("clients"),
        fetchAll<Member>("team_members"),
      ]);
      setTasks((current) => {
        const local = new Map(current.map((row) => [row.id, row]));
        return t.map((row) => (isSaving(row.id) ? (local.get(row.id) ?? row) : row));
      });
      setClients(c);
      setMembers(m);
      setLoadError(null);
      return true;
    } catch (error) {
      setLoadError((error as Error).message);
      return false;
    }
  }, []);

  useEffect(() => {
    const supabase = supabaseBrowser();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const listen = <T extends { id: string }>(set: React.Dispatch<React.SetStateAction<T[]>>) =>
      (change: RealtimePostgresChangesPayload<T>) => {
        if (change.eventType === "DELETE") {
          const id = (change.old as Partial<T>).id;
          set((rows) => rows.filter((r) => r.id !== id));
        } else if (!isSaving(change.new.id)) {
          set((rows) => upsert(rows, change.new));
        }
      };

    (async () => {
      const { data, error } = await supabase.rpc("ensure_workspace");
      if (cancelled) return;
      if (error) return setLoadError(error.message);
      const loaded = await refresh();
      if (cancelled || !loaded) return;
      setWorkspace(data as Workspace);

      await supabase.realtime.setAuth();
      if (cancelled) return;
      const on = { event: "*" as const, schema: "public" };
      channel = supabase
        .channel("workspace")
        .on<Task>("postgres_changes", { ...on, table: "tasks" }, listen(setTasks))
        .on<Client>("postgres_changes", { ...on, table: "clients" }, listen(setClients))
        .on<Member>("postgres_changes", { ...on, table: "team_members" }, listen(setMembers))
        // Also fires after a dropped connection comes back: catch up on what was missed.
        .subscribe((status) => status === "SUBSCRIBED" && refresh());
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [refresh]);

  useEffect(() => {
    const tick = () => setToday(toISODate(new Date()));
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      tick();
      refresh();
    };
    const timer = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const workspaceId = workspace?.id;
  const actions = useMemo(() => {
    const db = supabaseBrowser();

    async function insert<T extends { id: string }>(
      table: string, what: string, input: object, set: React.Dispatch<React.SetStateAction<T[]>>,
    ): Promise<T | null> {
      const { data, error } = await db.from(table).insert({ ...input, workspace_id: workspaceId }).select().single();
      if (error) {
        fail(what, error);
        return null;
      }
      set((rows) => upsert(rows, data as T));
      return data as T;
    }

    async function update<T extends { id: string }>(
      table: string, what: string, id: string, patch: object, set: React.Dispatch<React.SetStateAction<T[]>>,
    ): Promise<boolean> {
      const { data, error } = await db.from(table).update(patch).eq("id", id).select().single();
      if (error) {
        fail(what, error);
        return false;
      }
      set((rows) => upsert(rows, data as T));
      return true;
    }

    async function updateTask(id: string, patch: TaskPatch) {
      const before = latestTasks.current.find((t) => t.id === id);
      if (!before) return;
      const entry = saving.current.get(id) ?? { count: 0, chain: Promise.resolve(), saved: before };
      entry.count++;
      saving.current.set(id, entry);
      const save = entry.chain.then(() => db.from("tasks").update(patch).eq("id", id).select().single());
      entry.chain = save;
      setTasks((rows) =>
        rows.map((t) => {
          if (t.id !== id) return t;
          const next = { ...t, ...patch };
          if (patch.status && patch.status !== t.status)
            next.completed_at = patch.status === "completed" ? new Date().toISOString() : null;
          return next;
        }),
      );
      const finished = patch.status === "completed" && before.status !== "completed";
      if (finished) {
        const count = doneToday(latestTasks.current, toISODate(new Date())).length + 1;
        toast(count === 1 ? "Done! First one today." : `Done! That makes ${count} today.`, {
          id: `done-${id}`,
          description: before.title,
          icon: <DoneMark />,
          action: { label: "Undo", onClick: () => updateTask(id, { status: before.status }) },
        });
      }
      const { data, error } = await save;
      entry.count--;
      if (data) entry.saved = data as Task;
      if (error) {
        if (finished) toast.dismiss(`done-${id}`);
        fail("Change not saved", error);
      }
      if (entry.count > 0) return;
      saving.current.delete(id);
      setTasks((rows) => upsert(rows, entry.saved));
    }

    return {
      createTask: (input: TaskInput) => insert<Task>("tasks", "Task not created", input, setTasks),

      updateTask,

      async deleteTask(id: string) {
        const { error } = await db.from("tasks").delete().eq("id", id);
        if (error) {
          fail("Task not deleted", error);
          return false;
        }
        setTasks((rows) => rows.filter((t) => t.id !== id));
        return true;
      },

      createClient: (input: ClientPatch & { name: string }) =>
        insert<Client>("clients", "Client not added", input, setClients),
      updateClient: (id: string, patch: ClientPatch) =>
        update<Client>("clients", "Client not saved", id, patch, setClients),
      createMember: (input: MemberPatch & { name: string }) =>
        insert<Member>("team_members", "Team member not added", input, setMembers),
      updateMember: (id: string, patch: MemberPatch) =>
        update<Member>("team_members", "Team member not saved", id, patch, setMembers),

      async loadSampleData() {
        const { error } = await db.rpc("load_sample_data", { today: toISODate(new Date()) });
        if (error) fail("Sample data not loaded", error);
        await refresh();
      },
      async clearSampleData() {
        const { error } = await db.rpc("clear_sample_data");
        if (error) fail("Sample data not removed", error);
        else toast.success("Sample data removed");
        await refresh();
      },
    };
  }, [workspaceId, refresh]);

  const store = useMemo<Store | null>(() => {
    if (!workspace) return null;
    const clientNames = new Map(clients.map((c) => [c.id, c.name]));
    const memberNames = new Map(members.map((m) => [m.id, m.name]));
    const colors = new Map([...assignColors(clients), ...assignColors(members)]);
    return {
      workspace,
      tasks,
      clients: byName(clients),
      members: byName(members),
      today,
      clientName: (id) => clientNames.get(id) ?? "Unknown client",
      personName: (id) => (id ? (memberNames.get(id) ?? "Unknown") : "Unassigned"),
      colorOf: (id) => colors.get(id) ?? "#475590",
      ...actions,
    };
  }, [workspace, tasks, clients, members, today, actions]);

  // The rule cannot tell that `actions` only touches refs when an action is called.
   
  if (!store && loadError) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="max-w-md">
          <h1 className="text-lg font-semibold">Cannot load your workspace</h1>
          <p className="mt-2 text-sm text-muted">{loadError}</p>
          <p className="mt-2 text-sm text-muted">
            If this is a new setup, check that the database migration in <code>supabase/migrations</code> has been run.
          </p>
          <button className="mt-4 text-sm font-medium underline" onClick={() => location.reload()}>
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (!store) return fallback;
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}
