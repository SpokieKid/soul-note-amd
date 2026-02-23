/**
 * [INPUT]: Depends on @supabase/supabase-js client (server or browser)
 * [OUTPUT]: Exports trial constants, TrialStatus type, getTrialStatus(), canWriteDiary(), canChat(), incrementChatUsage()
 * [POS]: Core trial logic module, consumed by API routes and frontend components
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { SupabaseClient } from "@supabase/supabase-js";

export const TRIAL_DIARY_LIMIT = 10;
export const TRIAL_CHAT_LIMIT = 20;

export interface TrialStatus {
  plan: "trial" | "paid";
  diariesUsed: number;
  diariesLimit: number;
  chatsUsed: number;
  chatsLimit: number;
}

export async function getTrialStatus(
  supabase: SupabaseClient,
  userId: string
): Promise<TrialStatus> {
  const [profileRes, diaryRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("plan, trial_chat_used")
      .eq("id", userId)
      .single(),
    supabase
      .from("diary_entries")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
  ]);

  const plan = (profileRes.data?.plan || "trial") as "trial" | "paid";
  const chatsUsed = profileRes.data?.trial_chat_used || 0;
  const diariesUsed = diaryRes.count || 0;

  return {
    plan,
    diariesUsed,
    diariesLimit: plan === "trial" ? TRIAL_DIARY_LIMIT : Infinity,
    chatsUsed,
    chatsLimit: plan === "trial" ? TRIAL_CHAT_LIMIT : Infinity,
  };
}

export function canWriteDiary(status: TrialStatus): boolean {
  if (status.plan === "paid") return true;
  return status.diariesUsed < status.diariesLimit;
}

export function canChat(status: TrialStatus): boolean {
  if (status.plan === "paid") return true;
  return status.chatsUsed < status.chatsLimit;
}

export async function incrementChatUsage(
  supabase: SupabaseClient,
  userId: string
): Promise<void> {
  await supabase.rpc("increment_trial_chat_used", { p_user_id: userId });
}
