/**
 * Re-embed all diary entries that have NULL or invalid embeddings.
 * Uses Supabase JS + OpenRouter directly (no Next.js dependency).
 *
 * Usage: npx tsx --env-file=.env scripts/reembed-diaries.ts
 */
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY!;

if (!SUPABASE_URL || !SUPABASE_KEY || !OPENROUTER_KEY) {
  console.error("Missing env vars. Check .env.local");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function createEmbedding(text: string): Promise<number[]> {
  const res = await fetch("https://openrouter.ai/api/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENROUTER_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/text-embedding-3-small",
      input: text,
    }),
  });

  if (!res.ok) {
    throw new Error(`Embedding API error: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  return data.data[0].embedding;
}

async function main() {
  // Authenticate — script needs a valid session to pass RLS
  const email = process.env.REEMBED_USER_EMAIL;
  const password = process.env.REEMBED_USER_PASSWORD;

  if (!email || !password) {
    console.error("Set REEMBED_USER_EMAIL and REEMBED_USER_PASSWORD in .env");
    process.exit(1);
  }

  const { error: authErr } = await supabase.auth.signInWithPassword({ email, password });
  if (authErr) {
    console.error("Auth failed:", authErr.message);
    process.exit(1);
  }

  // Fetch all diaries with NULL embedding
  const { data: entries, error: fetchErr } = await supabase
    .from("diary_entries")
    .select("id, content")
    .is("embedding", null)
    .order("created_at", { ascending: true });

  if (fetchErr) {
    console.error("Fetch failed:", fetchErr.message);
    process.exit(1);
  }

  if (!entries || entries.length === 0) {
    console.log("All diary entries already have embeddings. Nothing to do.");
    return;
  }

  console.log(`Found ${entries.length} entries to re-embed.\n`);

  let success = 0;
  let failed = 0;

  for (const entry of entries) {
    const preview = entry.content.slice(0, 40).replace(/\n/g, " ");

    try {
      const embedding = await createEmbedding(entry.content);

      const { error: updateErr } = await supabase
        .from("diary_entries")
        .update({ embedding: embedding as unknown as string, is_embedded: true })
        .eq("id", entry.id);

      if (updateErr) throw new Error(updateErr.message);

      success++;
      console.log(`  [${success}/${entries.length}] ${preview}...`);
    } catch (err) {
      failed++;
      console.error(`  FAIL ${entry.id}: ${err}`);
    }

    // Rate limit: ~200ms between calls
    await new Promise((r) => setTimeout(r, 200));
  }

  console.log(`\nDone. ${success} embedded, ${failed} failed.`);
}

main();
