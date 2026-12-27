"use client";

import { useState } from "react";
import { AuthCard } from "@/components/auth-card";
import { Button, Field, Input } from "@/components/ui/basics";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Where the password-reset email lands, already signed in. */
export default function PasswordPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  return (
    <AuthCard title="Choose a new password">
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        const { error } = await supabaseBrowser().auth.updateUser({ password });
        if (error) setError(error.message);
        // A full page load, so the app starts clean with the new session.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        else location.assign("/");
      }}>
        <Field label="New password">
          <Input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button type="submit" variant="primary" className="w-full">Save password</Button>
      </form>
    </AuthCard>
  );
}
