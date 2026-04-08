/**
 * [INPUT]: Depends on /api/diary, /api/checkin, /api/insights, /api/trial, components/ui (DiaryCard), components/trial
 * [OUTPUT]: Home dashboard page with real data + trial progress
 * [POS]: Main landing page after auth — action CTA + AI memory banner + stats + recent diaries
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import { DiaryCard, MOODS } from "@/components/ui";
import type { MoodKey } from "@/components/ui";
import Link from "next/link";
import { isNativeApp, notifyAuthStateChanged } from "@/lib/native-bridge";
import { createBrowserClient } from "@/lib/supabase/client";
import type { TrialStatus } from "@/lib/trial";
import TrialProgressBar from "@/components/trial/TrialProgressBar";
import TrialWelcomeModal from "@/components/trial/TrialWelcomeModal";
import TrialLimitModal from "@/components/trial/TrialLimitModal";
import VoiceChatDialog from "@/components/voice-chat-dialog";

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

interface InsightsData {
  totalEntries: number;
  totalWords: number;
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

function formatWordCount(count: number): string {
  if (count >= 10000) return `${(count / 10000).toFixed(1)}万`;
  return String(count);
}

export default function DashboardPage() {
  const [diaries, setDiaries] = useState<DiaryEntry[]>([]);
  const [checkin, setCheckin] = useState<CheckinInfo | null>(null);
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [trialStatus, setTrialStatus] = useState<TrialStatus | null>(null);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [showVoiceChat, setShowVoiceChat] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    try {
      const [diaryRes, checkinRes, insightsRes, trialRes] = await Promise.all([
        fetch("/api/diary?limit=3"),
        fetch("/api/checkin"),
        fetch("/api/insights"),
        fetch("/api/trial"),
      ]);

      const diaryJson = await diaryRes.json();
      const checkinJson = await checkinRes.json();
      const insightsJson = await insightsRes.json();
      const trialJson = await trialRes.json();

      setDiaries(diaryJson.data || []);
      setCheckin(checkinJson);
      setInsights(insightsJson);
      setTrialStatus(trialJson);
    } catch {
      // Silently handle
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();

    if (isNativeApp()) {
      createBrowserClient().auth.getSession().then(({ data: { session } }) => {
        notifyAuthStateChanged(
          session?.user?.id ?? null,
          session?.access_token ?? null
        );
      });
    }
  }, [fetchAll]);

  const streak = checkin?.currentStreak || 0;
  const hasCheckedInToday = !!checkin?.todayCheckin;
  const totalEntries = insights?.totalEntries || 0;
  const totalWords = insights?.totalWords || 0;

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
    <div className="px-4 md:px-6 pt-[calc(var(--safe-area-top)+1rem)] md:pt-8 pb-8">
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

      <div className="space-y-3">
        {/* Trial Progress */}
        {trialStatus?.plan === "trial" && (
          <TrialProgressBar
            status={trialStatus}
            onUpgrade={() => setShowLimitModal(true)}
          />
        )}

        {/* Record Mood CTA */}
        <Link
          href="/checkin"
          className={`block rounded-[var(--radius-xl)] active:scale-[0.98] transition ${
            hasCheckedInToday
              ? "bg-surface-raised shadow-[var(--shadow-sm)] p-4"
              : "bg-gradient-to-r from-[#FFE8E8] to-[#FFF3D6] p-5"
          }`}
        >
          {hasCheckedInToday ? (
            <div className="flex items-center gap-3">
              <span className="text-2xl">✅</span>
              <div className="flex-1">
                <p className="font-medium text-sm">今日已记录心情</p>
                <p className="text-xs text-ink-tertiary mt-0.5">
                  点击查看心情轨迹
                </p>
              </div>
              <span className="text-xs text-ink-tertiary">→</span>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-ink-secondary">每日一刻</p>
                <p
                  className="text-xl font-bold mt-1"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  记录今天的心情
                </p>
                <p className="text-xs text-ink-secondary mt-1">
                  选一个心情，写下感恩的事
                </p>
              </div>
              <div className="text-4xl">{streak >= 7 ? "🔥" : "🌟"}</div>
            </div>
          )}
        </Link>

        {/* AI Memory Banner */}
        <Link
          href="/chat/new"
          className="block bg-gradient-to-r from-lavender/15 to-lavender/5 rounded-[var(--radius-xl)] p-4 active:scale-[0.98] transition border border-lavender/10"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-lavender/20 rounded-full flex items-center justify-center shrink-0">
              <span className="text-xl">✨</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm">
                {totalEntries > 0
                  ? `小灵已读完你的 ${totalEntries} 篇日记`
                  : "小灵会记住你写的每一篇日记"}
              </p>
              <p className="text-xs text-ink-tertiary mt-0.5">
                {totalEntries > 0
                  ? "它记住了你的故事，随时可以聊聊"
                  : "写下第一篇，开始你的灵记之旅"}
              </p>
            </div>
            <span className="text-xs text-lavender shrink-0">聊一聊 →</span>
          </div>
        </Link>

        {/* Stats Row */}
        {totalEntries > 0 && (
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-surface-raised rounded-[var(--radius-lg)] p-3 shadow-[var(--shadow-sm)] text-center">
              <p
                className="text-lg font-bold"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {totalEntries}
              </p>
              <p className="text-[10px] text-ink-tertiary">篇日记</p>
            </div>
            <div className="bg-surface-raised rounded-[var(--radius-lg)] p-3 shadow-[var(--shadow-sm)] text-center">
              <p
                className="text-lg font-bold"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {formatWordCount(totalWords)}
              </p>
              <p className="text-[10px] text-ink-tertiary">字</p>
            </div>
            <div className="bg-surface-raised rounded-[var(--radius-lg)] p-3 shadow-[var(--shadow-sm)] text-center">
              <p
                className="text-lg font-bold"
                style={{ fontFamily: "var(--font-display)" }}
              >
                {streak}
              </p>
              <p className="text-[10px] text-ink-tertiary">天连续</p>
            </div>
          </div>
        )}

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-3">
          <Link
            href="/diary/new"
            className="bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)] active:scale-[0.98] transition"
          >
            <div className="text-3xl mb-3">📝</div>
            <p className="font-medium text-sm">写日记</p>
            <p className="text-xs text-ink-tertiary mt-0.5">记录此刻</p>
          </Link>
          <Link
            href="/cards"
            className="bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)] active:scale-[0.98] transition"
          >
            <div className="text-3xl mb-3">🪞</div>
            <p className="font-medium text-sm">灵魂画像</p>
            <p className="text-xs text-ink-tertiary mt-0.5">小灵眼中的你</p>
          </Link>
        </div>

        {/* Recent Diaries */}
        <div className="bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)]">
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

        {/* Weekly Mood (compact) */}
        <div className="bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)]">
          <p className="text-xs text-ink-tertiary mb-2">本周心情</p>
          <div className="flex justify-between gap-1">
            {weekMoods.map((item, i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center"
                  style={
                    item.mood
                      ? { backgroundColor: item.mood.color }
                      : undefined
                  }
                >
                  {item.mood ? (
                    <span className="text-sm">{item.mood.emoji}</span>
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
      </div>

      {/* Trial modals */}
      {trialStatus?.plan === "trial" && <TrialWelcomeModal />}
      {showLimitModal && trialStatus && (
        <TrialLimitModal
          type="diary"
          status={trialStatus}
          onClose={() => setShowLimitModal(false)}
        />
      )}

      {/* Floating Voice Chat Button */}
      <button
        onClick={() => setShowVoiceChat(true)}
        className="fixed bottom-24 right-4 w-14 h-14 bg-lavender rounded-full shadow-lg flex items-center justify-center text-white text-2xl active:scale-90 transition z-40"
        style={{ boxShadow: "0 4px 20px rgba(155, 122, 255, 0.4)" }}
      >
        🎤
      </button>

      {/* Voice Chat Dialog */}
      <VoiceChatDialog
        isOpen={showVoiceChat}
        onClose={() => setShowVoiceChat(false)}
      />
    </div>
  );
}
