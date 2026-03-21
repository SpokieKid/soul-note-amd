/**
 * [INPUT]: Depends on /api/checkin, components/ui (MoodSelector, Button, Textarea)
 * [OUTPUT]: Daily check-in page with mood, gratitude, streak, and calendar
 * [POS]: Checkin tab — daily ritual that drives retention and streak gamification
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import { MoodSelector, Button, Textarea } from "@/components/ui";
import type { MoodKey } from "@/components/ui";
import { notifyCheckinComplete, haptic } from "@/lib/native-bridge";
import { trackEvent } from "@/lib/analytics";

interface CheckinData {
  todayCheckin: {
    id: string;
    mood: string;
    gratitude: string;
    streak_count: number;
    created_at: string;
  } | null;
  currentStreak: number;
  recentCheckins: {
    id: string;
    mood: string;
    streak_count: number;
    created_at: string;
  }[];
}

const SOUL_QUESTIONS = [
  "今天最让你微笑的瞬间是什么?",
  "如果今天可以重来，你会改变什么?",
  "此刻你最想对谁说一句话?",
  "今天学到了什么新东西?",
  "你今天为自己做了什么好事?",
  "现在脑海里浮现的第一个词是什么?",
  "今天最有意义的对话是什么?",
  "你今天克服了什么小困难?",
];

export default function CheckinPage() {
  const [data, setData] = useState<CheckinData | null>(null);
  const [mood, setMood] = useState<MoodKey | null>(null);
  const [gratitude, setGratitude] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);

  const todayQuestion = SOUL_QUESTIONS[new Date().getDate() % SOUL_QUESTIONS.length];

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/checkin");
      const json = await res.json();
      setData(json);
      if (json.todayCheckin) setDone(true);
    } catch {
      // Silently handle
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function submit() {
    if (!mood) return;
    setSaving(true);

    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mood, gratitude: gratitude.trim() || null }),
      });

      if (res.ok) {
        setDone(true);
        fetchData();
        const json = await res.json();
        trackEvent("checkin_complete", { mood, streak: json.streak_count || 1 });
        notifyCheckinComplete(mood, json.streak_count || 1);
        haptic("success");
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="w-8 h-8 border-2 border-peach border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const streak = data?.currentStreak || 0;
  const checkinDates = new Set(
    (data?.recentCheckins || []).map((c) =>
      new Date(c.created_at).toISOString().split("T")[0]
    )
  );

  return (
    <div className="px-4 md:px-6 pt-[calc(var(--safe-area-top)+1rem)] md:pt-8 pb-8">
      {/* Streak Hero */}
      <div className="text-center mb-8">
        <div className="text-6xl mb-3">
          {streak >= 7 ? "🔥" : streak >= 3 ? "✨" : "🌱"}
        </div>
        <h1
          className="text-3xl font-bold"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {done ? "今日已打卡" : "每日打卡"}
        </h1>
        <p className="text-ink-secondary text-sm mt-2">
          {streak > 0
            ? `已连续打卡 ${streak} 天`
            : "开始你的第一天"}
        </p>
      </div>

      {/* Calendar Heatmap (last 30 days) */}
      <div className="bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)] mb-6">
        <p className="text-xs text-ink-secondary mb-3">最近 30 天</p>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 30 }, (_, i) => {
            const date = new Date();
            date.setDate(date.getDate() - 29 + i);
            const dateStr = date.toISOString().split("T")[0];
            const isToday = i === 29;
            const hasCheckin = checkinDates.has(dateStr);

            return (
              <div
                key={dateStr}
                className={`aspect-square rounded-[var(--radius-sm)] flex items-center justify-center text-[10px] ${
                  hasCheckin
                    ? "bg-peach text-white"
                    : isToday
                    ? "bg-peach/20 text-peach font-bold"
                    : "bg-surface-sunken text-ink-tertiary"
                }`}
              >
                {hasCheckin ? "✅" : date.getDate()}
              </div>
            );
          })}
        </div>
      </div>

      {done ? (
        /* Already checked in */
        <div className="bg-gradient-to-br from-[#FFE8E8] to-[#FFF3D6] rounded-[var(--radius-xl)] p-6 text-center">
          <p className="text-lg" style={{ fontFamily: "var(--font-display)" }}>
            {data?.todayCheckin?.mood === "happy" && "今天心情不错呢!"}
            {data?.todayCheckin?.mood === "calm" && "保持这份平静"}
            {data?.todayCheckin?.mood === "sad" && "明天会更好的"}
            {data?.todayCheckin?.mood === "anxious" && "深呼吸，一切都会好的"}
            {!["happy", "calm", "sad", "anxious"].includes(data?.todayCheckin?.mood || "") && "今天也辛苦了"}
          </p>
          {data?.todayCheckin?.gratitude && (
            <p className="text-sm text-ink-secondary mt-3">
              感恩: {data.todayCheckin.gratitude}
            </p>
          )}
          {/* Streak milestones */}
          {streak >= 7 && (
            <div className="mt-4 inline-flex items-center gap-2 bg-white/60 rounded-[var(--radius-lg)] px-4 py-2">
              <span>🏆</span>
              <span className="text-sm font-medium">
                {streak >= 100 ? "百日故事解锁!" :
                 streak >= 30 ? "完整人格分析解锁!" :
                 streak >= 14 ? "小灵来信解锁!" :
                 "周报解锁!"}
              </span>
            </div>
          )}
        </div>
      ) : (
        /* Check-in form */
        <div className="space-y-6">
          {/* Soul question */}
          <div className="bg-gradient-to-br from-lavender/10 to-peach/10 rounded-[var(--radius-xl)] p-5">
            <p className="text-xs text-lavender font-medium mb-2">今日灵魂拷问</p>
            <p
              className="text-lg"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {todayQuestion}
            </p>
          </div>

          {/* Mood Selection */}
          <div>
            <p className="text-sm text-ink-secondary mb-3">今天心情如何?</p>
            <MoodSelector value={mood} onChange={setMood} />
          </div>

          {/* Gratitude */}
          <div>
            <p className="text-sm text-ink-secondary mb-2">今天感恩的一件事</p>
            <Textarea
              value={gratitude}
              onChange={(e) => setGratitude(e.target.value)}
              placeholder="可以很小的事..."
              className="min-h-[80px]"
            />
          </div>

          {/* Submit — sticky on mobile so it stays visible above tab bar */}
          <div className="sticky bottom-[calc(4rem+var(--safe-area-bottom)+0.75rem)] z-10 md:static md:z-auto">
            <div className="-mx-4 px-4 pt-8 bg-gradient-to-t from-cream from-60% to-cream/0 md:mx-0 md:px-0 md:pt-0 md:bg-transparent">
              <Button
                size="full"
                onClick={submit}
                disabled={!mood || saving}
              >
                {saving ? "打卡中..." : "完成打卡"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
