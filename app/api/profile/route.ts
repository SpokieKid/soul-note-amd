/**
 * [INPUT]: Depends on lib/supabase/server
 * [OUTPUT]: GET (user info), DELETE (remove all user data)
 * [POS]: Profile API — account info retrieval and account deletion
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

  return NextResponse.json({
    data: {
      email: user.email,
      created_at: user.created_at,
    },
  });
}

export async function DELETE() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const uid = user.id;

  // Delete messages via user's conversations
  const { data: convos } = await supabase
    .from("conversations")
    .select("id")
    .eq("user_id", uid);

  if (convos && convos.length > 0) {
    const convoIds = convos.map((c) => c.id);
    await supabase.from("messages").delete().in("conversation_id", convoIds);
  }

  // Delete remaining user data in dependency order
  const tables = [
    "conversations",
    "checkins",
    "achievements",
    "diary_entries",
    "profiles",
  ] as const;

  for (const table of tables) {
    const { error } = await supabase.from(table).delete().eq("user_id", uid);
    if (error) {
      console.error(`Failed to delete from ${table}:`, error.message);
    }
  }

  return NextResponse.json({ data: { deleted: true } });
}
