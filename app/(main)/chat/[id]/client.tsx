/**
 * [INPUT]: Depends on /api/chat/conversations/[id]/messages, components/chat/ChatView
 * [OUTPUT]: Chat detail page — new conversation or resume existing
 * [POS]: Chat view wrapper, handles message loading and URL replacement
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { ChatView } from "@/components/chat";
import type { ChatMessage } from "@/components/chat";

interface ConversationMeta {
  id: string;
  title: string;
  persona_id: string | null;
  persona_emoji: string;
  persona_name: string;
}

export default function ChatDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const isNew = id === "new";
  const [voiceQuery, setVoiceQuery] = useState<string | null>(null);

  const [loading, setLoading] = useState(!isNew);
  const [initialMessages, setInitialMessages] = useState<ChatMessage[]>([]);
  const [meta, setMeta] = useState<ConversationMeta | null>(null);

  const loadConversation = useCallback(async () => {
    try {
      const res = await fetch(`/api/chat/conversations/${id}/messages`);
      if (!res.ok) {
        router.replace("/chat");
        return;
      }
      const json = await res.json();
      setMeta(json.data.conversation);
      setInitialMessages(
        (json.data.messages || []).map((m: { id: string; role: "user" | "assistant"; content: string; referencedDiaries?: { id: string; date: string }[] }) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          referencedDiaries: m.referencedDiaries,
        }))
      );
    } catch {
      router.replace("/chat");
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    if (!isNew) loadConversation();
    // Handle voice query parameter from voice chat dialog
    if (isNew) {
      const params = new URLSearchParams(window.location.search);
      const voice = params.get("voice");
      if (voice) {
        setVoiceQuery(decodeURIComponent(voice));
        // Clean URL after reading
        window.history.replaceState(null, "", "/chat/new");
      }
    }
  }, [isNew, loadConversation]);

  function handleConversationCreated(newId: string) {
    // Silent URL update — avoids Next.js re-render that kills streaming state
    window.history.replaceState(null, "", `/chat/${newId}`);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100dvh-4rem-var(--safe-area-bottom))] md:h-dvh">
        <div className="w-8 h-8 border-2 border-lavender border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <ChatView
      initialMessages={initialMessages}
      initialConversationId={isNew ? null : id}
      initialPersonaId={meta?.persona_id ?? null}
      initialPersonaEmoji={meta?.persona_emoji ?? null}
      initialInput={voiceQuery || undefined}
      onConversationCreated={handleConversationCreated}
      onBack={() => router.push("/chat")}
    />
  );
}
