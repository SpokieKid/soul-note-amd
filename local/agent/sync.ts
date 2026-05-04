/**
 * [INPUT]: SUPABASE_URL + SUPABASE_SERVICE_KEY (或 anon key + user JWT)；本地 SQLite
 * [OUTPUT]: syncFromSupabase() — 增量把 diary_entries / checkins 镜像到本地
 * [POS]: 单向 (云 → 端) 同步通道；本地新增的 soul_notes 默认不回传
 * [PROTOCOL]: 仅依赖 SQL 字段名；上层云端 schema 改动需同步 db/schema.sql
 *             幂等：以 sync_state.last_synced 作为 created_at 高水位；--full 全量重拉
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { DB } from "./db.js";
import { upsertDiary, storeDiaryEmbedding } from "./db.js";
import { createEmbedding } from "./embed.js";
import type { DiaryEntry, LlmConfig } from "./types.js";

export interface SyncOptions {
  url: string;
  key: string;
  userId: string;
  full?: boolean;
  embedNew?: boolean;
}

export interface SyncResult {
  diariesPulled: number;
  diariesEmbedded: number;
  checkinsPulled: number;
  watermark: string;
}

const EPOCH = "1970-01-01T00:00:00.000Z";

function readWatermark(db: DB, table: string, full: boolean): string {
  if (full) return EPOCH;
  const row = db.prepare(`SELECT last_synced FROM sync_state WHERE table_name = ?`).get(table) as
    | { last_synced: string }
    | undefined;
  return row?.last_synced ?? EPOCH;
}

function writeWatermark(db: DB, table: string, iso: string) {
  db.prepare(
    `INSERT INTO sync_state (table_name, last_synced) VALUES (?, ?)
     ON CONFLICT(table_name) DO UPDATE SET last_synced = excluded.last_synced`
  ).run(table, iso);
}

async function pullDiaries(
  sb: SupabaseClient,
  db: DB,
  cfg: LlmConfig | null,
  userId: string,
  since: string,
  embedNew: boolean
): Promise<{ pulled: number; embedded: number; maxCreatedAt: string }> {
  let pulled = 0;
  let embedded = 0;
  let maxCreatedAt = since;
  const PAGE = 200;
  let offset = 0;

  while (true) {
    const { data, error } = await sb
      .from("diary_entries")
      .select("id, user_id, content, mood, mood_score, word_count, written_at, created_at")
      .eq("user_id", userId)
      .gt("created_at", since)
      .order("created_at", { ascending: true })
      .range(offset, offset + PAGE - 1);

    if (error) throw new Error(`supabase diary_entries: ${error.message}`);
    if (!data || data.length === 0) break;

    for (const row of data) {
      const e: DiaryEntry = {
        id: row.id as string,
        userId: row.user_id as string,
        content: row.content as string,
        mood: (row.mood as string | null) ?? null,
        moodScore: (row.mood_score as number | null) ?? null,
        wordCount: (row.word_count as number | null) ?? null,
        writtenAt: row.written_at as string,
      };
      upsertDiary(db, e);
      pulled++;
      if (embedNew && cfg) {
        try {
          const v = await createEmbedding(cfg, e.content);
          storeDiaryEmbedding(db, e.id, v);
          embedded++;
        } catch (err) {
          process.stderr.write(`[sync] embed failed for ${e.id}: ${err instanceof Error ? err.message : err}\n`);
        }
      }
      const ca = row.created_at as string;
      if (ca > maxCreatedAt) maxCreatedAt = ca;
    }

    if (data.length < PAGE) break;
    offset += PAGE;
  }

  return { pulled, embedded, maxCreatedAt };
}

async function pullCheckins(
  sb: SupabaseClient,
  db: DB,
  userId: string,
  since: string
): Promise<{ pulled: number; maxCreatedAt: string }> {
  let pulled = 0;
  let maxCreatedAt = since;
  const PAGE = 200;
  let offset = 0;

  const stmt = db.prepare(
    `INSERT INTO checkins (id, user_id, mood, gratitude, streak_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       mood=excluded.mood, gratitude=excluded.gratitude, streak_count=excluded.streak_count`
  );

  while (true) {
    const { data, error } = await sb
      .from("checkins")
      .select("id, user_id, mood, gratitude, streak_count, created_at")
      .eq("user_id", userId)
      .gt("created_at", since)
      .order("created_at", { ascending: true })
      .range(offset, offset + PAGE - 1);

    if (error) throw new Error(`supabase checkins: ${error.message}`);
    if (!data || data.length === 0) break;

    for (const row of data) {
      stmt.run(
        row.id as string,
        row.user_id as string,
        (row.mood as string | null) ?? null,
        (row.gratitude as string | null) ?? null,
        (row.streak_count as number | null) ?? null,
        row.created_at as string
      );
      pulled++;
      const ca = row.created_at as string;
      if (ca > maxCreatedAt) maxCreatedAt = ca;
    }

    if (data.length < PAGE) break;
    offset += PAGE;
  }

  return { pulled, maxCreatedAt };
}

export async function syncFromSupabase(
  db: DB,
  cfg: LlmConfig | null,
  opts: SyncOptions
): Promise<SyncResult> {
  const sb = createClient(opts.url, opts.key, { auth: { persistSession: false } });
  const sinceDiary = readWatermark(db, "diary_entries", opts.full ?? false);
  const sinceCheckin = readWatermark(db, "checkins", opts.full ?? false);

  const d = await pullDiaries(sb, db, cfg, opts.userId, sinceDiary, opts.embedNew ?? true);
  const c = await pullCheckins(sb, db, opts.userId, sinceCheckin);

  if (d.maxCreatedAt > sinceDiary) writeWatermark(db, "diary_entries", d.maxCreatedAt);
  if (c.maxCreatedAt > sinceCheckin) writeWatermark(db, "checkins", c.maxCreatedAt);

  return {
    diariesPulled: d.pulled,
    diariesEmbedded: d.embedded,
    checkinsPulled: c.pulled,
    watermark: d.maxCreatedAt > c.maxCreatedAt ? d.maxCreatedAt : c.maxCreatedAt,
  };
}
