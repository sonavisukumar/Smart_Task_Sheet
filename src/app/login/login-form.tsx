"use client";

import { useState } from "react";
import { AuthCard } from "@/components/auth-card";
import { Button, Field, Input } from "@/components/ui/basics";
import { supabaseBrowser } from "@/lib/supabase/client";

type Mode = "signin" | "signup" | "reset";
const TITLE: Record<Mode, string> = { signin: "Sign in", signup: "Create your account", reset: "Reset your password" };
const ACTION: Record<Mode, string> = { signin: "Sign in", signup: "Create account", reset: "Email me a link" };

export function LoginForm({ next, badLink }: { next: string; badLink: boolean }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(badLink ? "That link has expired or was already used. Sign in, or request a new one." : "");
  const [sent, setSent] = useState("");

  const switchTo = (m: Mode) => { setMode(m); setError(""); setSent(""); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSent("");
    const auth = supabaseBrowser().auth;
    const callback = `${location.origin}/auth/callback`;
    if (mode === "reset") {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: `${callback}?next=/account/password` });
      if (error) setError(error.message);
      else setSent(`If ${email} has an account, a reset link is on its way.`);
    } else if (mode === "signup") {
      const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: callback } });
      if (error) setError(error.message);
      else if (data.session) return location.assign(next);
      else setSent(`Check ${email} for a confirmation link, and open it in this browser.`);
    } else {
      const { error } = await auth.signInWithPassword({ email, password });
      if (!error) return location.assign(next);
      setError(error.message);
    }
    setBusy(false);
  }

  const link = "font-medium underline underline-offset-2";
  return (
    <AuthCard title={TITLE[mode]}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email">
          <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        {mode !== "reset" && (
          <Field label="Password">
            <Input type="password" required minLength={mode === "signup" ? 8 : undefined}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        )}
        {error && <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        {sent && <p role="status" className="rounded-md bg-hover px-3 py-2 text-sm">{sent}</p>}
        <Button type="submit" variant="primary" className="w-full" disabled={busy}>{ACTION[mode]}</Button>
      </form>
      <div className="mt-5 space-y-2 text-sm text-muted">
        {mode === "signin" ? (
          <>
            <p>New here? <button className={link} onClick={() => switchTo("signup")}>Create an account</button></p>
            <p><button className={link} onClick={() => switchTo("reset")}>Forgot your password?</button></p>
          </>
        ) : <p><button className={link} onClick={() => switchTo("signin")}>Back to sign in</button></p>}
      </div>
    </AuthCard>
  );
}
