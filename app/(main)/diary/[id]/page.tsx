/**
 * [INPUT]: Depends on /api/diary/[id], components/ui (Button, Textarea, MoodSelector)
 * [OUTPUT]: Diary detail page with view/edit/delete
 * [POS]: Single diary entry screen — read mode with edit toggle
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { Textarea, MoodSelector, Button, MOODS } from "@/components/ui";
import type { MoodKey } from "@/components/ui";

interface DiaryEntry {
  id: string;
  content: string;
  mood: MoodKey | null;
  word_count: number;
  tags: string[];
  written_at: string;
  created_at: string;
}

export default function DiaryDetailPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [entry, setEntry] = useState<DiaryEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState("");
  const [mood, setMood] = useState<MoodKey | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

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
    } catch {
      router.replace("/diary");
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    fetchEntry();
  }, [fetchEntry]);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch(`/api/diary/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim(), mood }),
      });
      if (res.ok) {
        const json = await res.json();
        setEntry(json.data);
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="w-8 h-8 border-2 border-peach border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!entry) return null;

  const date = new Date(entry.written_at);
  const dateStr = `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
  const weekDay = ["日", "一", "二", "三", "四", "五", "六"][date.getDay()];
  const timeStr = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const moodData = entry.mood ? MOODS.find((m) => m.key === entry.mood) : null;

  return (
    <div className="min-h-dvh flex flex-col bg-cream">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 md:px-6 pt-[calc(var(--safe-area-top)+0.75rem)] md:pt-4 pb-2">
        <button
          onClick={() => router.back()}
          className="text-ink-secondary text-sm active:opacity-60 transition"
        >
          ← 返回
        </button>
        <span className="text-xs text-ink-tertiary">
          {dateStr} 周{weekDay} {timeStr}
        </span>
        {editing ? (
          <Button size="sm" onClick={save} disabled={!content.trim() || saving}>
            {saving ? "保存中..." : "保存"}
          </Button>
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="text-peach text-sm font-medium active:opacity-60 transition"
          >
            编辑
          </button>
        )}
      </div>

      {/* Mood badge */}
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
      <div className="flex-1 px-4 md:px-6 py-4">
        {editing ? (
          <div className="space-y-4">
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="text-lg min-h-[50vh]"
              autoFocus
            />
            <div>
              <p className="text-sm text-ink-secondary mb-2">心情</p>
              <MoodSelector value={mood} onChange={setMood} size="sm" />
            </div>
          </div>
        ) : (
          <p
            className="text-lg leading-relaxed whitespace-pre-wrap"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {entry.content}
          </p>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-surface-sunken bg-surface-raised px-4 md:px-6 py-3 pb-[calc(var(--safe-area-bottom)+0.75rem)] md:pb-4">
        {editing ? (
          <div className="flex items-center justify-between">
            <button
              onClick={() => {
                setContent(entry.content);
                setMood(entry.mood);
                setEditing(false);
              }}
              className="text-sm text-ink-tertiary active:opacity-60 transition"
            >
              取消编辑
            </button>
            <span className="text-xs text-ink-tertiary">{content.length} 字</span>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink-tertiary">{entry.word_count} 字</span>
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
        )}
      </div>
    </div>
  );
}
