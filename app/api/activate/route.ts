/**
 * [INPUT]: Depends on lib/supabase/server's createServerClient
 * [OUTPUT]: POST /api/activate — validates invitation code, activates user profile, sets plan based on code's plan_type (trial/paid/referral_trial)
 * [POS]: Gatekeeper API, bridges invitation_codes table with profiles.is_activated + plan. Handles referral_trial with 7-day expiry.
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  const { code } = await request.json();
  if (!code || typeof code !== "string") {
    return NextResponse.json({ error: "请输入邀请码" }, { status: 400 });
  }

  const trimmed = code.trim().toUpperCase();

  // Check if already activated
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_activated")
    .eq("id", user.id)
    .single();

  if (profile?.is_activated) {
    return NextResponse.json({ error: "账号已激活，无需重复操作" }, { status: 409 });
  }

  // Pre-check: code existence, expiry, and usage before atomic redeem
  const { data: preCheck } = await supabase
    .from("invitation_codes")
    .select("expires_at, max_uses, used_count, is_active")
    .eq("code", trimmed)
    .maybeSingle();

  if (!preCheck) {
    return NextResponse.json({ error: "邀请码不存在，请检查后重试" }, { status: 422 });
  }

  if (!preCheck.is_active || preCheck.used_count >= preCheck.max_uses) {
    return NextResponse.json({ error: "该邀请码已被使用" }, { status: 422 });
  }

  if (preCheck.expires_at && new Date(preCheck.expires_at) <= new Date()) {
    return NextResponse.json({ error: "该邀请码已过期" }, { status: 422 });
  }

  // Validate code — atomic redeem via RPC
  const { data: updated, error: codeError } = await supabase
    .rpc("redeem_invitation_code", { p_code: trimmed, p_user_id: user.id });

  if (codeError || !updated) {
    return NextResponse.json({ error: "邀请码兑换失败，请稍后再试" }, { status: 422 });
  }

  // Read the code's plan_type to determine user's plan
  const { data: codeRow } = await supabase
    .from("invitation_codes")
    .select("plan_type, generated_by, id")
    .eq("code", trimmed)
    .single();

  const planType = codeRow?.plan_type || "paid";
  const plan = planType === "trial" ? "trial" : planType === "referral_trial" ? "referral_trial" : "paid";

  // Build profile update — referral_trial gets 7-day expiry
  const profileUpdate: Record<string, unknown> = { plan };
  if (plan === "referral_trial") {
    profileUpdate.referral_expires_at = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  }

  await supabase
    .from("profiles")
    .update(profileUpdate)
    .eq("id", user.id);

  // Track referral redemption event
  if (plan === "referral_trial" && codeRow?.generated_by && codeRow?.id) {
    await supabase.from("referral_events").insert({
      referrer_id: codeRow.generated_by,
      code_id: codeRow.id,
      recipient_id: user.id,
      event_type: "redeemed",
    });
  }

  return NextResponse.json({ success: true, plan });
}
