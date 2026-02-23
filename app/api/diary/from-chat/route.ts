/**
 * [INPUT]: Depends on lib/supabase/server, lib/openrouter, lib/trial
 * [OUTPUT]: POST (summarize conversation into diary-style prose + suggested mood)
 * [POS]: Bridge between chat and diary — AI-powered conversation summarization
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { chatCompletion } from "@/lib/openrouter";
import { getTrialStatus, canWriteDiary } from "@/lib/trial";

const SUMMARIZE_PROMPT = `你是灵记(LingJi)的日记代笔人。

根据以下用户与AI伙伴的对话，写一篇第一人称日记，捕捉用户的想法、感受和关键经历。

要求：
- 第一人称，仿佛用户自己写的
- 自然温暖的中文，不要正式生硬
- 聚焦情绪和反思，而非事实罗列
- 100-500个汉字
- 不要提及AI伙伴或对话本身
- 从以下心情中选一个最贴切的：happy, calm, grateful, excited, anxious, sad, angry, tired

仅返回合法JSON：{"summary": "...", "mood": "..."}`;

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { conversationId } = await request.json();

  if (!conversationId) {
    return NextResponse.json({ error: "conversationId is required" }, { status: 400 });
  }

  // Fail fast: check diary limit before making AI call
  const trialStatus = await getTrialStatus(supabase, user.id);
  if (!canWriteDiary(trialStatus)) {
    return NextResponse.json(
      { error: "trial_diary_limit", code: "TRIAL_LIMIT" },
      { status: 403 }
    );
  }

  // Verify conversation ownership + fetch messages
  const { data: conversation } = await supabase
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .eq("user_id", user.id)
    .single();

  if (!conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  const { data: messages } = await supabase
    .from("messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (!messages || messages.length < 2) {
    return NextResponse.json({ error: "Not enough messages to summarize" }, { status: 400 });
  }

  // Build conversation transcript for AI
  const transcript = messages
    .map((m) => `${m.role === "user" ? "用户" : "AI"}：${m.content}`)
    .join("\n\n");

  try {
    const result = await chatCompletion(
      [
        { role: "system", content: SUMMARIZE_PROMPT },
        { role: "user", content: transcript },
      ],
      { stream: false, temperature: 0.6, maxTokens: 1024 }
    );

    // Parse AI response as JSON
    const text = (result as string).trim();
    // Strip markdown code fences if present
    const cleaned = text.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
    const parsed = JSON.parse(cleaned);

    const validMoods = ["happy", "calm", "grateful", "excited", "anxious", "sad", "angry", "tired"];
    const suggestedMood = validMoods.includes(parsed.mood) ? parsed.mood : null;

    return NextResponse.json({
      data: {
        summary: parsed.summary || "",
        suggestedMood,
      },
    });
  } catch (err) {
    console.error("[from-chat] summarization failed:", err);
    return NextResponse.json({ error: "Summarization failed" }, { status: 500 });
  }
}
