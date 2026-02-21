/**
 * [INPUT]: Depends on lib/supabase/server, lib/embedding
 * [OUTPUT]: GET (single diary), PUT (update), DELETE
 * [POS]: Individual diary entry operations
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { embedAndStore } from "@/lib/embedding";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("diary_entries")
    .select("id, content, source, mood, mood_score, word_count, tags, images, weather, location, written_at, created_at")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  return NextResponse.json({ data });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { content, mood, tags, images, weather, location, written_at } = body;

  const updates: Record<string, unknown> = {};
  if (content !== undefined) {
    updates.content = content.trim();
    updates.word_count = content.trim().length;
  }
  if (mood !== undefined) updates.mood = mood;
  if (tags !== undefined) updates.tags = tags;
  if (images !== undefined) updates.images = images;
  if (weather !== undefined) updates.weather = weather;
  if (location !== undefined) updates.location = location;
  if (written_at !== undefined) updates.written_at = written_at;

  const { data, error } = await supabase
    .from("diary_entries")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Re-vectorize if content changed
  if (content) {
    try {
      await embedAndStore(data.id, content.trim());
    } catch (err) {
      console.error("Re-embedding failed for diary", data.id, err);
    }
  }

  return NextResponse.json({ data });
}

export async function PATCH(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("diary_entries")
    .select("id, content")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Diary not found" }, { status: 404 });
  }

  try {
    await embedAndStore(data.id, data.content);
    return NextResponse.json({ is_embedded: true });
  } catch (err) {
    console.error("Re-embed failed:", err);
    return NextResponse.json({ error: "Embedding failed" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { error } = await supabase
    .from("diary_entries")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
