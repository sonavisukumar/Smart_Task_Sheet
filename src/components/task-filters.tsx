"use client";

import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import {
  CHECK_KEYS, DUE_GROUPS, FILTER_KEYS, compareTasks, filterTasks, formatChecked, parseChecked, type CheckKey, type Filters,
} from "@/lib/tasks";
import { useUrlState } from "@/lib/url";
import { Avatar, ClientMark, PRIORITY_OPTIONS, STATUS_OPTIONS, memberOption } from "./task-fields";
import { Button, Input } from "./ui/basics";
import { CheckFilter } from "./ui/check-filter";
import type { Option } from "./ui/picker";

const DUE_OPTIONS: Option[] = Object.entries(DUE_GROUPS).map(([value, label]) => ({ value, label }));

export function useFilteredTasks() {
  const { tasks, today, clientName, personName } = useStore();
  const { get } = useUrlState();
  const key = JSON.stringify([get("view"), ...FILTER_KEYS.map(get)]);
  return useMemo(() => {
    const [view, q, ...checks]: string[] = JSON.parse(key);
    const filters = {
      q,
      ...Object.fromEntries(CHECK_KEYS.map((k, i) => [k, parseChecked(k, checks[i], view)])),
    } as Filters;
    return {
      filters,
      filtered: filterTasks(tasks, filters, today, { client: clientName, person: personName }).sort(compareTasks),
      active: Boolean(q) || CHECK_KEYS.some((k, i) => checks[i] && filters[k] !== null),
    };
  }, [tasks, today, clientName, personName, key]);
}

export function TaskFilters({ filters, active }: { filters: Filters; active: boolean }) {
  const { clients, members, colorOf } = useStore();
  const { get, set } = useUrlState();
  const [typed, setTyped] = useState<string | null>(null);

  const filter = (key: CheckKey, label: string, plural: string, options: Option[]) => (
    <CheckFilter label={label} plural={plural} options={options} selected={filters[key]}
      onChange={(values) => set({ [key]: formatChecked(key, values, options.length, get("view")) })} />
  );

  return (
    <div role="search" className="mb-4 flex flex-wrap items-center gap-2">
      <div className="relative w-64">
        <Search size={15} className="absolute left-3 top-2.5 text-muted" />
        {/* The URL updates a moment after each key, so the box keeps its own text while in use. */}
        <Input type="search" aria-label="Search tasks" placeholder="Search tasks" className="pl-9"
          value={typed ?? get("q")}
          onChange={(e) => { setTyped(e.target.value); set({ q: e.target.value }); }}
          onBlur={() => setTyped(null)} />
      </div>
      {filter("client", "Client", "clients", clients.map((c) => ({ value: c.id, label: c.name, icon: <ClientMark color={colorOf(c.id)} /> })))}
      {filter("person", "Assigned to", "people", [
        ...members.map(memberOption),
        { value: "none", label: "Unassigned", icon: <Avatar person={null} /> },
      ])}
      {filter("priority", "Priority", "priorities", PRIORITY_OPTIONS)}
      {filter("status", "Status", "statuses", STATUS_OPTIONS)}
      {filter("due", "Due date", "due dates", DUE_OPTIONS)}
      {active && (
        <Button variant="ghost" onClick={() => set(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])))}>
          <X size={14} /> Clear
        </Button>
      )}
    </div>
  );
}
