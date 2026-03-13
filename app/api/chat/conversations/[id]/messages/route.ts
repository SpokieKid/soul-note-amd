/**
 * [INPUT]: Depends on lib/supabase/server
 * [OUTPUT]: GET (load messages for a conversation with metadata)
 * [POS]: Message loading API for resuming conversations
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }

  // Verify conversation ownership
  const { data: conversation, error: convError } = await supabase
    .from("conversations")
    .select("id, title, persona_id, created_at, updated_at, ai_personas(emoji, name)")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (convError || !conversation) {
    return NextResponse.json({ error: "找不到这个对话" }, { status: 404 });
  }

  // Load messages chronologically
  const { data: messages, error: msgError } = await supabase
    .from("messages")
    .select("id, role, content, referenced_diary_ids, created_at")
    .eq("conversation_id", id)
    .order("created_at", { ascending: true })
    .limit(100);

  if (msgError) {
    return NextResponse.json({ error: msgError.message }, { status: 500 });
  }

  // Collect all referenced diary IDs across messages, then batch-fetch dates
  const allDiaryIds = Array.from(
    new Set(
      (messages || []).flatMap(
        (m: { referenced_diary_ids?: string[] }) => m.referenced_diary_ids || []
      )
    )
  );

  let diaryDateMap: Record<string, string> = {};
  if (allDiaryIds.length > 0) {
    const { data: diaries } = await supabase
      .from("diaries")
      .select("id, written_at")
      .in("id", allDiaryIds);

    if (diaries) {
      diaryDateMap = Object.fromEntries(
        diaries.map((d) => {
          const date = new Date(d.written_at);
          return [d.id, `${date.getMonth() + 1}月${date.getDate()}日`];
        })
      );
    }
  }

  // Enrich messages with resolved diary references
  const enrichedMessages = (messages || []).map(
    (m: { id: string; role: string; content: string; referenced_diary_ids?: string[]; created_at: string }) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      created_at: m.created_at,
      referencedDiaries: (m.referenced_diary_ids || [])
        .filter((did) => diaryDateMap[did])
        .map((did) => ({ id: did, date: diaryDateMap[did] })),
    })
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = conversation.ai_personas as any;
  const persona = Array.isArray(raw) ? raw[0] : raw;

  return NextResponse.json({
    data: {
      conversation: {
        id: conversation.id,
        title: conversation.title,
        persona_id: conversation.persona_id,
        persona_emoji: persona?.emoji || "✨",
        persona_name: persona?.name || "AI",
        created_at: conversation.created_at,
        updated_at: conversation.updated_at,
      },
      messages: enrichedMessages,
    },
  });
}
