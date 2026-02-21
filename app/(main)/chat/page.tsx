/**
 * [INPUT]: Depends on /api/chat, components/ui (MessageBubble, Avatar, Button)
 * [OUTPUT]: AI chat page with streaming responses and persona selection
 * [POS]: Chat tab — AI conversation with diary context awareness
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useRef, useEffect } from "react";
import { MessageBubble } from "@/components/ui";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  referencedDiaries?: { id: string; date: string }[];
}

interface Persona {
  id: string;
  name: string;
  emoji: string;
}

const QUICK_PROMPTS = [
  "最近心情怎么样？帮我分析一下",
  "我想聊聊最近发生的事",
  "帮我回顾一下这周的日记",
  "我需要一些鼓励",
];

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [activePersona, setActivePersona] = useState<Persona | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetch("/api/persona")
      .then((r) => r.json())
      .then((res) => {
        const list = res.data || [];
        setPersonas(list);
        if (list.length > 0) setActivePersona(list[0]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function send(text?: string) {
    const msg = (text || input).trim();
    if (!msg || streaming) return;

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: msg,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setStreaming(true);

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

      if (!res.ok || !res.body) throw new Error("Chat failed");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value);
        const lines = text.split("\n").filter((l) => l.startsWith("data: "));

        for (const line of lines) {
          try {
            const data = JSON.parse(line.slice(6));

            if (data.done) {
              if (data.conversationId) setConversationId(data.conversationId);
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
  }

  return (
    <div className="flex flex-col h-dvh">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 md:px-6 pt-[calc(var(--safe-area-top)+0.75rem)] md:pt-4 pb-3 bg-surface-raised/80 backdrop-blur-xl border-b border-surface-sunken">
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
        {/* Persona switcher */}
        <div className="flex gap-1">
          {personas.slice(0, 4).map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setActivePersona(p);
                setMessages([]);
                setConversationId(null);
              }}
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm transition ${
                activePersona?.id === p.id
                  ? "bg-lavender/20 ring-2 ring-lavender"
                  : "bg-surface-sunken"
              }`}
            >
              {p.emoji}
            </button>
          ))}
        </div>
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
              我读过你所有的日记
              <br />
              想聊点什么?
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
    </div>
  );
}
