"use client";

import Link from "next/link";
import { Tooltip } from "radix-ui";
import { cn } from "@/lib/cn";
import type { Counts } from "@/lib/tasks";
import { STATUS_LABEL, type Status } from "@/lib/types";
import { STATUS_BG, StatusDot } from "./task-fields";

const OPEN: Status[] = ["pending", "in_progress", "blocked"];

export const WorkloadLegend = () => (
  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
    {OPEN.map((s) => (
      <li key={s} className="flex items-center gap-1.5"><StatusDot status={s} />{STATUS_LABEL[s]}</li>
    ))}
  </ul>
);

export type WorkloadRow = { key: string; href: string; label: string; icon?: React.ReactNode; counts: Counts };

/** Open tasks per person or client, one bar each, on a shared scale. */
export function Workload({ rows }: { rows: WorkloadRow[] }) {
  const max = Math.max(1, ...rows.map((r) => r.counts.open));
  return (
    <Tooltip.Provider delayDuration={150}>
      <ul>
        {rows.map(({ key, href, label, icon, counts }) => (
          <li key={key}>
            <Tooltip.Root>
              <Tooltip.Trigger asChild>
                <Link href={href} className="grid grid-cols-[minmax(0,10rem)_1fr_4.5rem] items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-hover">
                  <span className="flex min-w-0 items-center gap-2">{icon}<span className="truncate">{label}</span></span>
                  <span className="flex items-center gap-2">
                    <span className="flex h-3.5 min-w-0 gap-0.5" style={{ width: `${(counts.open / max) * 88}%` }}>
                      {OPEN.filter((s) => counts[s]).map((s) => (
                        <span key={s} className={cn("h-full last:rounded-r", STATUS_BG[s])} style={{ flexGrow: counts[s], flexBasis: 0 }} />
                      ))}
                    </span>
                    <span className="font-medium tabular-nums">{counts.open}</span>
                  </span>
                  <span className="whitespace-nowrap text-right text-xs font-medium text-danger">
                    {counts.overdue ? `${counts.overdue} overdue` : ""}
                  </span>
                </Link>
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content sideOffset={2} className="z-50 rounded-md bg-ink px-2.5 py-1.5 text-xs text-white">
                  {OPEN.map((s) => `${counts[s]} ${STATUS_LABEL[s].toLowerCase()}`).join(" · ")}
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          </li>
        ))}
      </ul>
    </Tooltip.Provider>
  );
}
