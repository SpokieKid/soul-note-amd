/**
 * [INPUT]: Depends on /api/diary/[id], components/ui (Button, Textarea, MoodSelector),
 *          components/cards/diary-share-card, lib/card-generator, lib/share, lib/native-bridge,
 *          lib/use-keyboard-height
 * [OUTPUT]: Diary detail page with view + auto-save edit + delete + share
 * [POS]: Single diary entry screen — read mode with edit toggle, edit mode mirrors diary/new UX
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { Textarea, MoodSelector, Button, MOODS } from "@/components/ui";
import type { MoodKey } from "@/components/ui";
import { DiaryShareCard } from "@/components/cards/diary-share-card";
import type { CardTheme } from "@/components/cards/diary-share-card";
import { generateDiaryCaption } from "@/lib/share";
import { captureCardAsDataUrl } from "@/lib/card-generator";
import { isNativeApp, shareCardNative, haptic } from "@/lib/native-bridge";
import { trackEvent } from "@/lib/analytics";
import { useKeyboardHeight } from "@/lib/use-keyboard-height";

interface DiaryEntry {
  id: string;
  content: string;
  mood: MoodKey | null;
  word_count: number;
  tags: string[];
  written_at: string;
  created_at: string;
}

type ShareStatus = "idle" | "saving" | "saved" | "error";
type SaveStatus = "idle" | "saving" | "saved";

const AUTO_SAVE_DELAY = 2000;

function formatTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function toDateTimeValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function DiaryDetailPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [entry, setEntry] = useState<DiaryEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState("");
  const [mood, setMood] = useState<MoodKey | null>(null);
  const [showMood, setShowMood] = useState(false);
  const [writtenDate, setWrittenDate] = useState<Date>(new Date());
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  /* Share state */
  const [showShare, setShowShare] = useState(false);
  const [shareTheme, setShareTheme] = useState<CardTheme>("light");
  const [shareStatus, setShareStatus] = useState<ShareStatus>("idle");
  const cardRef = useRef<HTMLDivElement>(null);
  const keyboardHeight = useKeyboardHeight();

  /* Auto-save refs */
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastSavedRef = useRef({ content: "", mood: null as MoodKey | null, writtenAt: "" });

  /* Persist edit to server via PUT */
  const saveToServer = useCallback(async (text: string, currentMood: MoodKey | null, date: Date) => {
    const trimmed = text.trim();
    if (!trimmed) return false;
    const writtenAt = date.toISOString();
    if (trimmed === lastSavedRef.current.content && currentMood === lastSavedRef.current.mood && writtenAt === lastSavedRef.current.writtenAt) return true;

    setSaveStatus("saving");

    try {
      const res = await fetch(`/api/diary/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed, mood: currentMood, written_at: writtenAt }),
      });
      if (!res.ok) { setSaveStatus("idle"); return false; }

      const json = await res.json();
      setEntry(json.data);
      lastSavedRef.current = { content: trimmed, mood: currentMood, writtenAt };
      setLastSavedAt(formatTime());
      setSaveStatus("saved");
      return true;
    } catch {
      setSaveStatus("idle");
      return false;
    }
  }, [id]);

  const fetchEntry = useCallback(async () => {
    try {
      const res = await fetch(`/api/diary/${id}`);
      if (!res.ok) {
        router.replace("/diary");
        return;
      }
      const json = await res.json();
      setEntry(json.data);
      setContent(json.data.content);
      setMood(json.data.mood);
      setWrittenDate(new Date(json.data.written_at));
    } catch {
      router.replace("/diary");
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    fetchEntry().then(() => trackEvent("diary_view"));
  }, [fetchEntry]);

  /* Auto-save: debounced 2s PUT when content, mood, or date changes in edit mode */
  useEffect(() => {
    if (!editing) return;
    const trimmed = content.trim();
    if (!trimmed) return;
    const writtenAt = writtenDate.toISOString();
    if (trimmed === lastSavedRef.current.content && mood === lastSavedRef.current.mood && writtenAt === lastSavedRef.current.writtenAt) return;

    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveToServer(content, mood, writtenDate), AUTO_SAVE_DELAY);
    return () => clearTimeout(saveTimer.current);
  }, [editing, content, mood, writtenDate, saveToServer]);

  /* Warn on browser/tab close when editing with unsaved changes */
  useEffect(() => {
    if (!editing) return;
    const trimmed = content.trim();
    if (trimmed === lastSavedRef.current.content && mood === lastSavedRef.current.mood && writtenDate.toISOString() === lastSavedRef.current.writtenAt) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [editing, content, mood, writtenDate]);

  function enterEditMode() {
    lastSavedRef.current = { content: content.trim(), mood, writtenAt: writtenDate.toISOString() };
    setSaveStatus("idle");
    setEditing(true);
  }

  async function handleDone() {
    clearTimeout(saveTimer.current);
    const trimmed = content.trim();
    const writtenAt = writtenDate.toISOString();
    if (trimmed !== lastSavedRef.current.content || mood !== lastSavedRef.current.mood || writtenAt !== lastSavedRef.current.writtenAt) {
      await saveToServer(content, mood, writtenDate);
    }
    setEditing(false);
    setShowMood(false);
    setSaveStatus("idle");
  }

  async function handleBack() {
    if (editing) {
      clearTimeout(saveTimer.current);
      const trimmed = content.trim();
      const writtenAt = writtenDate.toISOString();
      if (trimmed !== lastSavedRef.current.content || mood !== lastSavedRef.current.mood || writtenAt !== lastSavedRef.current.writtenAt) {
        await saveToServer(content, mood, writtenDate);
      }
    }
    router.back();
  }

  async function remove() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/diary/${id}`, { method: "DELETE" });
      if (res.ok) {
        router.replace("/diary");
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  function openShare() {
    setShowShare(true);
    setShareStatus("idle");
  }

  function closeShare() {
    setShowShare(false);
    setShareStatus("idle");
  }

  async function handleShare() {
    if (!cardRef.current || !entry) return;
    setShareStatus("saving");

    const date = new Date(entry.written_at);
    const dateStr = `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
    const moodLabel = entry.mood
      ? MOODS.find((m) => m.key === entry.mood)?.label
      : undefined;
    const caption = generateDiaryCaption(dateStr, moodLabel);
    const filename = `lingji-diary-${id}.png`;

    try {
      const dataUrl = await captureCardAsDataUrl(cardRef.current);

      /* Native iOS app: send to native share sheet via bridge */
      if (isNativeApp()) {
        shareCardNative(dataUrl, caption);
        haptic("success");
        closeShare();
        return;
      }

      /* PWA / Web: convert to blob, invoke system share sheet or download */
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], filename, { type: "image/png" });

      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }

      /* Copy caption (non-fatal) */
      try { await navigator.clipboard.writeText(caption); } catch { /* ok */ }

      setShareStatus("saved");
    } catch (err) {
      /* AbortError = user dismissed the share sheet — treat as success */
      if (err instanceof DOMException && err.name === "AbortError") {
        setShareStatus("saved");
        return;
      }
      console.error("[share] failed:", err);
      setShareStatus("error");
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="w-8 h-8 border-2 border-peach border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!entry) return null;

  const displayDate = editing ? writtenDate : new Date(entry.written_at);
  const dateStr = `${displayDate.getMonth() + 1}月${displayDate.getDate()}日`;
  const weekDay = ["日", "一", "二", "三", "四", "五", "六"][displayDate.getDay()];
  const timeStr = `${String(displayDate.getHours()).padStart(2, "0")}:${String(displayDate.getMinutes()).padStart(2, "0")}`;
  const moodData = entry.mood ? MOODS.find((m) => m.key === entry.mood) : null;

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
          {editing ? (
            <label className="relative flex items-center gap-1 text-xs text-ink-tertiary cursor-pointer transition">
              <span>{dateStr} {timeStr} 周{weekDay}</span>
              <span className="text-[10px]">▾</span>
              <input
                type="datetime-local"
                value={toDateTimeValue(writtenDate)}
                max={toDateTimeValue(new Date())}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setWrittenDate(new Date(e.target.value));
                }}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </label>
          ) : (
            <span className="text-xs text-ink-tertiary">
              {dateStr} 周{weekDay} {timeStr}
            </span>
          )}
          {editing ? (
            <button
              onClick={handleDone}
              className="text-peach text-sm font-medium active:opacity-60 transition"
            >
              完成
            </button>
          ) : (
            <button
              onClick={enterEditMode}
              className="text-peach text-sm font-medium active:opacity-60 transition"
            >
              编辑
            </button>
          )}
        </div>

        {/* Auto-save status banner — edit mode only */}
        {editing && (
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
          </div>
        )}
      </div>

      {/* Mood badge — view mode only */}
      {moodData && !editing && (
        <div className="px-4 md:px-6 mb-2">
          <span
            className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full text-white"
            style={{ backgroundColor: moodData.color }}
          >
            {moodData.emoji} {moodData.label}
          </span>
        </div>
      )}

      {/* Content */}
      <div
        className="flex-1 px-4 md:px-6 py-4"
        style={{ paddingBottom: editing && keyboardHeight ? keyboardHeight : undefined }}
      >
        {editing ? (
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="text-lg min-h-[50vh]"
            autoFocus
          />
        ) : (
          <p
            className="text-lg leading-relaxed whitespace-pre-wrap"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {entry.content}
          </p>
        )}
      </div>

      {/* Bottom Toolbar */}
      <div className="border-t border-surface-sunken bg-surface-raised px-4 md:px-6 py-3 pb-[calc(var(--safe-area-bottom)+0.75rem)] md:pb-4">
        {editing ? (
          showMood ? (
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
              <span className="text-xs text-ink-tertiary ml-auto">
                {content.length} 字
              </span>
            </div>
          )
        ) : (
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-tertiary">{entry.word_count} 字</span>
            <div className="flex items-center gap-4">
              {/* TODO: re-enable share when PWA save flow is resolved */}
              {showDelete ? (
                <div className="flex items-center gap-3">
                  <span className="text-xs text-ink-secondary">确认删除?</span>
                  <button
                    onClick={remove}
                    disabled={deleting}
                    className="text-xs text-mood-angry font-medium active:opacity-60 transition"
                  >
                    {deleting ? "删除中..." : "删除"}
                  </button>
                  <button
                    onClick={() => setShowDelete(false)}
                    className="text-xs text-ink-tertiary active:opacity-60 transition"
                  >
                    取消
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowDelete(true)}
                  className="text-xs text-ink-tertiary active:opacity-60 transition"
                >
                  删除日记
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Share overlay */}
      {showShare && (
        <div className="fixed inset-0 z-50 flex flex-col">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60"
            onClick={shareStatus === "saving" ? undefined : closeShare}
          />

          {/* Bottom sheet */}
          <div className="mt-auto relative z-10 bg-cream rounded-t-[var(--radius-xl)] pt-6 pb-[calc(var(--safe-area-bottom)+1.5rem)] md:pb-6 overflow-hidden">
            {/* Card preview — captures from this exact element */}
            <div
              className="flex justify-center mb-5"
              style={{ maxHeight: 400, overflow: "hidden" }}
            >
              <div ref={cardRef} style={{ width: 375, flexShrink: 0 }}>
                <DiaryShareCard
                  content={entry.content}
                  mood={entry.mood}
                  writtenAt={entry.written_at}
                  wordCount={entry.word_count}
                  theme={shareTheme}
                />
              </div>
            </div>

            <div className="px-6">
              {/* Theme toggle */}
              <div className="flex justify-center gap-3 mb-5">
                <button
                  onClick={() => setShareTheme("light")}
                  className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition"
                  style={{
                    backgroundColor: shareTheme === "light" ? "#2A2520" : "#F5F0E8",
                    color: shareTheme === "light" ? "#FFFDF7" : "#8C8580",
                  }}
                >
                  <span
                    className="inline-block rounded-full border"
                    style={{
                      width: 16,
                      height: 16,
                      background: "#FFFDF7",
                      borderColor: shareTheme === "light" ? "#FFFDF7" : "#E8DCD5",
                    }}
                  />
                  浅色
                </button>
                <button
                  onClick={() => setShareTheme("dark")}
                  className="flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition"
                  style={{
                    backgroundColor: shareTheme === "dark" ? "#2A2520" : "#F5F0E8",
                    color: shareTheme === "dark" ? "#FFFDF7" : "#8C8580",
                  }}
                >
                  <span
                    className="inline-block rounded-full border"
                    style={{
                      width: 16,
                      height: 16,
                      background: "#1A1714",
                      borderColor: shareTheme === "dark" ? "#FFFDF7" : "#8C8580",
                    }}
                  />
                  深色
                </button>
              </div>

              {/* Actions */}
              {shareStatus === "idle" && (
                <Button size="full" onClick={handleShare}>
                  保存图片
                </Button>
              )}
              {shareStatus === "saving" && (
                <div className="flex items-center justify-center gap-2 py-3">
                  <div className="w-5 h-5 border-2 border-peach border-t-transparent rounded-full animate-spin" />
                  <span className="text-sm text-ink-secondary">正在生成...</span>
                </div>
              )}
              {shareStatus === "saved" && (
                <div className="space-y-3">
                  <div className="bg-mint/10 text-mint rounded-[var(--radius-lg)] px-4 py-3 text-sm text-center">
                    图片已保存
                  </div>
                  <Button size="full" variant="secondary" onClick={closeShare}>
                    完成
                  </Button>
                </div>
              )}
              {shareStatus === "error" && (
                <div className="space-y-3">
                  <div className="bg-mood-angry/10 text-mood-angry rounded-[var(--radius-lg)] px-4 py-3 text-sm text-center">
                    保存失败，请重试
                  </div>
                  <Button size="full" onClick={handleShare}>
                    重试
                  </Button>
                </div>
              )}

              {(shareStatus === "idle" || shareStatus === "error") && (
                <button
                  onClick={closeShare}
                  className="w-full text-center text-sm text-ink-tertiary mt-3 py-2 active:opacity-60 transition"
                >
                  取消
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
