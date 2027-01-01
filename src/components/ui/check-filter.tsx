"use client";

import { ChevronDown } from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { Option } from "./picker";

/** A filter with one checkbox per option. Everything starts checked; untick what you do not want to see. */
export function CheckFilter({ label, plural, options, selected, onChange }: {
  label: string;
  plural: string;
  options: Option[];
  /** The checked values, or null when nothing is filtered out. */
  selected: string[] | null;
  onChange: (values: string[]) => void;
}) {
  // The URL updates a moment after each click, so an open menu keeps its own ticks. Otherwise two quick
  // clicks would both start from the old choice and one would be lost.
  const [ticked, setTicked] = useState<string[] | null>(null);
  const current = ticked ?? selected;
  const change = (values: string[]) => {
    setTicked(values);
    onChange(values);
  };

  const checked = options.filter((o) => current === null || current.includes(o.value)).map((o) => o.value);
  const all = checked.length === options.length;
  const summary = all
    ? `All ${plural}`
    : checked.length === 0
      ? `No ${plural}`
      : checked.length === 1
        ? options.find((o) => o.value === checked[0])!.label
        : `${checked.length} of ${options.length} ${plural}`;
  // Keep the options' own order, so the same choice always gives the same URL.
  const toggle = (value: string) =>
    change(options.map((o) => o.value).filter((v) => (v === value ? !checked.includes(v) : checked.includes(v))));

  const box = "size-4 shrink-0 accent-brand";
  const row = "flex min-w-0 flex-1 cursor-pointer items-center gap-2 px-2 py-1.5";
  return (
    <Popover.Root onOpenChange={(open) => !open && setTicked(null)}>
      <Popover.Trigger
        aria-label={`${label}: ${summary}`}
        className={cn(
          "inline-flex h-9 max-w-56 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-sm hover:border-[#a89fd0]",
          !all && "border-brand bg-brand-soft font-medium text-brand-ink",
        )}
      >
        <span className="truncate">{summary}</span>
        <ChevronDown size={14} className="shrink-0 text-muted" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={4} aria-label={label}
          className="z-[60] max-h-96 min-w-60 overflow-y-auto rounded-lg border border-line bg-surface p-1 text-sm shadow-lg">
          <label className={cn(row, "mb-1 border-b border-line pb-2 font-medium")}>
            <input type="checkbox" className={box} checked={all}
              ref={(el) => { if (el) el.indeterminate = !all && checked.length > 0; }}
              onChange={() => change(all ? [] : options.map((o) => o.value))} />
            Select all
          </label>
          {options.map((o) => (
            <div key={o.value} className="group flex items-center rounded-md hover:bg-hover">
              <label className={row}>
                <input type="checkbox" className={box} checked={checked.includes(o.value)} onChange={() => toggle(o.value)} />
                {o.icon}
                <span className="truncate">{o.label}</span>
              </label>
              <button type="button" aria-label={`Only ${o.label}`} onClick={() => change([o.value])}
                className="rounded px-2 py-1 text-xs font-medium text-muted opacity-0 hover:text-ink focus-visible:opacity-100 group-hover:opacity-100">
                Only
              </button>
            </div>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
