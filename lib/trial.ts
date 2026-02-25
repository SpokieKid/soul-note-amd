/**
 * [INPUT]: Depends on @supabase/supabase-js client (server or browser)
 * [OUTPUT]: Exports trial constants, PlanType, TrialStatus, getTrialStatus(), canWriteDiary(), canChat(), incrementChatUsage()
 * [POS]: Core trial logic module, consumed by API routes and frontend components. Handles trial/paid/referral_trial plans.
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { SupabaseClient } from "@supabase/supabase-js";

export const TRIAL_DIARY_LIMIT = 10;
export const TRIAL_CHAT_LIMIT = 20;

export type PlanType = "trial" | "paid" | "referral_trial";

export interface TrialStatus {
  plan: PlanType;
  diariesUsed: number;
  diariesLimit: number;
  chatsUsed: number;
  chatsLimit: number;
}

/**
 * Determine effective plan: referral_trial is unlimited while valid, falls back to trial when expired.
 */
function effectivePlan(plan: string, referralExpiresAt: string | null): PlanType {
  if (plan === "paid") return "paid";
  if (plan === "referral_trial") {
    const valid = referralExpiresAt && new Date(referralExpiresAt) > new Date();
    return valid ? "referral_trial" : "trial";
  }
  return "trial";
}

function isUnlimited(plan: PlanType): boolean {
  return plan === "paid" || plan === "referral_trial";
}

export async function getTrialStatus(
  supabase: SupabaseClient,
  userId: string
): Promise<TrialStatus> {
  const [profileRes, diaryRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("plan, trial_chat_used, referral_expires_at")
      .eq("id", userId)
      .single(),
    supabase
      .from("diary_entries")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
  ]);

  const rawPlan = profileRes.data?.plan || "trial";
  const referralExpiresAt = profileRes.data?.referral_expires_at || null;
  const plan = effectivePlan(rawPlan, referralExpiresAt);
  const chatsUsed = profileRes.data?.trial_chat_used || 0;
  const diariesUsed = diaryRes.count || 0;
  const unlimited = isUnlimited(plan);

  return {
    plan,
    diariesUsed,
    diariesLimit: unlimited ? Infinity : TRIAL_DIARY_LIMIT,
    chatsUsed,
    chatsLimit: unlimited ? Infinity : TRIAL_CHAT_LIMIT,
  };
}

export function canWriteDiary(status: TrialStatus): boolean {
  if (isUnlimited(status.plan)) return true;
  return status.diariesUsed < status.diariesLimit;
}

export function canChat(status: TrialStatus): boolean {
  if (isUnlimited(status.plan)) return true;
  return status.chatsUsed < status.chatsLimit;
}

export async function incrementChatUsage(
  supabase: SupabaseClient,
  userId: string
): Promise<void> {
  await supabase.rpc("increment_trial_chat_used", { p_user_id: userId });
}
