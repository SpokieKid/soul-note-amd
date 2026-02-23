/**
 * [INPUT]: Depends on /api/diary POST, /api/trial GET, components/ui (Textarea, MoodSelector, Button), components/trial
 * [OUTPUT]: New diary entry creation page with trial limit handling
 * [POS]: Immersive diary writing screen with mood selection + localStorage draft persistence
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Textarea, MoodSelector, Button, MOODS } from "@/components/ui";
import type { MoodKey } from "@/components/ui";
import { notifyDiaryWritten, haptic } from "@/lib/native-bridge";
import { trackEvent } from "@/lib/analytics";
import type { TrialStatus } from "@/lib/trial";
import TrialLimitModal from "@/components/trial/TrialLimitModal";

const DRAFT_KEY = "lingji:diary-draft";

type SaveStatus = "idle" | "saving" | "saved" | "restored";

export default function NewDiaryPage() {
  const [content, setContent] = useState("");
  const [mood, setMood] = useState<MoodKey | null>(null);
  const [showMood, setShowMood] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string>("");
  const [trialStatus, setTrialStatus] = useState<TrialStatus | null>(null);
  const [showTrialLimit, setShowTrialLimit] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const router = useRouter();

  /* Restore draft on mount + fetch trial status */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft.content) {
          setContent(draft.content);
          setMood(draft.mood ?? null);
          setSaveStatus("restored");
        }
      }
    } catch { /* corrupt draft, ignore */ }
    textareaRef.current?.focus();

    fetch("/api/trial").then(r => r.json()).then(setTrialStatus).catch(() => {});
  }, []);

  /* Auto-save draft to localStorage (debounced 500ms) */
  useEffect(() => {
    if (!content.trim()) {
      localStorage.removeItem(DRAFT_KEY);
      setSaveStatus("idle");
      return;
    }
    setSaveStatus("saving");
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ content, mood }));
      const now = new Date();
      setLastSavedAt(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);
      setSaveStatus("saved");
    }, 500);
    return () => clearTimeout(saveTimer.current);
  }, [content, mood]);

  /* Warn on tab/browser close when content exists */
  useEffect(() => {
    if (!content.trim()) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [content]);

  const now = new Date();
  const dateStr = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`;
  const weekDay = ["日", "一", "二", "三", "四", "五", "六"][now.getDay()];

  async function save() {
    if (!content.trim()) return;
    setSaving(true);

    try {
      const res = await fetch("/api/diary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: content.trim(),
          mood,
        }),
      });

      if (res.ok) {
        localStorage.removeItem(DRAFT_KEY);
        trackEvent("diary_create", { mood, word_count: content.trim().length });
        notifyDiaryWritten(mood);
        haptic("success");
        router.push("/diary");
        router.refresh();
      } else if (res.status === 403) {
        const data = await res.json();
        if (data.code === "TRIAL_LIMIT") {
          setShowTrialLimit(true);
        }
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col bg-cream">
      {/* Top Bar */}
      <div className="sticky top-0 z-10 bg-cream">
        <div className="flex items-center justify-between px-4 md:px-6 pt-[calc(var(--safe-area-top)+0.75rem)] md:pt-4 pb-2">
          <button
            onClick={() => router.back()}
            className="text-ink-secondary text-sm active:opacity-60 transition"
          >
            取消
          </button>
          <span className="text-xs text-ink-tertiary">
            {dateStr} 周{weekDay}
          </span>
          <Button
            size="sm"
            onClick={save}
            disabled={!content.trim() || saving}
          >
            {saving ? "保存中..." : "保存"}
          </Button>
        </div>

        {/* Persistent auto-save status banner */}
        <div className="flex items-center justify-center gap-1.5 py-1.5 text-xs">
          {saveStatus === "idle" && (
            <span className="text-ink-tertiary">随时记录，自动保存</span>
          )}
          {saveStatus === "saving" && (
            <span className="text-ink-tertiary">保存中...</span>
          )}
          {saveStatus === "saved" && (
            <span className="text-mint transition-opacity duration-300">
              已自动保存 {lastSavedAt}
            </span>
          )}
          {saveStatus === "restored" && (
            <span className="text-mint transition-opacity duration-300">
              草稿已恢复
            </span>
          )}
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 px-4 md:px-6 py-4">
        <Textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="今天想记录什么..."
          className="text-lg min-h-[60vh]"
        />
      </div>

      {/* Bottom Toolbar */}
      <div className="border-t border-surface-sunken bg-surface-raised px-4 py-3 pb-[calc(var(--safe-area-bottom)+0.75rem)]">
        {showMood ? (
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-ink-secondary">选择心情</span>
              <button
                onClick={() => setShowMood(false)}
                className="text-xs text-ink-tertiary"
              >
                收起
              </button>
            </div>
            <MoodSelector value={mood} onChange={setMood} size="sm" />
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowMood(true)}
              className="flex items-center gap-1.5 text-sm text-ink-secondary active:opacity-60 transition"
            >
              {mood ? (
                <span className="text-lg">
                  {MOODS.find((m) => m.key === mood)?.emoji}
                </span>
              ) : (
                <span>😊</span>
              )}
              <span>心情</span>
            </button>
            <span className="text-xs text-ink-tertiary ml-auto flex gap-2">
              {trialStatus?.plan === "trial" && trialStatus.diariesLimit - trialStatus.diariesUsed <= 3 && (
                <span className="text-peach">
                  还剩 {trialStatus.diariesLimit - trialStatus.diariesUsed} 篇
                </span>
              )}
              <span>{content.length} 字</span>
            </span>
          </div>
        )}
      </div>

      {showTrialLimit && (
        <TrialLimitModal
          type="diary"
          status={trialStatus ?? undefined}
          onClose={() => setShowTrialLimit(false)}
        />
      )}
    </div>
  );
}
