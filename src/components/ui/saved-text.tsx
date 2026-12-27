"use client";

import { useEffect, useRef, useState } from "react";
import { Textarea } from "./basics";

/**
 * A text box that saves by itself when you leave it, including when the panel
 * around it closes. While you are typing, changes arriving from elsewhere do
 * not replace your text.
 */
export function SavedText({ value, onSave, required, ...props }: {
  value: string;
  onSave: (value: string) => void;
  required?: boolean;
} & Omit<React.ComponentProps<"textarea">, "value" | "onChange" | "onBlur">) {
  const [draft, setDraft] = useState<string | null>(null);
  const latest = useRef({ draft, value, onSave, required });
  useEffect(() => {
    latest.current = { draft, value, onSave, required };
  });

  const commit = () => {
    const now = latest.current;
    if (now.draft === null) return;
    const text = now.required ? now.draft.trim() : now.draft;
    if (text !== now.value && (text || !now.required)) now.onSave(text);
    latest.current = { ...now, draft: null };
  };
  // Closing the panel removes the box without a blur event, so save here too.
  useEffect(() => commit, []);

  return (
    <Textarea
      {...props}
      value={draft ?? value}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => { commit(); setDraft(null); }}
    />
  );
}
