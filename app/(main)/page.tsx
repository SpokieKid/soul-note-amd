/**
 * [INPUT]: Depends on /api/diary, /api/checkin, components/ui (DiaryCard)
 * [OUTPUT]: Home dashboard page with real data
 * [POS]: Main landing page after auth — Bento Grid with quick actions, mood, and recent diaries
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import { DiaryCard, MOODS } from "@/components/ui";
import type { MoodKey } from "@/components/ui";
import Link from "next/link";

interface DiaryEntry {
  id: string;
  content: string;
  mood: MoodKey | null;
  word_count: number;
  written_at: string;
  is_embedded: boolean;
}

interface CheckinInfo {
  todayCheckin: { mood: string } | null;
  currentStreak: number;
  recentCheckins: { mood: string; created_at: string }[];
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return "夜深了";
  if (hour < 9) return "早上好";
  if (hour < 12) return "上午好";
  if (hour < 14) return "中午好";
  if (hour < 18) return "下午好";
  if (hour < 22) return "晚上好";
  return "夜深了";
}

export default function DashboardPage() {
  const [diaries, setDiaries] = useState<DiaryEntry[]>([]);
  const [checkin, setCheckin] = useState<CheckinInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    try {
      const [diaryRes, checkinRes] = await Promise.all([
        fetch("/api/diary?limit=3"),
        fetch("/api/checkin"),
      ]);

      const diaryJson = await diaryRes.json();
      const checkinJson = await checkinRes.json();

      setDiaries(diaryJson.data || []);
      setCheckin(checkinJson);
    } catch {
      // Silently handle
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const streak = checkin?.currentStreak || 0;
  const hasCheckedInToday = !!checkin?.todayCheckin;

  // Build weekly mood from recent checkins (last 7 days)
  const weekMoods = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + i);
    const dateStr = date.toISOString().split("T")[0];
    const dayCheckin = (checkin?.recentCheckins || []).find((c) => {
      return new Date(c.created_at).toISOString().split("T")[0] === dateStr;
    });
    const moodInfo = dayCheckin
      ? MOODS.find((m) => m.key === dayCheckin.mood)
      : null;
    return {
      day: ["日", "一", "二", "三", "四", "五", "六"][date.getDay()],
      mood: moodInfo,
      isToday: i === 6,
    };
  });

  return (
    <div className="px-4 md:px-6 pt-[calc(var(--safe-area-top)+1rem)] md:pt-8">
      {/* Greeting */}
      <div className="mb-6">
        <h1
          className="text-2xl font-bold"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {getGreeting()} ✨
        </h1>
        <p className="text-ink-secondary text-sm mt-1">
          {streak > 0
            ? `已连续打卡 ${streak} 天，继续加油!`
            : "今天想聊点什么?"}
        </p>
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        {/* Check-in Card */}
        <Link
          href="/checkin"
          className="col-span-2 bg-gradient-to-r from-[#FFE8E8] to-[#FFF3D6] rounded-[var(--radius-xl)] p-5 active:scale-[0.98] transition"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-ink-secondary">
                {hasCheckedInToday ? "今日已打卡" : "今日打卡"}
              </p>
              <p
                className="text-lg font-bold mt-1"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {hasCheckedInToday ? "看看你的心情轨迹" : "记录你的心情"}
              </p>
            </div>
            <div className="text-4xl">
              {hasCheckedInToday ? "✅" : streak >= 7 ? "🔥" : "🌟"}
            </div>
          </div>
        </Link>

        {/* Write Diary */}
        <Link
          href="/diary/new"
          className="bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)] active:scale-[0.98] transition"
        >
          <div className="text-3xl mb-3">📝</div>
          <p className="font-medium text-sm">写日记</p>
          <p className="text-xs text-ink-tertiary mt-0.5">记录此刻</p>
        </Link>

        {/* Chat with AI */}
        <Link
          href="/chat"
          className="bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)] active:scale-[0.98] transition"
        >
          <div className="text-3xl mb-3">✨</div>
          <p className="font-medium text-sm">找 AI 聊聊</p>
          <p className="text-xs text-ink-tertiary mt-0.5">它懂你的故事</p>
        </Link>

        {/* Weekly Mood Bar */}
        <div className="col-span-2 bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)]">
          <p className="text-sm text-ink-secondary mb-3">本周心情</p>
          <div className="flex justify-between gap-1">
            {weekMoods.map((item, i) => (
              <div key={i} className="flex flex-col items-center gap-1.5">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-sm"
                  style={
                    item.mood
                      ? { backgroundColor: item.mood.color }
                      : undefined
                  }
                >
                  {item.mood ? (
                    <span className="text-base">{item.mood.emoji}</span>
                  ) : (
                    <div
                      className={`w-full h-full rounded-full ${
                        item.isToday
                          ? "bg-peach/20 border-2 border-dashed border-peach"
                          : "bg-surface-sunken"
                      }`}
                    />
                  )}
                </div>
                <span
                  className={`text-[10px] ${
                    item.isToday
                      ? "text-peach font-bold"
                      : "text-ink-tertiary"
                  }`}
                >
                  {item.day}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Soul Portrait Card */}
        <Link
          href="/cards"
          className="col-span-2 bg-gradient-to-r from-lavender/10 to-peach/10 rounded-[var(--radius-xl)] p-4 active:scale-[0.98] transition"
        >
          <div className="flex items-center gap-3">
            <div className="text-3xl">🪞</div>
            <div>
              <p className="font-medium text-sm">AI 看到的你</p>
              <p className="text-xs text-ink-tertiary mt-0.5">
                生成你的灵魂画像
              </p>
            </div>
          </div>
        </Link>

        {/* Recent Diaries */}
        <div className="col-span-2 bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)]">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-ink-secondary">最近日记</p>
            <Link href="/diary" className="text-xs text-peach">
              查看全部
            </Link>
          </div>
          {loading ? (
            <div className="text-center py-4">
              <div className="w-5 h-5 border-2 border-peach border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : diaries.length > 0 ? (
            <div className="space-y-2">
              {diaries.map((diary) => (
                <DiaryCard
                  key={diary.id}
                  id={diary.id}
                  content={diary.content}
                  mood={diary.mood || undefined}
                  writtenAt={diary.written_at}
                  wordCount={diary.word_count}
                  isEmbedded={diary.is_embedded}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-ink-tertiary text-sm">
              还没有日记，开始写下第一篇吧
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
