/**
 * [INPUT]: Depends on lib/openrouter's createEmbedding, lib/supabase/server
 * [OUTPUT]: Exports embedAndStore(), for vectorizing diary entries
 * [POS]: Embedding pipeline — bridges OpenRouter embeddings with Supabase pgvector
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { createEmbedding } from "@/lib/openrouter";
import { createServerClient } from "@/lib/supabase/server";

/**
 * Generate embedding for a diary entry and store it in pgvector.
 */
export async function embedAndStore(diaryId: string, content: string) {
  const embedding = await createEmbedding(content);
  const supabase = await createServerClient();

  const { error } = await supabase
    .from("diary_entries")
    .update({ embedding: embedding as unknown as string, is_embedded: true })
    .eq("id", diaryId);

  if (error) {
    throw new Error(`Failed to store embedding: ${error.message}`);
  }

  return embedding;
}
