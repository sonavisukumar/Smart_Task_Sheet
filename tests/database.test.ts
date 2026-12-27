// Runs against a local Supabase (`npx supabase start`). Refuses to touch a hosted project.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { loadEnvFile } from "node:process";

try { loadEnvFile(".env.local"); } catch {}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const isLocal = /^http:\/\/(127\.0\.0\.1|localhost):/.test(url);

async function signUp(): Promise<{ sb: SupabaseClient; ws: string }> {
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await sb.auth.signUp({ email: `t-${crypto.randomUUID()}@example.com`, password: "test-password-1" });
  if (error) throw error;
  const { data, error: wsError } = await sb.rpc("ensure_workspace");
  if (wsError) throw wsError;
  return { sb, ws: data.id };
}

describe.skipIf(!isLocal)("database", () => {
  let a: Awaited<ReturnType<typeof signUp>>;
  let b: Awaited<ReturnType<typeof signUp>>;
  beforeAll(async () => {
    [a, b] = await Promise.all([signUp(), signUp()]);
    for (const { sb } of [a, b]) expect((await sb.rpc("load_sample_data")).error).toBeNull();
  });

  const newTask = async () => {
    const { data: client } = await a.sb.from("clients").select().eq("name", "ABC Health Plan").single();
    const { data: sam } = await a.sb.from("team_members").select().eq("name", "Sam").single();
    const { data, error } = await a.sb.from("tasks")
      .insert({ workspace_id: a.ws, title: "Test task", client_id: client.id, assignee_id: sam.id }).select().single();
    expect(error).toBeNull();
    return data;
  };

  it("keeps the workspace the same on repeat sign-ins", async () => {
    expect((await a.sb.rpc("ensure_workspace")).data.id).toBe(a.ws);
  });

  it("hides one lead's data from another, and from signed-out visitors", async () => {
    const task = await newTask();
    expect((await b.sb.from("tasks").select().eq("id", task.id)).data).toEqual([]);
    expect((await b.sb.from("tasks").update({ title: "x" }).eq("id", task.id).select()).data).toEqual([]);
    expect((await b.sb.from("tasks").delete().eq("id", task.id).select()).data).toEqual([]);
    expect((await b.sb.from("clients").insert({ workspace_id: a.ws, name: "Intruder" })).error).not.toBeNull();
    expect((await b.sb.from("task_comments").insert({ workspace_id: a.ws, task_id: task.id, body: "x" })).error).not.toBeNull();
    const anon = createClient(url, key, { auth: { persistSession: false } });
    for (const table of ["workspaces", "clients", "team_members", "tasks", "task_comments", "task_activity"])
      expect((await anon.from(table).select()).error, table).not.toBeNull();
    expect((await anon.rpc("ensure_workspace")).error).not.toBeNull();
  });

  it("refuses a task that points at another workspace's client", async () => {
    const { data: theirs } = await b.sb.from("clients").select().limit(1).single();
    const { error } = await a.sb.from("tasks").insert({ workspace_id: a.ws, title: "x", client_id: theirs.id });
    expect(error?.code).toBe("23503");
  });

  it("sets and clears the completion date, and records each change once", async () => {
    const task = await newTask();
    const update = async (patch: object) => (await a.sb.from("tasks").update(patch).eq("id", task.id).select().single()).data;
    const done = await update({ status: "completed" });
    expect(done.completed_at).not.toBeNull();
    expect((await update({ priority: "high" })).completed_at).toBe(done.completed_at);
    expect((await update({ status: "blocked", assignee_id: null })).completed_at).toBeNull();
    const { data: log } = await a.sb.from("task_activity").select("field,old_value,new_value").eq("task_id", task.id).order("id");
    expect(log).toEqual([
      { field: "created", old_value: null, new_value: null },
      { field: "status", old_value: "pending", new_value: "completed" },
      { field: "priority", old_value: "medium", new_value: "high" },
      { field: "status", old_value: "completed", new_value: "blocked" },
      { field: "assignee", old_value: "Sam", new_value: null },
    ]);
  });

  it("does not let anyone edit or erase history", async () => {
    const task = await newTask();
    expect((await a.sb.from("task_activity").delete().eq("task_id", task.id)).error).not.toBeNull();
    expect((await a.sb.from("task_activity").update({ field: "x" }).eq("task_id", task.id)).error).not.toBeNull();
    expect((await a.sb.from("task_activity").insert({ workspace_id: a.ws, task_id: task.id, field: "x" })).error).not.toBeNull();
  });

  it("will not delete a client that has tasks", async () => {
    const task = await newTask();
    expect((await a.sb.from("clients").delete().eq("id", task.client_id)).error?.code).toBe("23503");
  });

  it("clears sample data but keeps real tasks and what they point to", async () => {
    const { data: client } = await b.sb.from("clients").select().eq("name", "ABC Health Plan").single();
    await b.sb.from("tasks").insert({ workspace_id: b.ws, title: "Real", client_id: client.id });
    expect((await b.sb.rpc("clear_sample_data")).error).toBeNull();
    expect((await b.sb.from("tasks").select("title")).data).toEqual([{ title: "Real" }]);
    expect((await b.sb.from("clients").select("name")).data).toEqual([{ name: "ABC Health Plan" }]);
    expect((await b.sb.from("team_members").select()).data).toEqual([]);
  });
});
