/**
 * [INPUT]: Depends on lib/supabase/server
 * [OUTPUT]: GET (download all diary entries as JSON)
 * [POS]: Diary export endpoint — returns full diary archive for data portability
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

  const { data, error } = await supabase
    .from("diary_entries")
    .select("content, mood, tags, weather, location, written_at, created_at")
    .eq("user_id", user.id)
    .order("written_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const exported = {
    exported_at: new Date().toISOString(),
    account: user.email,
    total: data?.length ?? 0,
    entries: data ?? [],
  };

  const json = JSON.stringify(exported, null, 2);
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(json, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="lingji-diary-${date}.json"`,
    },
  });
}
