/**
 * [INPUT]: Depends on lib/supabase/server
 * [OUTPUT]: GET (list user's conversations with last message preview)
 * [POS]: Conversation list API for chat history
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: conversations, error } = await supabase
    .from("conversations")
    .select("id, title, persona_id, created_at, updated_at, ai_personas(emoji, name)")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!conversations || conversations.length === 0) {
    return NextResponse.json({ data: [] });
  }

  // Fetch last message + count for each conversation in one query
  const convIds = conversations.map((c) => c.id);

  const { data: allMessages } = await supabase
    .from("messages")
    .select("conversation_id, content, role, created_at")
    .in("conversation_id", convIds)
    .order("created_at", { ascending: false });

  // Group: pick last message + count per conversation
  const convMeta = new Map<string, { lastMessage: string; lastAt: string; count: number }>();

  for (const msg of allMessages || []) {
    const existing = convMeta.get(msg.conversation_id);
    if (!existing) {
      convMeta.set(msg.conversation_id, {
        lastMessage: msg.content,
        lastAt: msg.created_at,
        count: 1,
      });
    } else {
      existing.count++;
    }
  }

  const data = conversations.map((conv) => {
    const meta = convMeta.get(conv.id);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const raw = conv.ai_personas as any;
    const persona = Array.isArray(raw) ? raw[0] : raw;
    return {
      id: conv.id,
      title: conv.title,
      persona_emoji: persona?.emoji || "✨",
      persona_name: persona?.name || "AI",
      last_message: meta?.lastMessage?.slice(0, 80) || "",
      last_message_at: meta?.lastAt || conv.updated_at,
      message_count: meta?.count || 0,
      updated_at: conv.updated_at,
    };
  });

  return NextResponse.json({ data });
}
