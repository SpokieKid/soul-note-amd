/**
 * [INPUT]: Depends on lib/supabase/server, lib/openrouter
 * [OUTPUT]: POST (generate soul portrait card data from diary analysis)
 * [POS]: Core viral feature — "AI 看到的你" card data generation
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { chatCompletion } from "@/lib/openrouter";

const SOUL_PORTRAIT_PROMPT = `你是一个灵魂分析师。基于用户的日记内容，生成一份精准、戳心的灵魂画像。

要求：
1. 一句话总结：用"你是那种___的人"的格式，必须具体到让人脊背发凉
2. 情绪底色：2-4个字描述（如"温暖但带刺"、"表面平静内心汹涌"）
3. 表达风格：2-4个字描述（如"欲言又止型"、"过度分析者"）
4. 思维模式：2-4个字描述（如"理想主义伪装者"、"深夜型选手"）
5. 隐藏属性：2-4个字描述，要出人意料但精准
6. 戳心引用：从日记中提取一个具体细节，用一句话概括成让人被"看穿"的感觉

输出严格按照以下 JSON 格式，不要额外文字：
{
  "oneLiner": "你是那种___的人",
  "emotionalTone": "xxx",
  "expressionStyle": "xxx",
  "thinkingPattern": "xxx",
  "hiddenTrait": "xxx",
  "piercingQuote": "你在日记里___",
  "diaryCount": 数字,
  "writingTimePattern": "描述用户写日记的时间习惯（如深夜型、清晨型等）"
}`;

export async function POST() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Fetch all user diary entries (most recent first, limit 50)
  const { data: diaries, error } = await supabase
    .from("diary_entries")
    .select("content, mood, written_at, word_count")
    .eq("user_id", user.id)
    .order("written_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!diaries || diaries.length < 3) {
    return NextResponse.json(
      { error: "至少需要 3 篇日记才能生成灵魂画像", minRequired: 3, current: diaries?.length || 0 },
      { status: 400 }
    );
  }

  // Format diary content for analysis
  const diaryText = diaries
    .map((d, i) => {
      const date = new Date(d.written_at);
      const dateStr = `${date.getMonth() + 1}月${date.getDate()}日`;
      const timeStr = date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
      return `[${i + 1}] ${dateStr} ${timeStr}${d.mood ? ` (${d.mood})` : ""}:\n${d.content}`;
    })
    .join("\n\n");

  // Get user profile for nickname
  const { data: profile } = await supabase
    .from("profiles")
    .select("nickname")
    .eq("id", user.id)
    .single();

  const response = await chatCompletion(
    [
      { role: "system", content: SOUL_PORTRAIT_PROMPT },
      {
        role: "user",
        content: `用户昵称：${profile?.nickname || "ta"}\n\n以下是用户的 ${diaries.length} 篇日记：\n\n${diaryText}`,
      },
    ],
    { temperature: 0.9, maxTokens: 512 }
  );

  try {
    // LLMs often wrap JSON in markdown code blocks — strip them
    let raw = (response as string).trim();
    const fenceMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) raw = fenceMatch[1].trim();

    const portrait = JSON.parse(raw);
    portrait.diaryCount = diaries.length;
    portrait.nickname = profile?.nickname || "ta";

    return NextResponse.json({ data: portrait });
  } catch {
    return NextResponse.json(
      { error: "Failed to generate portrait", raw: response },
      { status: 500 }
    );
  }
}
