/**
 * [INPUT]: 文件系统 + sqlite-vec 扩展；schema.sql
 * [OUTPUT]: openDb(), upsertDiary(), storeDiaryEmbedding(), insertSoulNote(),
 *          selectDiariesInRange(), selectDiaryById()
 * [POS]: 唯一 SQLite 适配器；其它模块禁止直接持有 Database 实例
 * [PROTOCOL]: 改 schema.sql 后需同步检查此文件的 prepared statements
 */

import Database from "better-sqlite3";
import * as sqliteVec from "sqlite-vec";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { DiaryEntry, SoulNote } from "./types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = join(__dirname, "..", "db", "schema.sql");

export type DB = Database.Database;

export function openDb(path: string, embeddingDim: number): DB {
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  sqliteVec.load(db);

  const schema = readFileSync(SCHEMA_PATH, "utf-8").replace(/{{EMBED_DIM}}/g, String(embeddingDim));
  db.exec(schema);
  return db;
}

export function upsertDiary(db: DB, e: DiaryEntry) {
  db.prepare(
    `INSERT INTO diary_entries (id, user_id, content, mood, mood_score, word_count, written_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       content=excluded.content, mood=excluded.mood, mood_score=excluded.mood_score,
       word_count=excluded.word_count, written_at=excluded.written_at`
  ).run(
    e.id,
    e.userId,
    e.content,
    e.mood,
    e.moodScore,
    e.wordCount,
    e.writtenAt,
    new Date().toISOString()
  );
}

export function storeDiaryEmbedding(db: DB, diaryId: string, embedding: number[]) {
  const blob = Buffer.from(new Float32Array(embedding).buffer);
  db.prepare(`INSERT OR REPLACE INTO vec_diary (diary_id, embedding) VALUES (?, ?)`).run(diaryId, blob);
  db.prepare(`UPDATE diary_entries SET is_embedded = 1 WHERE id = ?`).run(diaryId);
}

export function selectDiariesInRange(db: DB, userId: string, fromIso: string, toIso: string): DiaryEntry[] {
  const rows = db.prepare(
    `SELECT id, user_id AS userId, content, mood, mood_score AS moodScore, word_count AS wordCount, written_at AS writtenAt
     FROM diary_entries
     WHERE user_id = ? AND written_at >= ? AND written_at < ?
     ORDER BY written_at ASC`
  ).all(userId, fromIso, toIso);
  return rows as DiaryEntry[];
}

export function selectDiaryById(db: DB, id: string): DiaryEntry | null {
  const row = db.prepare(
    `SELECT id, user_id AS userId, content, mood, mood_score AS moodScore, word_count AS wordCount, written_at AS writtenAt
     FROM diary_entries WHERE id = ?`
  ).get(id);
  return (row as DiaryEntry | undefined) ?? null;
}

export function insertSoulNote(db: DB, userId: string, model: string, note: SoulNote, portraitPath: string | null) {
  db.prepare(
    `INSERT INTO soul_notes (date, user_id, body, themes, piercing_quote, mood_arc, echo_from_past,
                              portrait_path, model, generated_at, raw_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET
       body=excluded.body, themes=excluded.themes, piercing_quote=excluded.piercing_quote,
       mood_arc=excluded.mood_arc, echo_from_past=excluded.echo_from_past,
       portrait_path=excluded.portrait_path, model=excluded.model,
       generated_at=excluded.generated_at, raw_json=excluded.raw_json`
  ).run(
    note.date,
    userId,
    note.body,
    JSON.stringify(note.themes),
    note.piercingQuote,
    note.moodArc ? JSON.stringify(note.moodArc) : null,
    note.echoFromPast,
    portraitPath,
    model,
    new Date().toISOString(),
    JSON.stringify(note)
  );
}
