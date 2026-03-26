/**
 * [INPUT]: Depends on /api/diary POST + PUT, /api/trial GET, components/ui (Textarea, MoodSelector), components/trial
 * [OUTPUT]: New diary entry creation page with auto-save to server
 * [POS]: Immersive diary writing screen with mood selection + auto-save (localStorage fallback + API debounced)
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Textarea, MoodSelector, MOODS } from "@/components/ui";
import type { MoodKey } from "@/components/ui";
import { notifyDiaryWritten, haptic } from "@/lib/native-bridge";
import { trackEvent } from "@/lib/analytics";
import { useKeyboardHeight } from "@/lib/use-keyboard-height";
import type { TrialStatus } from "@/lib/trial";
import TrialLimitModal from "@/components/trial/TrialLimitModal";

const DRAFT_KEY = "lingji:diary-draft";
const AUTO_SAVE_DELAY = 2000;

type SaveStatus = "idle" | "saving" | "saved" | "restored";

function formatTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function toDateTimeValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function NewDiaryPage() {
  const [content, setContent] = useState("");
  const [mood, setMood] = useState<MoodKey | null>(null);
  const [showMood, setShowMood] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState("");
  const [trialStatus, setTrialStatus] = useState<TrialStatus | null>(null);
  const [showTrialLimit, setShowTrialLimit] = useState(false);
  const [writtenDate, setWrittenDate] = useState<Date>(() => new Date());
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const diaryIdRef = useRef<string | null>(null);
  const lastSavedRef = useRef({ content: "", mood: null as MoodKey | null, writtenAt: "" });
  const isCreatingRef = useRef(false);
  const router = useRouter();
  const keyboardHeight = useKeyboardHeight();

  /* Persist to server: POST on first write, PUT on subsequent writes */
  const saveToServer = useCallback(async (text: string, currentMood: MoodKey | null, date: Date) => {
    const trimmed = text.trim();
    if (!trimmed) return false;
    const writtenAt = date.toISOString();
    if (trimmed === lastSavedRef.current.content && currentMood === lastSavedRef.current.mood && writtenAt === lastSavedRef.current.writtenAt) return true;

    setSaveStatus("saving");

    try {
      if (diaryIdRef.current) {
        const res = await fetch(`/api/diary/${diaryIdRef.current}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: trimmed, mood: currentMood, written_at: writtenAt }),
        });
        if (!res.ok) return false;
      } else {
        if (isCreatingRef.current) return false;
        isCreatingRef.current = true;
        try {
          const res = await fetch("/api/diary", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content: trimmed, mood: currentMood, written_at: writtenAt }),
          });
          if (res.status === 403) {
            const data = await res.json();
            if (data.code === "TRIAL_LIMIT") setShowTrialLimit(true);
            setSaveStatus("idle");
            return false;
          }
          if (!res.ok) { setSaveStatus("idle"); return false; }
          const { data } = await res.json();
          diaryIdRef.current = data.id;
          trackEvent("diary_create", { mood: currentMood, word_count: trimmed.length });
          notifyDiaryWritten(currentMood);
          haptic("success");
        } finally {
          isCreatingRef.current = false;
        }
      }

      lastSavedRef.current = { content: trimmed, mood: currentMood, writtenAt };
      localStorage.removeItem(DRAFT_KEY);
      setLastSavedAt(formatTime());
      setSaveStatus("saved");
      return true;
    } catch {
      setSaveStatus("idle");
      return false;
    }
  }, []);

  /* Restore draft on mount + fetch trial status */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft.content) {
          setContent(draft.content);
          setMood(draft.mood ?? null);
          if (draft.writtenDate) {
            const restored = new Date(draft.writtenDate);
            if (!isNaN(restored.getTime())) setWrittenDate(restored);
          }
          setSaveStatus("restored");
        }
      }
    } catch { /* corrupt draft */ }
    textareaRef.current?.focus();
    fetch("/api/trial").then(r => r.json()).then(setTrialStatus).catch(() => {});
  }, []);

  /* Auto-save: localStorage immediately as fallback, API debounced 2s */
  useEffect(() => {
    const trimmed = content.trim();
    if (!trimmed) {
      localStorage.removeItem(DRAFT_KEY);
      if (!diaryIdRef.current) setSaveStatus("idle");
      return;
    }

    const writtenAt = writtenDate.toISOString();
    if (trimmed === lastSavedRef.current.content && mood === lastSavedRef.current.mood && writtenAt === lastSavedRef.current.writtenAt) return;

    localStorage.setItem(DRAFT_KEY, JSON.stringify({ content, mood, writtenDate: writtenDate.toISOString() }));

    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveToServer(content, mood, writtenDate), AUTO_SAVE_DELAY);
    return () => clearTimeout(saveTimer.current);
  }, [content, mood, writtenDate, saveToServer]);

  /* Warn on browser/tab close if unsaved changes exist */
  useEffect(() => {
    const trimmed = content.trim();
    if (!trimmed) return;
    if (trimmed === lastSavedRef.current.content && mood === lastSavedRef.current.mood && writtenDate.toISOString() === lastSavedRef.current.writtenAt) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [content, mood, writtenDate]);

  /* Flush pending save then navigate back */
  async function handleBack() {
    clearTimeout(saveTimer.current);
    const trimmed = content.trim();
    const hasUnsaved = trimmed && (trimmed !== lastSavedRef.current.content || mood !== lastSavedRef.current.mood || writtenDate.toISOString() !== lastSavedRef.current.writtenAt);
    if (hasUnsaved && !isCreatingRef.current) {
      await saveToServer(content, mood, writtenDate);
    }
    router.back();
  }

  const today = new Date();
  const isBackdated = !isSameDay(writtenDate, today);
  const weekDay = ["日", "一", "二", "三", "四", "五", "六"][writtenDate.getDay()];
  const timeStr = `${String(writtenDate.getHours()).padStart(2, "0")}:${String(writtenDate.getMinutes()).padStart(2, "0")}`;
  const dateLabel = isBackdated
    ? `补记 · ${writtenDate.getMonth() + 1}月${writtenDate.getDate()}日 ${timeStr}`
    : `今天 ${timeStr} 周${weekDay}`;

  return (
    <div className="min-h-dvh flex flex-col bg-cream">
      {/* Top Bar */}
      <div className="sticky top-0 z-10 bg-cream">
        <div className="flex items-center justify-between px-4 md:px-6 pt-[calc(var(--safe-area-top)+0.75rem)] md:pt-4 pb-2">
          <button
            onClick={handleBack}
            className="text-ink-secondary text-sm active:opacity-60 transition"
          >
            ← 返回
          </button>
          <label className={`relative flex items-center gap-1 text-xs cursor-pointer transition ${isBackdated ? "text-lavender font-medium" : "text-ink-tertiary"}`}>
            <span>{dateLabel}</span>
            <span className="text-[10px]">▾</span>
            <input
              type="datetime-local"
              value={toDateTimeValue(writtenDate)}
              max={toDateTimeValue(today)}
              onChange={(e) => {
                if (!e.target.value) return;
                setWrittenDate(new Date(e.target.value));
              }}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </label>
          <span className="w-10" />
        </div>

        {/* Auto-save status banner */}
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
      <div className="flex-1 px-4 md:px-6 py-4" style={{ paddingBottom: keyboardHeight || undefined }}>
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
