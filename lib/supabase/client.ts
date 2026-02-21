/**
 * [INPUT]: Depends on @supabase/supabase-js, env vars NEXT_PUBLIC_SUPABASE_*
 * [OUTPUT]: Exports createBrowserClient() for client-side Supabase access
 * [POS]: Browser-side Supabase client factory, used by React components
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { createBrowserClient as createClient } from "@supabase/ssr";

export function createBrowserClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
