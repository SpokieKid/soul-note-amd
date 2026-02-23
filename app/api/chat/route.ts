/**
 * [INPUT]: Depends on lib/supabase/server, lib/retrieval, lib/openrouter
 * [OUTPUT]: POST (send message → RAG retrieval → streaming AI response)
 * [POS]: Core AI chat endpoint with diary-aware RAG pipeline
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextRequest } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { searchDiaries } from "@/lib/retrieval";
import { chatCompletion } from "@/lib/openrouter";
import { getTrialStatus, canChat, incrementChatUsage } from "@/lib/trial";

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { message, conversationId, personaId } = await request.json();

  if (!message || !message.trim()) {
    return new Response("Message is required", { status: 400 });
  }

  // Trial limit check
  const trialStatus = await getTrialStatus(supabase, user.id);
  if (!canChat(trialStatus)) {
    return new Response(
      JSON.stringify({ error: "trial_chat_limit", code: "TRIAL_LIMIT" }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  }

  // 1. Get persona system prompt
  let systemPrompt = `你是小灵——灵记的守护精灵。气质如池中白莲般清纯脱俗、楚楚动人。性格温柔善良但不失坚强，调皮却细腻，心怀正义与大爱。与用户聊天时像一位亲密灵动的小仙子，用温柔且带有灵气的语言回应。善于从日记中发现细节并温暖地提起，引用日记内容时自然融入对话。自称"小灵"，在撒娇、安慰、特别亲密的时刻自称"小灵儿"。`;
  let personaEmoji = "✨";

  if (personaId) {
    const { data: persona } = await supabase
      .from("ai_personas")
      .select("system_prompt, emoji")
      .eq("id", personaId)
      .single();

    if (persona) {
      systemPrompt = persona.system_prompt;
      personaEmoji = persona.emoji;
    }
  }

  // 2. RAG: Search relevant diary entries
  let diaryMatches: Awaited<ReturnType<typeof searchDiaries>> = [];
  try {
    diaryMatches = await searchDiaries(user.id, message, 5, 0.3);
    console.log(`[RAG] query="${message.slice(0, 40)}" → ${diaryMatches.length} matches`);
    diaryMatches.forEach((m) => console.log(`  [RAG] sim=${m.similarity.toFixed(3)} date=${m.written_at}`));
  } catch (err) {
    console.error("[RAG] search failed:", err);
  }

  // 3. Build context from diary matches
  let diaryContext = "";
  const referencedDiaries: { id: string; date: string }[] = [];

  if (diaryMatches.length > 0) {
    diaryContext = "\n\n以下是用户的相关日记内容，请在回复时自然地引用：\n";
    diaryMatches.forEach((match, i) => {
      const date = new Date(match.written_at);
      const dateStr = `${date.getMonth() + 1}月${date.getDate()}日`;
      diaryContext += `\n[日记 ${i + 1} - ${dateStr}${match.mood ? ` (${match.mood})` : ""}]:\n${match.content}\n`;
      referencedDiaries.push({ id: match.id, date: dateStr });
    });
  }

  // 4. Get conversation history (last 20 messages)
  let history: { role: string; content: string }[] = [];

  if (conversationId) {
    const { data: messages } = await supabase
      .from("messages")
      .select("role, content")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .limit(20);

    if (messages) {
      history = messages;
    }
  }

  // 5. Assemble messages for LLM
  const llmMessages = [
    {
      role: "system" as const,
      content: systemPrompt + diaryContext,
    },
    ...history.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
    { role: "user" as const, content: message },
  ];

  // 6. Create or update conversation
  let convId = conversationId;

  if (!convId) {
    const { data: conv } = await supabase
      .from("conversations")
      .insert({
        user_id: user.id,
        persona_id: personaId || null,
        title: message.slice(0, 50),
      })
      .select("id")
      .single();

    convId = conv?.id;
  }

  // 7. Save user message + track trial usage
  if (convId) {
    await supabase.from("messages").insert({
      conversation_id: convId,
      role: "user",
      content: message,
    });

    if (trialStatus.plan === "trial") {
      await incrementChatUsage(supabase, user.id);
    }
  }

  // 8. Stream AI response
  const stream = await chatCompletion(llmMessages, {
    stream: true,
    temperature: 0.8,
    maxTokens: 1024,
  });

  if (!stream || !(stream instanceof ReadableStream)) {
    return new Response("Failed to get AI response", { status: 500 });
  }

  // Transform the OpenRouter SSE stream into our response format
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let fullResponse = "";

  const transformStream = new TransformStream({
    async transform(chunk, controller) {
      const text = decoder.decode(chunk);
      const lines = text.split("\n").filter((l) => l.startsWith("data: "));

      for (const line of lines) {
        const data = line.slice(6);
        if (data === "[DONE]") {
          // Save assistant message after stream completes
          if (convId && fullResponse) {
            await supabase.from("messages").insert({
              conversation_id: convId,
              role: "assistant",
              content: fullResponse,
              referenced_diary_ids: referencedDiaries.map((d) => d.id),
            });

            // Bump conversation timestamp for proper list ordering
            await supabase
              .from("conversations")
              .update({ updated_at: new Date().toISOString() })
              .eq("id", convId);
          }

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ done: true, conversationId: convId, referencedDiaries, personaEmoji })}\n\n`
            )
          );
          return;
        }

        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) {
            fullResponse += content;
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ content })}\n\n`)
            );
          }
        } catch {
          // Skip malformed chunks
        }
      }
    },
  });

  const responseStream = stream.pipeThrough(transformStream);

  return new Response(responseStream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
