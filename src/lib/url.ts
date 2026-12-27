"use client";

import { useSearchParams } from "next/navigation";
import { useCallback } from "react";

/** Filters and the open task live in the URL, so views can be bookmarked and Back works. */
export function useUrlState() {
  const params = useSearchParams();
  const set = useCallback((changes: Record<string, string | null>, mode: "replace" | "push" = "replace") => {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    window.history[mode === "push" ? "pushState" : "replaceState"](
      null, "", window.location.pathname + (query ? `?${query}` : ""),
    );
  }, []);
  return { get: (key: string) => params.get(key) ?? "", set };
}
