/**
 * [INPUT]: Depends on lib/supabase/server's createServerClient
 * [OUTPUT]: POST /api/activate — validates invitation code, activates user profile
 * [POS]: Gatekeeper API, bridges invitation_codes table with profiles.is_activated
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { code } = await request.json();
  if (!code || typeof code !== "string") {
    return NextResponse.json({ error: "Missing invitation code" }, { status: 400 });
  }

  const trimmed = code.trim().toUpperCase();

  // Check if already activated
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_activated")
    .eq("id", user.id)
    .single();

  if (profile?.is_activated) {
    return NextResponse.json({ error: "Already activated" }, { status: 409 });
  }

  // Validate code — use service-level query (RLS disabled on invitation_codes)
  // We use .rpc or direct query; since RLS blocks anon, we do an atomic update
  // with a WHERE guard to prevent race conditions
  const { data: updated, error: codeError } = await supabase
    .rpc("redeem_invitation_code", { p_code: trimmed, p_user_id: user.id });

  if (codeError || !updated) {
    return NextResponse.json(
      { error: "Invalid or exhausted invitation code" },
      { status: 422 }
    );
  }

  return NextResponse.json({ success: true });
}
