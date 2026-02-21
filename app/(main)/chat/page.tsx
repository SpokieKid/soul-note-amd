/**
 * [INPUT]: Depends on /api/chat/conversations
 * [OUTPUT]: Conversation list page with history and new chat action
 * [POS]: Chat tab — shows all past conversations, entry to new/resume chat
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Conversation {
  id: string;
  title: string;
  persona_emoji: string;
  persona_name: string;
  last_message: string;
  last_message_at: string;
  message_count: number;
}

function relativeDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) return "刚刚";
  if (diffMin < 60) return `${diffMin}分钟前`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}小时前`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "昨天";
  if (diffDays < 7) return `${diffDays}天前`;

  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export default function ChatListPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/conversations");
      const json = await res.json();
      setConversations(json.data || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  async function deleteConversation(id: string) {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    try {
      await fetch(`/api/chat/conversations/${id}`, { method: "DELETE" });
    } catch {
      // Refetch on failure to restore state
      fetchConversations();
    }
  }

  return (
    <div className="px-4 md:px-6 pt-[calc(var(--safe-area-top)+1rem)] md:pt-8">
      <div className="flex items-center justify-between mb-6">
        <h1
          className="text-2xl font-bold"
          style={{ fontFamily: "var(--font-display)" }}
        >
          我的对话
        </h1>
        <Link
          href="/chat/new"
          className="w-10 h-10 bg-lavender text-white rounded-full flex items-center justify-center text-xl shadow-[var(--shadow-md)] active:scale-95 transition"
        >
          +
        </Link>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-6 h-6 border-2 border-lavender border-t-transparent rounded-full animate-spin" />
        </div>
      ) : conversations.length === 0 ? (
        <div className="text-center py-20">
          <div className="text-5xl mb-4">✨</div>
          <p className="text-ink-secondary mb-1">还没有对话</p>
          <p className="text-sm text-ink-tertiary">
            开始一段新对话，小灵会基于你的日记与你聊天
          </p>
          <Link
            href="/chat/new"
            className="inline-block mt-4 px-6 py-2.5 bg-lavender text-white rounded-[var(--radius-lg)] text-sm font-medium active:scale-95 transition"
          >
            开始新对话
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-2 pb-4">
          {conversations.map((conv) => (
            <ConversationItem
              key={conv.id}
              conversation={conv}
              onClick={() => router.push(`/chat/${conv.id}`)}
              onDelete={() => deleteConversation(conv.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

interface ConversationItemProps {
  conversation: Conversation;
  onClick: () => void;
  onDelete: () => void;
}

function ConversationItem({ conversation, onClick, onDelete }: ConversationItemProps) {
  const [swipeX, setSwipeX] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const touchStart = useRef<{ x: number; y: number; locked: boolean | null }>({ x: 0, y: 0, locked: null });

  function handleTouchStart(e: React.TouchEvent) {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, locked: null };
    setConfirming(false);
  }

  function handleTouchMove(e: React.TouchEvent) {
    const deltaX = e.touches[0].clientX - touchStart.current.x;
    const deltaY = e.touches[0].clientY - touchStart.current.y;

    // Lock direction after first 10px of movement
    if (touchStart.current.locked === null && (Math.abs(deltaX) > 10 || Math.abs(deltaY) > 10)) {
      touchStart.current.locked = Math.abs(deltaX) > Math.abs(deltaY) * 2;
    }

    if (!touchStart.current.locked) return;

    // Only allow left swipe
    const clamped = Math.min(0, Math.max(-80, deltaX));
    setSwipeX(clamped);
  }

  function handleTouchEnd() {
    if (swipeX < -40) {
      setSwipeX(-80);
    } else {
      setSwipeX(0);
    }
    touchStart.current.locked = null;
  }

  function handleDelete(e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirming) {
      setConfirming(true);
      return;
    }
    onDelete();
  }

  function resetSwipe() {
    setSwipeX(0);
    setConfirming(false);
  }

  return (
    <div className="relative overflow-hidden rounded-[var(--radius-xl)]">
      {/* Delete zone behind */}
      <div className="absolute inset-y-0 right-0 w-20 bg-mood-angry flex items-center justify-center">
        <button
          onClick={handleDelete}
          className="text-white text-xs font-medium w-full h-full flex items-center justify-center"
        >
          {confirming ? "确认" : "删除"}
        </button>
      </div>

      {/* Card */}
      <button
        onClick={() => { if (swipeX === 0) onClick(); else resetSwipe(); }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative w-full text-left bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)] active:scale-[0.98] transition-transform group"
        style={{ transform: `translateX(${swipeX}px)`, transition: swipeX === 0 ? "transform 0.2s ease" : "none" }}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-lavender-light to-peach-light flex items-center justify-center text-lg shrink-0">
            {conversation.persona_emoji}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium truncate">{conversation.title}</p>
              <span className="text-[10px] text-ink-tertiary shrink-0">
                {relativeDate(conversation.last_message_at)}
              </span>
            </div>
            <p className="text-xs text-ink-tertiary mt-1 line-clamp-1">
              {conversation.last_message}
            </p>
            <div className="flex items-center gap-2 mt-1.5">
              <span className="text-[10px] text-ink-tertiary">
                {conversation.persona_name}
              </span>
              <span className="text-[10px] text-ink-tertiary">
                {conversation.message_count} 条消息
              </span>
            </div>
          </div>

          {/* Desktop delete — hover only */}
          <button
            onClick={handleDelete}
            className="hidden md:flex opacity-0 group-hover:opacity-100 w-7 h-7 items-center justify-center text-ink-tertiary hover:text-mood-angry rounded-full hover:bg-mood-angry/10 transition shrink-0"
          >
            ×
          </button>
        </div>
      </button>
    </div>
  );
}
