/**
 * [INPUT]: Depends on lib/supabase/server
 * [OUTPUT]: GET (today's checkin + streak info), POST (create daily checkin)
 * [POS]: Daily check-in endpoint — tracks mood, gratitude, and streaks
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Get today's date range (UTC-based, adjust for user timezone later)
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  // Check if already checked in today
  const { data: todayCheckin } = await supabase
    .from("checkins")
    .select("*")
    .eq("user_id", user.id)
    .gte("created_at", todayStart.toISOString())
    .lte("created_at", todayEnd.toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // Get last 30 days of checkins for calendar heatmap
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const { data: recentCheckins } = await supabase
    .from("checkins")
    .select("id, mood, streak_count, created_at")
    .eq("user_id", user.id)
    .gte("created_at", thirtyDaysAgo.toISOString())
    .order("created_at", { ascending: false });

  // Calculate current streak
  const { data: lastCheckin } = await supabase
    .from("checkins")
    .select("streak_count, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let currentStreak = 0;
  if (lastCheckin) {
    const lastDate = new Date(lastCheckin.created_at);
    const diffDays = Math.floor((Date.now() - lastDate.getTime()) / 86400000);
    // Streak is valid if last checkin was today or yesterday
    currentStreak = diffDays <= 1 ? lastCheckin.streak_count : 0;
  }

  return NextResponse.json({
    todayCheckin,
    currentStreak,
    recentCheckins: recentCheckins || [],
  });
}

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { mood, gratitude, answer } = body;

  // Check if already checked in today
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const { data: existing } = await supabase
    .from("checkins")
    .select("id")
    .eq("user_id", user.id)
    .gte("created_at", todayStart.toISOString())
    .limit(1)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { error: "Already checked in today" },
      { status: 409 }
    );
  }

  // Calculate streak
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(0, 0, 0, 0);

  const yesterdayEnd = new Date(yesterday);
  yesterdayEnd.setHours(23, 59, 59, 999);

  const { data: yesterdayCheckin } = await supabase
    .from("checkins")
    .select("streak_count")
    .eq("user_id", user.id)
    .gte("created_at", yesterday.toISOString())
    .lte("created_at", yesterdayEnd.toISOString())
    .limit(1)
    .maybeSingle();

  const streakCount = yesterdayCheckin
    ? yesterdayCheckin.streak_count + 1
    : 1;

  const { data, error } = await supabase
    .from("checkins")
    .insert({
      user_id: user.id,
      mood: mood || null,
      gratitude: gratitude || null,
      answer: answer || null,
      streak_count: streakCount,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data, streak: streakCount }, { status: 201 });
}
