/**
 * [INPUT]: Depends on React, Tailwind, mood-selector for mood data
 * [OUTPUT]: Exports DiaryCard component for diary list display
 * [POS]: Molecule for diary timeline, recent diaries on dashboard
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState } from "react";
import { MOODS, MoodKey } from "./mood-selector";

interface DiaryCardProps {
  id: string;
  content: string;
  mood?: MoodKey | null;
  writtenAt: string;
  wordCount?: number;
  isEmbedded?: boolean;
  onClick?: () => void;
}

export function DiaryCard({ id, content, mood, writtenAt, wordCount, isEmbedded, onClick }: DiaryCardProps) {
  const [embedded, setEmbedded] = useState(isEmbedded);
  const [retrying, setRetrying] = useState(false);

  const moodData = mood ? MOODS.find((m) => m.key === mood) : null;
  const date = new Date(writtenAt);
  const dateStr = `${date.getMonth() + 1}月${date.getDate()}日`;
  const timeStr = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

  async function handleRetry(e: React.MouseEvent) {
    e.stopPropagation();
    setRetrying(true);
    try {
      const res = await fetch(`/api/diary/${id}`, { method: "PATCH" });
      if (res.ok) setEmbedded(true);
    } catch {
      /* retry silently fails */
    } finally {
      setRetrying(false);
    }
  }

  return (
    <button
      onClick={onClick}
      className="w-full text-left bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] active:scale-[0.98] transition-all"
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-ink-tertiary">
          {dateStr} {timeStr}
        </span>
        {moodData && (
          <span
            className="text-xs px-2 py-0.5 rounded-full text-white"
            style={{ backgroundColor: moodData.color }}
          >
            {moodData.emoji} {moodData.label}
          </span>
        )}
      </div>
      <p
        className="text-sm text-ink line-clamp-3 leading-relaxed"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {content}
      </p>
      <div className="flex items-center gap-2 mt-2">
        {wordCount != null && (
          <span className="text-[10px] text-ink-tertiary">{wordCount} 字</span>
        )}
        {embedded != null && (
          embedded ? (
            <span className="text-[10px] text-ink-tertiary">AI 已记住</span>
          ) : (
            <span
              role="button"
              tabIndex={0}
              onClick={handleRetry}
              className="text-[10px] text-peach hover:underline cursor-pointer"
            >
              {retrying ? "记忆中..." : "AI 未记住 · 重试"}
            </span>
          )
        )}
      </div>
    </button>
  );
}
