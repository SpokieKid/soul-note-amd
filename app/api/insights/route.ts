/**
 * [INPUT]: Depends on lib/supabase/server
 * [OUTPUT]: GET (aggregated writing stats, mood trends, tag frequency)
 * [POS]: Data insights endpoint — powers the insights/data visualization page
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Fetch all diaries for this user (select only needed fields)
  const { data: diaries } = await supabase
    .from("diary_entries")
    .select("id, mood, mood_score, word_count, tags, written_at, created_at")
    .eq("user_id", user.id)
    .order("written_at", { ascending: true });

  const entries = diaries || [];

  // Total stats
  const totalEntries = entries.length;
  const totalWords = entries.reduce((sum, e) => sum + (e.word_count || 0), 0);

  // Mood distribution
  const moodCounts: Record<string, number> = {};
  for (const entry of entries) {
    if (entry.mood) {
      moodCounts[entry.mood] = (moodCounts[entry.mood] || 0) + 1;
    }
  }

  // Tag frequency (top 10)
  const tagCounts: Record<string, number> = {};
  for (const entry of entries) {
    if (entry.tags) {
      for (const tag of entry.tags) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }
    }
  }
  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  // Weekly mood trend (last 4 weeks)
  const fourWeeksAgo = new Date();
  fourWeeksAgo.setDate(fourWeeksAgo.getDate() - 28);

  const recentEntries = entries.filter(
    (e) => new Date(e.written_at) >= fourWeeksAgo
  );

  // Group by week
  const weeklyMoods: { week: string; moods: Record<string, number>; count: number }[] = [];
  for (let w = 0; w < 4; w++) {
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - (3 - w) * 7 - 6);
    weekStart.setHours(0, 0, 0, 0);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const weekEntries = recentEntries.filter((e) => {
      const d = new Date(e.written_at);
      return d >= weekStart && d <= weekEnd;
    });

    const moods: Record<string, number> = {};
    for (const e of weekEntries) {
      if (e.mood) moods[e.mood] = (moods[e.mood] || 0) + 1;
    }

    const label = `${weekStart.getMonth() + 1}/${weekStart.getDate()}`;
    weeklyMoods.push({ week: label, moods, count: weekEntries.length });
  }

  // Daily activity (last 30 days) for heatmap
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const dailyActivity: { date: string; count: number }[] = [];
  for (let d = 0; d < 30; d++) {
    const date = new Date();
    date.setDate(date.getDate() - 29 + d);
    const dateStr = date.toISOString().split("T")[0];
    const count = entries.filter((e) => {
      const eDate = new Date(e.written_at).toISOString().split("T")[0];
      return eDate === dateStr;
    }).length;
    dailyActivity.push({ date: dateStr, count });
  }

  // Streak info from checkins
  const { data: lastCheckin } = await supabase
    .from("checkins")
    .select("streak_count")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // Writing time distribution (hour of day)
  const hourDistribution = new Array(24).fill(0);
  for (const entry of entries) {
    const hour = new Date(entry.created_at).getHours();
    hourDistribution[hour]++;
  }

  // Find peak writing hour
  const peakHour = hourDistribution.indexOf(Math.max(...hourDistribution));

  return NextResponse.json({
    totalEntries,
    totalWords,
    avgWordsPerEntry: totalEntries > 0 ? Math.round(totalWords / totalEntries) : 0,
    moodCounts,
    topTags,
    weeklyMoods,
    dailyActivity,
    currentStreak: lastCheckin?.streak_count || 0,
    peakHour,
  });
}
