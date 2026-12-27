import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { isConfigured } from "@/lib/env";

export default function Layout({ children }: { children: React.ReactNode }) {
  if (!isConfigured) {
    return (
      <main className="mx-auto max-w-lg p-10">
        <h1 className="text-xl font-semibold">Connect your database</h1>
        <p className="mt-2 text-sm text-muted">
          Copy <code>.env.example</code> to <code>.env.local</code>, fill in the two values from your Supabase project, then restart
          the app. The README has the full steps.
        </p>
      </main>
    );
  }
  return (
    <Suspense>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
