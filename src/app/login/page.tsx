import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { isConfigured } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <Suspense>
      <Login {...props} />
    </Suspense>
  );
}

async function Login({ searchParams }: PageProps<"/login">) {
  if (!isConfigured) redirect("/");
  const { next, error } = await searchParams;
  return <LoginForm next={safeNext(typeof next === "string" ? next : null)} badLink={error === "link"} />;
}
