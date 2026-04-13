/**
 * [INPUT]: Depends on /api/chat/conversations/[id]/messages, components/chat/ChatView, lib/cache
 * [OUTPUT]: Chat detail page — new conversation or resume existing
 * [POS]: Chat view wrapper, handles message loading and URL replacement
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useRouter, useParams } from "next/navigation";
import { ChatView } from "@/components/chat";
import type { ChatMessage } from "@/components/chat";
import { useCachedFetch } from "@/lib/cache";

interface ConversationMeta {
  id: string;
  title: string;
  persona_id: string | null;
  persona_emoji: string;
  persona_name: string;
}

interface ConversationData {
  conversation: ConversationMeta;
  messages: ChatMessage[];
}

export default function ChatDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const isNew = id === "new";

  const { data, loading } = useCachedFetch<ConversationData>(
    `/api/chat/conversations/${id}/messages`,
    async () => {
      const res = await fetch(`/api/chat/conversations/${id}/messages`);
      if (!res.ok) throw new Error("not found");
      const json = await res.json();
      return {
        conversation: json.data.conversation,
        messages: (json.data.messages || []).map((m: { id: string; role: "user" | "assistant"; content: string; referencedDiaries?: { id: string; date: string }[] }) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          referencedDiaries: m.referencedDiaries,
        })),
      };
    },
    { skip: isNew },
  );

  function handleConversationCreated(newId: string) {
    window.history.replaceState(null, "", `/chat/${newId}`);
  }

  if (!isNew && loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100dvh-4rem-var(--safe-area-bottom))] md:h-dvh">
        <div className="w-8 h-8 border-2 border-lavender border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isNew && !data) {
    router.replace("/chat");
    return null;
  }

  return (
    <ChatView
      initialMessages={data?.messages ?? []}
      initialConversationId={isNew ? null : id}
      initialPersonaId={data?.conversation.persona_id ?? null}
      initialPersonaEmoji={data?.conversation.persona_emoji ?? null}
      onConversationCreated={handleConversationCreated}
      onBack={() => router.push("/chat")}
    />
  );
}
