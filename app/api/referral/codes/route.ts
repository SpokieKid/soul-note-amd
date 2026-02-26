/**
 * [INPUT]: Depends on lib/supabase/server
 * [OUTPUT]: GET /api/referral/codes — list user's Soul Letter codes with status
 * [POS]: Read-only endpoint for profile page code management UI
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: codes, error } = await supabase
    .from("invitation_codes")
    .select("id, code, soul_insight, used_count, max_uses, expires_at, created_at")
    .eq("generated_by", user.id)
    .eq("plan_type", "referral_trial")
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const now = new Date();
  const enriched = (codes || []).map((c) => {
    const expired = c.expires_at ? new Date(c.expires_at) <= now : false;
    const redeemed = c.used_count >= c.max_uses;
    const status = redeemed ? "redeemed" : expired ? "expired" : "active";
    return { ...c, status };
  });

  // Monthly usage info
  const { data: profile } = await supabase
    .from("profiles")
    .select("monthly_letters_generated, monthly_letters_reset_at")
    .eq("id", user.id)
    .single();

  const resetAt = new Date(profile?.monthly_letters_reset_at || 0);
  const monthChanged = now.getMonth() !== resetAt.getMonth() || now.getFullYear() !== resetAt.getFullYear();
  const used = monthChanged ? 0 : (profile?.monthly_letters_generated || 0);

  return NextResponse.json({
    codes: enriched,
    monthly: { used, limit: 5, remaining: 5 - used },
  });
}
