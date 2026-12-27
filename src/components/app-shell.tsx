"use client";

import { StoreProvider } from "@/lib/store";
import { NewTaskProvider } from "./new-task";
import { Sidebar } from "./sidebar";
import { TaskPanel } from "./task-panel";

const Loading = () => (
  <div className="grid min-h-screen place-items-center text-sm text-muted" role="status">Loading your workspace…</div>
);

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider fallback={<Loading />}>
      <NewTaskProvider>
        <div className="flex min-h-screen max-md:flex-col">
          <Sidebar />
          <main className="min-w-0 flex-1 p-6 lg:px-8">{children}</main>
        </div>
        <TaskPanel />
      </NewTaskProvider>
    </StoreProvider>
  );
}
