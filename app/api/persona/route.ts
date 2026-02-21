/**
 * [INPUT]: Depends on lib/supabase/server
 * [OUTPUT]: GET (list personas), POST (create custom persona)
 * [POS]: AI persona management endpoint
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Fetch presets + user's custom personas
  const query = supabase
    .from("ai_personas")
    .select("id, name, description, emoji, avatar_url, is_preset")
    .order("is_preset", { ascending: false })
    .order("created_at", { ascending: true });

  if (user) {
    query.or(`is_preset.eq.true,creator_id.eq.${user.id}`);
  } else {
    query.eq("is_preset", true);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { name, description, systemPrompt, emoji } = await request.json();

  if (!name || !systemPrompt) {
    return NextResponse.json(
      { error: "Name and system prompt are required" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("ai_personas")
    .insert({
      name,
      description: description || null,
      system_prompt: systemPrompt,
      emoji: emoji || "✨",
      is_preset: false,
      creator_id: user.id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data }, { status: 201 });
}
