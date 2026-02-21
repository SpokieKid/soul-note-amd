/**
 * [INPUT]: Depends on /api/insights, components/ui (StatCard)
 * [OUTPUT]: Data insights page with mood trends, writing stats, and activity heatmap
 * [POS]: Insights tab — gamified data visualization that drives shareability
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import { StatCard, MOODS } from "@/components/ui";

interface InsightsData {
  totalEntries: number;
  totalWords: number;
  avgWordsPerEntry: number;
  moodCounts: Record<string, number>;
  topTags: [string, number][];
  weeklyMoods: { week: string; moods: Record<string, number>; count: number }[];
  dailyActivity: { date: string; count: number }[];
  currentStreak: number;
  peakHour: number;
}

function formatHour(hour: number): string {
  if (hour === 0) return "凌晨 12 点";
  if (hour < 6) return `凌晨 ${hour} 点`;
  if (hour < 12) return `上午 ${hour} 点`;
  if (hour === 12) return "中午 12 点";
  if (hour < 18) return `下午 ${hour - 12} 点`;
  return `晚上 ${hour - 12} 点`;
}

export default function InsightsPage() {
  const [data, setData] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/insights");
      const json = await res.json();
      setData(json);
    } catch {
      // Silently handle
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <div className="w-8 h-8 border-2 border-lavender border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="px-4 pt-[calc(var(--safe-area-top)+1rem)]">
        <p className="text-center text-ink-secondary">Failed to load</p>
      </div>
    );
  }

  // Find dominant mood
  const moodEntries = Object.entries(data.moodCounts);
  const dominantMood = moodEntries.length > 0
    ? moodEntries.sort((a, b) => b[1] - a[1])[0][0]
    : null;
  const dominantMoodInfo = MOODS.find((m) => m.key === dominantMood);

  // Max daily activity for heatmap scaling
  const maxActivity = Math.max(...data.dailyActivity.map((d) => d.count), 1);

  return (
    <div className="px-4 md:px-6 pt-[calc(var(--safe-area-top)+1rem)] md:pt-8 pb-8">
      {/* Header */}
      <h1
        className="text-2xl font-bold mb-6"
        style={{ fontFamily: "var(--font-display)" }}
      >
        数据洞察
      </h1>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <StatCard
          icon="📝"
          label="总日记"
          value={data.totalEntries}
          unit="篇"
        />
        <StatCard
          icon="✍️"
          label="总字数"
          value={data.totalWords >= 10000
            ? `${(data.totalWords / 10000).toFixed(1)}万`
            : data.totalWords}
          unit={data.totalWords >= 10000 ? "" : "字"}
        />
        <StatCard
          icon="📊"
          label="平均字数"
          value={data.avgWordsPerEntry}
          unit="字/篇"
        />
        <StatCard
          icon="🔥"
          label="当前连续"
          value={data.currentStreak}
          unit="天"
        />
      </div>

      {/* Mood Distribution */}
      {moodEntries.length > 0 && (
        <div className="bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)] mb-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-ink-secondary">心情分布</p>
            {dominantMoodInfo && (
              <span className="text-xs text-ink-tertiary">
                最常: {dominantMoodInfo.emoji} {dominantMoodInfo.label}
              </span>
            )}
          </div>
          <div className="space-y-2">
            {MOODS.map((mood) => {
              const count = data.moodCounts[mood.key] || 0;
              if (count === 0) return null;
              const total = moodEntries.reduce((s, [, c]) => s + c, 0);
              const pct = Math.round((count / total) * 100);

              return (
                <div key={mood.key} className="flex items-center gap-3">
                  <span className="w-6 text-center">{mood.emoji}</span>
                  <span className="text-xs text-ink-secondary w-8">{mood.label}</span>
                  <div className="flex-1 h-4 bg-surface-sunken rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: mood.color,
                      }}
                    />
                  </div>
                  <span className="text-xs text-ink-tertiary w-8 text-right">
                    {pct}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Activity Heatmap */}
      <div className="bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)] mb-4">
        <p className="text-sm text-ink-secondary mb-3">写作活跃度 (30天)</p>
        <div className="grid grid-cols-10 gap-1">
          {data.dailyActivity.map((day) => {
            const intensity = day.count / maxActivity;
            return (
              <div
                key={day.date}
                className="aspect-square rounded-[4px]"
                style={{
                  backgroundColor: day.count > 0
                    ? `rgba(255, 138, 138, ${0.2 + intensity * 0.8})`
                    : "var(--color-surface-sunken)",
                }}
                title={`${day.date}: ${day.count} entries`}
              />
            );
          })}
        </div>
      </div>

      {/* Weekly Mood Trend */}
      {data.weeklyMoods.some((w) => w.count > 0) && (
        <div className="bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)] mb-4">
          <p className="text-sm text-ink-secondary mb-3">周趋势</p>
          <div className="flex justify-between items-end h-24 gap-2">
            {data.weeklyMoods.map((week) => {
              const height = week.count > 0
                ? Math.max(20, (week.count / Math.max(...data.weeklyMoods.map((w) => w.count), 1)) * 100)
                : 8;
              const topMood = Object.entries(week.moods).sort(
                (a, b) => b[1] - a[1]
              )[0];
              const moodInfo = topMood
                ? MOODS.find((m) => m.key === topMood[0])
                : null;

              return (
                <div key={week.week} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs">
                    {moodInfo ? moodInfo.emoji : ""}
                  </span>
                  <div
                    className="w-full rounded-t-[var(--radius-sm)]"
                    style={{
                      height: `${height}%`,
                      backgroundColor: moodInfo
                        ? moodInfo.color
                        : "var(--color-surface-sunken)",
                    }}
                  />
                  <span className="text-[10px] text-ink-tertiary">
                    {week.week}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Peak Hour */}
      <div className="bg-gradient-to-br from-lavender/10 to-peach/10 rounded-[var(--radius-xl)] p-4 mb-4">
        <p className="text-sm text-ink-secondary mb-1">写作高峰时段</p>
        <p
          className="text-lg font-bold"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {formatHour(data.peakHour)}
        </p>
        <p className="text-xs text-ink-tertiary mt-1">
          你最常在这个时间记录心情
        </p>
      </div>

      {/* Top Tags */}
      {data.topTags.length > 0 && (
        <div className="bg-surface-raised rounded-[var(--radius-xl)] p-4 shadow-[var(--shadow-sm)]">
          <p className="text-sm text-ink-secondary mb-3">高频标签</p>
          <div className="flex flex-wrap gap-2">
            {data.topTags.map(([tag, count]) => (
              <span
                key={tag}
                className="px-3 py-1.5 bg-surface-sunken rounded-[var(--radius-full)] text-xs text-ink-secondary"
              >
                {tag}
                <span className="ml-1 text-ink-tertiary">{count}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {data.totalEntries === 0 && (
        <div className="text-center py-16">
          <div className="text-5xl mb-4">📊</div>
          <p
            className="text-lg text-ink-secondary"
            style={{ fontFamily: "var(--font-display)" }}
          >
            写下第一篇日记
            <br />
            数据就会慢慢浮现
          </p>
        </div>
      )}
    </div>
  );
}
