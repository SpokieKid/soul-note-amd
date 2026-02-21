/**
 * [INPUT]: Depends on lib/supabase/server
 * [OUTPUT]: GET (load messages for a conversation with metadata)
 * [POS]: Message loading API for resuming conversations
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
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
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Verify conversation ownership
  const { data: conversation, error: convError } = await supabase
    .from("conversations")
    .select("id, title, persona_id, created_at, updated_at, ai_personas(emoji, name)")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (convError || !conversation) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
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
      messages: messages || [],
    },
  });
}
