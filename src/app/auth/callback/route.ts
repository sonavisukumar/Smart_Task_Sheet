import type { NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { supabaseServer } from "@/lib/supabase/server";

// Landing point for the links in the "confirm email" and "reset password" emails.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return redirectTo(safeNext(request.nextUrl.searchParams.get("next")));
    }
  }
  return redirectTo("/login?error=link");
}

// A relative address keeps the visitor on the host they came from, where the
// session cookie was set. request.url can name a different host behind a proxy.
const redirectTo = (path: string) => new Response(null, { status: 303, headers: { Location: path } });
