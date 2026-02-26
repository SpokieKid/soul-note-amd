/**
 * [INPUT]: Depends on lib/supabase/server, lib/soul-insight, lib/referral-code
 * [OUTPUT]: POST /api/referral/generate — creates a Soul Letter (code + insight) for paid users
 * [POS]: Core referral generation endpoint, consumed by profile page Soul Letter UI
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { generateSoulInsight } from "@/lib/soul-insight";
import { generatePoeticCode } from "@/lib/referral-code";

const MONTHLY_LIMIT = 5;
const MAX_ROLLOVER = 10;
const EXPIRY_HOURS = 72;

export async function POST() {
  try {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Must be activated user (trial, paid, or referral_trial)
  const { data: profile } = await supabase
    .from("profiles")
    .select("plan, monthly_letters_generated, monthly_letters_reset_at")
    .eq("id", user.id)
    .single();

  if (!profile || !["trial", "paid", "referral_trial"].includes(profile.plan)) {
    return NextResponse.json(
      { error: "请先激活账号" },
      { status: 403 }
    );
  }

  // Monthly reset check
  const resetAt = new Date(profile.monthly_letters_reset_at || 0);
  const now = new Date();
  const monthChanged = now.getMonth() !== resetAt.getMonth() || now.getFullYear() !== resetAt.getFullYear();

  let used = profile.monthly_letters_generated || 0;
  if (monthChanged) {
    used = 0;
    await supabase
      .from("profiles")
      .update({ monthly_letters_generated: 0, monthly_letters_reset_at: now.toISOString() })
      .eq("id", user.id);
  }

  // Check limit (rollover: unused from prev month, capped at MAX_ROLLOVER)
  const remaining = Math.min(MONTHLY_LIMIT + (monthChanged ? Math.min(used, MAX_ROLLOVER - MONTHLY_LIMIT) : 0), MAX_ROLLOVER) - used;
  if (remaining <= 0) {
    return NextResponse.json(
      { error: "本月灵签额度已用完，下月将刷新", limit: MONTHLY_LIMIT },
      { status: 429 }
    );
  }

  // Generate soul insight
  const insight = await generateSoulInsight(supabase, user.id);

  // Generate unique poetic code (retry on UNIQUE constraint collision)
  const expiresAt = new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000).toISOString();

  let codeRow: { id: string } | null = null;
  let code = "";
  let lastInsertErr: unknown = null;

  for (let attempt = 0; attempt < 5; attempt++) {
    code = generatePoeticCode();
    const { data, error: insertErr } = await supabase
      .from("invitation_codes")
      .insert({
        code,
        max_uses: 1,
        plan_type: "referral_trial",
        generated_by: user.id,
        soul_insight: insight,
        expires_at: expiresAt,
      })
      .select("id")
      .single();

    if (!insertErr && data) {
      codeRow = data;
      break;
    }
    lastInsertErr = insertErr;
    console.error(`[referral/generate] insert attempt ${attempt + 1} failed:`, insertErr);
  }

  if (!codeRow) {
    console.error("[referral/generate] all insert attempts failed. Last error:", lastInsertErr);
    return NextResponse.json(
      { error: "Failed to create code", detail: String(lastInsertErr) },
      { status: 500 }
    );
  }

  // Track event
  await supabase.from("referral_events").insert({
    referrer_id: user.id,
    code_id: codeRow.id,
    event_type: "generated",
  });

  // Increment monthly counter
  await supabase
    .from("profiles")
    .update({ monthly_letters_generated: used + 1 })
    .eq("id", user.id);

  return NextResponse.json({
    code,
    insight,
    expiresAt,
    remaining: remaining - 1,
  });

  } catch (err) {
    console.error("[referral/generate]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 }
    );
  }
}
