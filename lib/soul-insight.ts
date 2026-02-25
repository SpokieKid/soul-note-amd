/**
 * [INPUT]: Depends on lib/supabase server client, lib/openrouter's chatCompletion
 * [OUTPUT]: Exports generateSoulInsight() — poetic one-liner from diary mood patterns
 * [POS]: Privacy-safe soul analysis for Soul Letter cards, consumed by /api/referral/generate
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { SupabaseClient } from "@supabase/supabase-js";
import { chatCompletion } from "./openrouter";

const SOUL_INSIGHT_PROMPT = `你是小灵——灵记的守护精灵。你正在为用户生成一句灵魂洞察，用于赠送给朋友的灵书卡片。

基于用户最近的情绪模式和写作时间，生成一句诗意的中文句子（20-35字），捕捉ta当前的情感旅程。

绝对规则：
1. 绝不提及具体事件、人名、地点
2. 只捕捉情绪模式和人格特质，不暴露任何隐私
3. 语气温暖、诗意、有共鸣感
4. 让读者觉得被"看见"但不被"看穿"
5. 用第二人称"你"

好的例子：
- "你正在学会与不确定性共处——这让你变得更勇敢"
- "你最近的文字里藏着一种温柔的倔强"
- "你在寻找的答案，其实已经写在了上周的日记里"
- "你正在经历一段安静的蜕变，只是自己还没意识到"

直接输出一句话，不要任何额外格式或解释。`;

const FALLBACK_INSIGHTS = [
  "你的文字里藏着星光，只是你还没抬头看见",
  "你比自己以为的更温柔，也更勇敢",
  "你正在成为一个连自己都会喜欢的人",
  "你的每一次书写，都是在给未来的自己写信",
  "你值得被好好倾听，包括被自己",
];

/**
 * Generate a poetic one-line soul insight from recent diary mood patterns.
 * Privacy-safe: only reads mood + timestamps, never full diary content.
 * Falls back to curated quote if AI fails or insufficient diaries.
 */
export async function generateSoulInsight(
  supabase: SupabaseClient,
  userId: string
): Promise<string> {
  const { data: diaries } = await supabase
    .from("diary_entries")
    .select("mood, written_at")
    .eq("user_id", userId)
    .order("written_at", { ascending: false })
    .limit(10);

  if (!diaries || diaries.length < 3) {
    return FALLBACK_INSIGHTS[Math.floor(Math.random() * FALLBACK_INSIGHTS.length)];
  }

  const moodSummary = diaries
    .map((d) => {
      const date = new Date(d.written_at);
      const hour = date.getHours();
      const period = hour < 6 ? "深夜" : hour < 12 ? "上午" : hour < 18 ? "下午" : "夜晚";
      return `${period}${d.mood ? ` (${d.mood})` : ""}`;
    })
    .join("、");

  try {
    const response = await chatCompletion(
      [
        { role: "system", content: SOUL_INSIGHT_PROMPT },
        { role: "user", content: `最近 ${diaries.length} 篇日记的情绪节奏：${moodSummary}` },
      ],
      { temperature: 0.9, maxTokens: 128 }
    );

    const insight = (response as string).trim().replace(/^["「]|["」]$/g, "");
    if (insight.length >= 8 && insight.length <= 80) return insight;
  } catch {
    // AI failure — fall through to fallback
  }

  return FALLBACK_INSIGHTS[Math.floor(Math.random() * FALLBACK_INSIGHTS.length)];
}
