"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect } from "react";
import { useStore } from "@/lib/store";
import { CATEGORY_SUGGESTIONS, type TaskInput } from "@/lib/types";

export type Preset = Partial<Pick<TaskInput, "client_id" | "assignee_id" | "status">>;

export const SENTENCE_ID = "new-task-sentence";

/** Opens the New task page, optionally with some fields already chosen. */
export function useNewTask() {
  const router = useRouter();
  return useCallback((preset: Preset = {}) => {
    const query = new URLSearchParams();
    if (preset.client_id) query.set("client", preset.client_id);
    if (preset.assignee_id) query.set("person", preset.assignee_id);
    if (preset.status) query.set("status", preset.status);
    router.push(`/new${query.size ? `?${query}` : ""}`);
    // Already on the page: put the cursor back in the box.
    document.getElementById(SENTENCE_ID)?.focus();
  }, [router]);
}

/** Pressing N anywhere outside a text field opens the New task page. */
export function NewTaskShortcut() {
  const newTask = useNewTask();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, [role=dialog], [role=alertdialog], [role=menu]")) return;
      e.preventDefault();
      newTask();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newTask]);
  return null;
}

export const CategoryList = ({ id }: { id: string }) => {
  const { tasks } = useStore();
  const all = new Set([...CATEGORY_SUGGESTIONS, ...tasks.map((t) => t.category).filter(Boolean)]);
  return <datalist id={id}>{[...all].sort().map((c) => <option key={c} value={c} />)}</datalist>;
};
