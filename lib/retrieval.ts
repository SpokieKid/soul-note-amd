/**
 * [INPUT]: Depends on lib/openrouter's createEmbedding, lib/supabase/server
 * [OUTPUT]: Exports searchDiaries() for semantic diary retrieval
 * [POS]: RAG retrieval layer — finds relevant diary entries for AI conversations
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { createEmbedding } from "@/lib/openrouter";
import { createServerClient } from "@/lib/supabase/server";

interface DiaryMatch {
  id: string;
  content: string;
  mood: string | null;
  written_at: string;
  similarity: number;
}

/**
 * Search diary entries by semantic similarity using pgvector.
 */
export async function searchDiaries(
  userId: string,
  query: string,
  matchCount = 5,
  threshold = 0.5
): Promise<DiaryMatch[]> {
  const queryEmbedding = await createEmbedding(query);
  const supabase = await createServerClient();

  // PostgREST can't cast JSON arrays to pgvector for RPC params —
  // pass as pgvector text format "[0.1,0.2,...]" which PostgreSQL casts via text input
  const vectorStr = `[${queryEmbedding.join(",")}]`;

  const { data, error } = await supabase.rpc("match_diary_entries", {
    query_embedding: vectorStr,
    match_threshold: threshold,
    match_count: matchCount,
    p_user_id: userId,
  });

  if (error) {
    throw new Error(`Diary search failed: ${error.message}`);
  }

  return (data ?? []) as DiaryMatch[];
}
