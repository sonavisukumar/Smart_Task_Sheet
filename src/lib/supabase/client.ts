import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

// createBrowserClient returns the same instance every time in the browser.
export const supabaseBrowser = () => createBrowserClient(SUPABASE_URL, SUPABASE_KEY);
