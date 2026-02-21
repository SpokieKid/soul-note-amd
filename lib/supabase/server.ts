/**
 * [INPUT]: Depends on @supabase/ssr, next/headers, env vars
 * [OUTPUT]: Exports createServerClient() for server-side Supabase access
 * [POS]: Server-side Supabase client factory, used by API Routes and Server Components
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { createServerClient as createClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createServerClient() {
  const cookieStore = await cookies();

  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // setAll called from Server Component — safe to ignore
          }
        },
      },
    }
  );
}
