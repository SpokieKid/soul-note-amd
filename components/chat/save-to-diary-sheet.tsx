/**
 * [INPUT]: Depends on components/ui (Button, Textarea, MoodSelector), /api/diary, lib/native-bridge
 * [OUTPUT]: Exports SaveToDiarySheet — bottom sheet for reviewing + saving AI-summarized diary
 * [POS]: Sub-component of ChatView, bridges chat → diary creation
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState } from "react";
import { Button, Textarea, MoodSelector } from "@/components/ui";
import type { MoodKey } from "@/components/ui";
import { haptic } from "@/lib/native-bridge";
import { trackEvent } from "@/lib/analytics";

type SheetStatus = "idle" | "saving" | "saved" | "error";

interface SaveToDiarySheetProps {
  summary: string;
  suggestedMood: MoodKey | null;
  conversationId: string;
  onSaved: () => void;
  onClose: () => void;
}

export function SaveToDiarySheet({
  summary,
  suggestedMood,
  conversationId,
  onSaved,
  onClose,
}: SaveToDiarySheetProps) {
  const [content, setContent] = useState(summary);
  const [mood, setMood] = useState<MoodKey | null>(suggestedMood);
  const [status, setStatus] = useState<SheetStatus>("idle");

  async function handleSave() {
    if (!content.trim()) return;
    setStatus("saving");

    try {
      const res = await fetch("/api/diary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: content.trim(),
          mood,
          source: "chat",
          source_conversation_id: conversationId,
        }),
      });

      if (!res.ok) throw new Error("Save failed");

      setStatus("saved");
      trackEvent("diary_from_chat", { mood, word_count: content.trim().length });
      haptic("success");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60"
        onClick={status === "saving" ? undefined : onClose}
      />

      {/* Bottom sheet */}
      <div className="mt-auto relative z-10 bg-cream rounded-t-[var(--radius-xl)] pt-5 pb-[calc(var(--safe-area-bottom)+1.5rem)] md:pb-6 max-h-[85dvh] flex flex-col">
        <div className="px-5 flex-1 overflow-y-auto">
          {/* Title */}
          <div className="flex items-center justify-between mb-4">
            <h3
              className="text-base font-medium"
              style={{ fontFamily: "var(--font-display)" }}
            >
              保存为日记
            </h3>
            <span className="text-xs text-ink-tertiary">{content.trim().length} 字</span>
          </div>

          {/* Editable content */}
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="text-sm min-h-[30vh] mb-4"
            placeholder="写下你的感受..."
            autoFocus
          />

          {/* Mood selector */}
          <div className="mb-5">
            <p className="text-sm text-ink-secondary mb-2">心情</p>
            <MoodSelector value={mood} onChange={setMood} size="sm" />
          </div>
        </div>

        {/* Actions */}
        <div className="px-5">
          {status === "idle" && (
            <>
              <Button size="full" onClick={handleSave} disabled={!content.trim()}>
                保存为日记
              </Button>
              <button
                onClick={onClose}
                className="w-full text-center text-sm text-ink-tertiary mt-3 py-2 active:opacity-60 transition"
              >
                取消
              </button>
            </>
          )}
          {status === "saving" && (
            <div className="flex items-center justify-center gap-2 py-3">
              <div className="w-5 h-5 border-2 border-peach border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-ink-secondary">保存中...</span>
            </div>
          )}
          {status === "saved" && (
            <div className="space-y-3">
              <div className="bg-mint/10 text-mint rounded-[var(--radius-lg)] px-4 py-3 text-sm text-center">
                已保存到日记
              </div>
              <Button size="full" variant="secondary" onClick={onSaved}>
                完成
              </Button>
            </div>
          )}
          {status === "error" && (
            <div className="space-y-3">
              <div className="bg-mood-angry/10 text-mood-angry rounded-[var(--radius-lg)] px-4 py-3 text-sm text-center">
                保存失败，请重试
              </div>
              <Button size="full" onClick={handleSave}>
                重试
              </Button>
              <button
                onClick={onClose}
                className="w-full text-center text-sm text-ink-tertiary mt-1 py-2 active:opacity-60 transition"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
