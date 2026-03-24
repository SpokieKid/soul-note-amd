/**
 * [INPUT]: Depends on /api/chat, /api/persona, /api/trial, /api/diary/from-chat,
 *          components/ui (MessageBubble), components/trial,
 *          components/chat/save-to-diary-sheet, components/chat/persona-creator-sheet
 * [OUTPUT]: Exports ChatView — reusable chat UI with streaming, personas, RAG + trial limits + save-to-diary + custom personas
 * [POS]: Core chat component shared by /chat/new and /chat/[id]
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { MessageBubble } from "@/components/ui";
import type { MoodKey } from "@/components/ui";
import { trackEvent } from "@/lib/analytics";
import type { TrialStatus } from "@/lib/trial";
import TrialLimitModal from "@/components/trial/TrialLimitModal";
import { SaveToDiarySheet } from "./save-to-diary-sheet";
import { PersonaCreatorSheet } from "./persona-creator-sheet";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  referencedDiaries?: { id: string; date: string }[];
}

interface Persona {
  id: string;
  name: string;
  emoji: string;
  is_preset: boolean;
}

interface ChatViewProps {
  initialMessages?: ChatMessage[];
  initialConversationId?: string | null;
  initialPersonaId?: string | null;
  initialPersonaEmoji?: string | null;
  onConversationCreated?: (id: string) => void;
  onBack?: () => void;
}

const QUICK_PROMPTS = [
  "最近心情怎么样？帮我分析一下",
  "我想聊聊最近发生的事",
  "帮我回顾一下这周的日记",
  "我需要一些鼓励",
];

export function ChatView({
  initialMessages = [],
  initialConversationId = null,
  initialPersonaId = null,
  initialPersonaEmoji = null,
  onConversationCreated,
  onBack,
}: ChatViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(initialConversationId);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [activePersona, setActivePersona] = useState<Persona | null>(null);
  const [trialStatus, setTrialStatus] = useState<TrialStatus | null>(null);
  const [showTrialLimit, setShowTrialLimit] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [saveDiary, setSaveDiary] = useState<{ summary: string; mood: MoodKey | null } | null>(null);
  const [showCreator, setShowCreator] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Frozen at mount — survives URL changes without re-triggering header shift
  const [isResumed] = useState(!!initialConversationId);

  useEffect(() => {
    fetch("/api/persona")
      .then((r) => r.json())
      .then((res) => {
        const list: Persona[] = res.data || [];
        setPersonas(list);

        // For resumed conversations: match persona by ID or use initial emoji
        if (initialPersonaId) {
          const match = list.find((p) => p.id === initialPersonaId);
          if (match) {
            setActivePersona(match);
            return;
          }
        }

        // If we have an emoji from the conversation but no persona match
        if (initialPersonaEmoji) {
          const match = list.find((p) => p.emoji === initialPersonaEmoji);
          if (match) {
            setActivePersona(match);
            return;
          }
        }

        // Default: prefer 小灵, fallback to first
        if (list.length > 0) {
          setActivePersona(list.find((p) => p.name === "小灵") || list[0]);
        }
      })
      .catch(() => {});

    fetch("/api/trial").then(r => r.json()).then(setTrialStatus).catch(() => {});
  }, [initialPersonaId, initialPersonaEmoji]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  // Auto-resize textarea to fit content
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [input]);

  const send = useCallback(async (text?: string) => {
    const msg = (text || input).trim();
    if (!msg || streaming) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: msg,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setStreaming(true);
    trackEvent("chat_message", { persona_id: activePersona?.id });

    const assistantId = crypto.randomUUID();
    setMessages((prev) => [
      ...prev,
      { id: assistantId, role: "assistant", content: "" },
    ]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: msg,
          conversationId,
          personaId: activePersona?.id,
        }),
      });

      if (res.status === 403) {
        try {
          const data = await res.json();
          if (data.code === "TRIAL_LIMIT") {
            setMessages((prev) => prev.filter((m) => m.id !== assistantId));
            setShowTrialLimit(true);
            return;
          }
        } catch { /* fall through */ }
      }

      if (!res.ok || !res.body) throw new Error("Chat failed");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n").filter((l) => l.startsWith("data: "));

        for (const line of lines) {
          try {
            const data = JSON.parse(line.slice(6));

            if (data.done) {
              if (data.conversationId) {
                const isNewConversation = !conversationId;
                setConversationId(data.conversationId);
                if (isNewConversation) onConversationCreated?.(data.conversationId);
              }
              if (data.referencedDiaries?.length) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId
                      ? { ...m, referencedDiaries: data.referencedDiaries }
                      : m
                  )
                );
              }
            } else if (data.content) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: m.content + data.content }
                    : m
                )
              );
            }
          } catch {
            // Skip malformed
          }
        }
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? { ...m, content: "抱歉，出了点问题，请稍后再试" }
            : m
        )
      );
    } finally {
      setStreaming(false);
    }
  }, [input, streaming, conversationId, activePersona?.id, onConversationCreated]);

  const handleSaveToDiary = useCallback(async () => {
    if (!conversationId || summarizing) return;

    // Check trial diary limit before AI call
    if (trialStatus && trialStatus.plan === "trial" && trialStatus.diariesUsed >= trialStatus.diariesLimit) {
      setShowTrialLimit(true);
      return;
    }

    setSummarizing(true);
    try {
      const res = await fetch("/api/diary/from-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId }),
      });

      if (res.status === 403) {
        setShowTrialLimit(true);
        return;
      }

      if (!res.ok) throw new Error("Summarization failed");

      const { data } = await res.json();
      setSaveDiary({ summary: data.summary, mood: data.suggestedMood });
    } catch {
      // Brief visual feedback — button returns to normal
    } finally {
      setSummarizing(false);
    }
  }, [conversationId, summarizing, trialStatus]);

  // Switcher: 5 core presets + user's custom personas
  const CORE_PERSONAS = ["小灵", "温柔男友", "毒舌闺蜜", "心理咨询师", "暖心猫咪"];
  const corePersonas = CORE_PERSONAS
    .map((name) => personas.find((p) => p.name === name))
    .filter((p): p is Persona => p !== undefined);
  const customPersonas = personas.filter((p) => !p.is_preset);
  const switcherPersonas = [...corePersonas, ...customPersonas];

  const isXiaoLing = activePersona?.name === "小灵";

  return (
    <div className="flex flex-col h-dvh">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 md:px-6 pt-[calc(var(--safe-area-top)+0.75rem)] md:pt-4 pb-3 bg-surface-raised/80 backdrop-blur-xl border-b border-surface-sunken">
        {onBack && (
          <button
            onClick={onBack}
            className="text-ink-secondary text-sm active:opacity-60 transition shrink-0"
          >
            ← 返回
          </button>
        )}
        {activePersona && (
          <>
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-lavender-light to-peach-light flex items-center justify-center text-lg">
              {activePersona.emoji}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                {activePersona.name}
              </p>
              <p className="text-[10px] text-ink-tertiary">
                基于你的日记对话
              </p>
            </div>
          </>
        )}
        {/* Save to diary — smoothly appears when conversation has content */}
        <div
          className={`transition-all duration-300 ease-out overflow-hidden shrink-0 ${
            messages.length >= 2 && !streaming && conversationId
              ? "opacity-100 max-w-[8rem]"
              : "opacity-0 max-w-0"
          }`}
        >
          <button
            onClick={handleSaveToDiary}
            disabled={summarizing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-lavender/10 text-lavender whitespace-nowrap active:scale-95 transition-transform disabled:opacity-50"
          >
            {summarizing ? (
              <div className="w-3.5 h-3.5 border-2 border-lavender border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <span>📝</span>
                <span>记为日记</span>
              </>
            )}
          </button>
        </div>
        {/* Persona switcher — smoothly collapses once conversation starts */}
        {!isResumed && (
          <div
            className={`flex gap-1 scrollbar-hide transition-all duration-300 ease-out ${
              conversationId
                ? "opacity-0 max-w-0 overflow-hidden"
                : "opacity-100 max-w-[260px] overflow-x-auto"
            }`}
          >
            {switcherPersonas.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setActivePersona(p);
                  setMessages([]);
                  setConversationId(null);
                }}
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 transition ${
                  activePersona?.id === p.id
                    ? "bg-lavender/20 ring-2 ring-lavender"
                    : "bg-surface-sunken"
                }`}
              >
                {p.emoji}
              </button>
            ))}
            {/* Create custom persona */}
            <button
              onClick={() => setShowCreator(true)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 bg-surface-sunken text-ink-tertiary hover:text-lavender hover:bg-lavender/10 transition"
            >
              +
            </button>
          </div>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 md:px-6 py-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-6">
            <div className="text-5xl">{activePersona?.emoji || "✨"}</div>
            <p
              className="text-ink-secondary text-center"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {isXiaoLing ? (
                <>
                  嗨～我是小灵，你的灵魂日记守护精灵
                  <br />
                  你写下的每一段心事，我都记在心里
                  <br />
                  想和我聊聊吗？
                </>
              ) : (
                <>
                  我读过你所有的日记
                  <br />
                  想聊点什么?
                </>
              )}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => send(prompt)}
                  className="px-3 py-2 bg-surface-raised rounded-[var(--radius-lg)] text-xs text-ink-secondary shadow-[var(--shadow-sm)] active:scale-95 transition"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                role={msg.role}
                content={msg.content || "..."}
                personaEmoji={activePersona?.emoji}
                referencedDiaries={msg.referencedDiaries}
              />
            ))}
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-surface-sunken bg-surface-raised px-4 md:px-6 py-3 pb-[calc(var(--safe-area-bottom)+0.75rem)] md:pb-4">
        {trialStatus?.plan === "trial" && trialStatus.chatsLimit - trialStatus.chatsUsed <= 5 && (
          <p className="text-[10px] text-peach text-center mb-1.5">
            还剩 {trialStatus.chatsLimit - trialStatus.chatsUsed} 次和小灵对话
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="说点什么..."
            rows={1}
            className="flex-1 px-4 py-2.5 bg-surface-sunken rounded-[var(--radius-xl)] text-sm text-ink placeholder:text-ink-tertiary outline-none resize-none max-h-32 overflow-y-auto"
          />
          <button
            onClick={() => send()}
            disabled={!input.trim() || streaming}
            className="w-10 h-10 bg-lavender text-white rounded-full flex items-center justify-center text-lg shrink-0 active:scale-90 transition disabled:opacity-50"
          >
            ↑
          </button>
        </div>
      </div>

      {showTrialLimit && (
        <TrialLimitModal
          type="chat"
          status={trialStatus ?? undefined}
          onClose={() => setShowTrialLimit(false)}
        />
      )}

      {saveDiary && conversationId && (
        <SaveToDiarySheet
          summary={saveDiary.summary}
          suggestedMood={saveDiary.mood}
          conversationId={conversationId}
          onSaved={() => setSaveDiary(null)}
          onClose={() => setSaveDiary(null)}
        />
      )}

      {showCreator && (
        <PersonaCreatorSheet
          onCreated={(p) => {
            const newPersona: Persona = { ...p, is_preset: false };
            setPersonas((prev) => [...prev, newPersona]);
            setActivePersona(newPersona);
            setMessages([]);
            setConversationId(null);
            setShowCreator(false);
          }}
          onClose={() => setShowCreator(false)}
        />
      )}
    </div>
  );
}
