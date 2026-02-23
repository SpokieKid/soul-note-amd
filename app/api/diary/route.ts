/**
 * [INPUT]: Depends on lib/supabase/server, lib/embedding
 * [OUTPUT]: GET (list diaries), POST (create diary + auto-vectorize)
 * [POS]: Core diary CRUD endpoint, triggers embedding pipeline on create
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { embedAndStore } from "@/lib/embedding";
import { getTrialStatus, canWriteDiary } from "@/lib/trial";

export async function GET(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const limit = parseInt(searchParams.get("limit") || "20");
  const offset = parseInt(searchParams.get("offset") || "0");

  const { data, error, count } = await supabase
    .from("diary_entries")
    .select("id, content, source, mood, mood_score, word_count, tags, images, weather, location, written_at, created_at, is_embedded", { count: "exact" })
    .eq("user_id", user.id)
    .order("written_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data, total: count });
}

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { content, mood, tags, images, weather, location, source, source_conversation_id, written_at } = body;

  if (!content || content.trim().length === 0) {
    return NextResponse.json({ error: "Content is required" }, { status: 400 });
  }

  // Trial limit check
  const trialStatus = await getTrialStatus(supabase, user.id);
  if (!canWriteDiary(trialStatus)) {
    return NextResponse.json(
      { error: "trial_diary_limit", code: "TRIAL_LIMIT" },
      { status: 403 }
    );
  }

  const wordCount = content.trim().length;

  const { data, error } = await supabase
    .from("diary_entries")
    .insert({
      user_id: user.id,
      content: content.trim(),
      source: source || "app",
      source_conversation_id: source_conversation_id || null,
      mood: mood || null,
      word_count: wordCount,
      tags: tags || [],
      images: images || [],
      weather: weather || null,
      location: location || null,
      written_at: written_at || new Date().toISOString(),
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Await embedding within request context (cookies stay valid)
  let isEmbedded = false;
  try {
    await embedAndStore(data.id, content.trim());
    isEmbedded = true;
  } catch (err) {
    console.error("Embedding failed for diary", data.id, err);
  }

  return NextResponse.json({ data: { ...data, is_embedded: isEmbedded } }, { status: 201 });
}
