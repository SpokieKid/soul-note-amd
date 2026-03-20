/**
 * [INPUT]: Depends on lib/supabase/server, next/server
 * [OUTPUT]: GET handler — exchanges Supabase auth code for session, redirects to next
 * [POS]: Auth callback endpoint for email links (password reset, email confirm)
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (code) {
    const supabase = await createServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Code missing or exchange failed — redirect to login with error hint
  return NextResponse.redirect(`${origin}/login`);
}
