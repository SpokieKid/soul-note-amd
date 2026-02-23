/**
 * [INPUT]: Depends on lib/supabase/server, lib/trial
 * [OUTPUT]: GET — returns current user's trial status (plan, usage, limits)
 * [POS]: Read-only status endpoint consumed by frontend progress displays
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { getTrialStatus } from "@/lib/trial";

export async function GET() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const status = await getTrialStatus(supabase, user.id);

  return NextResponse.json(status);
}
