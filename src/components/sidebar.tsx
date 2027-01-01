"use client";

import { Building2, Columns3, Crosshair, FolderKanban, LayoutDashboard, List, LogOut, Plus, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { useStore } from "@/lib/store";
import { supabaseBrowser } from "@/lib/supabase/client";
import { FILTER_KEYS, focusTasks } from "@/lib/tasks";
import { useUrlState } from "@/lib/url";
import { Brand } from "./brand";
import { Button } from "./ui/basics";
import { Confirm } from "./ui/dialog";

export function Sidebar() {
  const path = usePathname();
  const { get } = useUrlState();
  const { clients, members, tasks, today, clearSampleData } = useStore();
  const hasSample = [...clients, ...members, ...tasks].some((row) => row.is_sample);

  // Moving between task views keeps the current filters.
  const taskHref = (view: string) => {
    const query = new URLSearchParams();
    if (view) query.set("view", view);
    if (path === "/tasks") for (const k of FILTER_KEYS) if (get(k)) query.set(k, get(k));
    return `/tasks${query.size ? `?${query}` : ""}`;
  };
  const item = (href: string, label: string, Icon: typeof List, active: boolean, count = 0) => (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={cn("flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm", active ? "bg-brand-soft font-medium text-brand-ink" : "text-muted hover:bg-hover hover:text-ink")}>
      <Icon size={16} />{label}
      {count > 0 && <span className="ml-auto text-xs tabular-nums">{count}</span>}
    </Link>
  );
  const onTasks = (view: string) => path === "/tasks" && get("view") === view;

  return (
    <aside className="flex shrink-0 flex-col border-line bg-surface p-3 max-md:border-b md:sticky md:top-0 md:h-screen md:w-56 md:border-r">
      <div className="px-2 pb-4 pt-1.5"><Brand /></div>
      <Link href="/new" aria-current={path === "/new" ? "page" : undefined}
        className={cn("mb-4 flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-white hover:bg-brand-dark", path === "/new" ? "bg-brand-dark" : "bg-brand")}>
        <Plus size={16} /> New task <kbd className="ml-auto font-sans text-xs text-white/75">N</kbd>
      </Link>
      <nav className="flex flex-col gap-0.5 max-md:flex-row max-md:overflow-x-auto max-md:[&>a]:shrink-0">
        {item("/focus", "Focus", Crosshair, path === "/focus", focusTasks(tasks, today).length)}
        {item("/", "Dashboard", LayoutDashboard, path === "/")}
        <p className="mt-4 px-2.5 pb-1 text-xs font-medium text-muted max-md:hidden">Tasks</p>
        {item(taskHref(""), "All tasks", List, onTasks(""))}
        {item(taskHref("client"), "By client", FolderKanban, onTasks("client"))}
        {item(taskHref("employee"), "By employee", UserRound, onTasks("employee"))}
        {item(taskHref("board"), "Board", Columns3, onTasks("board"))}
        <p className="mt-4 px-2.5 pb-1 text-xs font-medium text-muted max-md:hidden">Manage</p>
        {item("/clients", "Clients", Building2, path.startsWith("/clients"))}
        {item("/team", "Team", Users, path.startsWith("/team"))}
      </nav>
      <div className="mt-auto space-y-1 pt-4 max-md:flex max-md:pt-2">
        {hasSample && (
          <Confirm
            title="Remove sample data?"
            body="This deletes every sample task, including any you edited, plus the sample clients and people. Tasks you created stay, along with the client and person they belong to."
            action="Remove sample data"
            onConfirm={clearSampleData}
            trigger={<Button variant="ghost" className="w-full justify-start px-2.5 font-normal">Remove sample data</Button>}
          />
        )}
        <Button variant="ghost" className="w-full justify-start px-2.5 font-normal"
          onClick={async () => {
            await supabaseBrowser().auth.signOut({ scope: "local" });
            // A full page load, so nothing from this account stays in memory.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            location.assign("/login");
          }}>
          <LogOut size={16} /> Sign out
        </Button>
      </div>
    </aside>
  );
}
