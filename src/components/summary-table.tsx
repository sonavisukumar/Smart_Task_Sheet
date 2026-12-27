"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import type { Counts } from "@/lib/tasks";
import { Card, Tag } from "./ui/basics";

export type SummaryRow = { id: string; href: string; name: string; detail: string; icon?: React.ReactNode; active: boolean; counts: Counts };

const COLUMNS = [["open", "Open"], ["pending", "Pending"], ["in_progress", "In progress"], ["blocked", "Blocked"], ["overdue", "Overdue"], ["completed", "Completed"]] as const;

/** One row per client or person, active ones first. */
export function SummaryTable({ rows, label, detailLabel }: { rows: SummaryRow[]; label: string; detailLabel: string }) {
  const router = useRouter();
  const sorted = [...rows].sort((a, b) => Number(b.active) - Number(a.active));
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[820px] text-sm">
        <thead>
          <tr className="border-b border-line text-left text-muted [&>th]:px-4 [&>th]:py-2.5 [&>th]:font-medium">
            <th>{label}</th><th>{detailLabel}</th>
            {COLUMNS.map(([k, l]) => <th key={k} className="whitespace-nowrap text-right">{l}</th>)}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.id} onClick={() => router.push(r.href)} className={cn("cursor-pointer border-b border-line last:border-0 hover:bg-hover/70 [&>td]:px-4 [&>td]:py-3", !r.active && "text-muted")}>
              <td className="whitespace-nowrap font-medium">
                <Link href={r.href} onClick={(e) => e.stopPropagation()} className="flex w-fit items-center gap-2 hover:underline">{r.icon}{r.name}{!r.active && <Tag>Inactive</Tag>}</Link>
              </td>
              <td className="max-w-80 truncate text-muted">{r.detail}</td>
              {COLUMNS.map(([k]) => (
                <td key={k} className={cn("text-right tabular-nums", r.counts[k] === 0 && "text-[#7d78a0]", k === "overdue" && r.counts.overdue > 0 && "font-medium text-danger")}>
                  {r.counts[k]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
