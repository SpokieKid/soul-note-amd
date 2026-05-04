/**
 * [INPUT]: openDb 返回的 DB 实例；查询文本
 * [OUTPUT]: searchDiaries() — 按 sqlite-vec KNN 召回历史日记
 * [POS]: RAG 召回唯一入口；与 lib/retrieval.ts 在云端形状对齐
 * [PROTOCOL]: 仅暴露纯函数；不持有 DB
 */

import type { DB } from "./db.js";
import { createEmbedding } from "./embed.js";
import type { DiaryMatch, LlmConfig } from "./types.js";

export async function searchDiaries(
  db: DB,
  cfg: LlmConfig,
  userId: string,
  query: string,
  k = 5,
  excludeAfter?: string
): Promise<DiaryMatch[]> {
  const queryVec = await createEmbedding(cfg, query);
  const blob = Buffer.from(new Float32Array(queryVec).buffer);

  const rows = db.prepare(
    `SELECT d.id, d.user_id AS userId, d.content, d.mood, d.mood_score AS moodScore,
            d.word_count AS wordCount, d.written_at AS writtenAt,
            v.distance AS distance
     FROM vec_diary v
     JOIN diary_entries d ON d.id = v.diary_id
     WHERE v.embedding MATCH ? AND k = ?
       AND d.user_id = ?
       ${excludeAfter ? "AND d.written_at < ?" : ""}
     ORDER BY v.distance ASC`
  ).all(...(excludeAfter ? [blob, k, userId, excludeAfter] : [blob, k, userId])) as Array<
    Record<string, unknown> & { distance: number }
  >;

  return rows.map((r) => ({
    id: r.id as string,
    userId: r.userId as string,
    content: r.content as string,
    mood: r.mood as string | null,
    moodScore: r.moodScore as number | null,
    wordCount: r.wordCount as number | null,
    writtenAt: r.writtenAt as string,
    similarity: 1 - r.distance,
  }));
}
