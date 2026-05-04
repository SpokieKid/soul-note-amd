-- =============================================================
-- LingJi LocalSoul · 本地端 SQLite schema
-- 单用户、本地、不做 RLS。Supabase 表的最小镜像 + 灵签产出表 +
-- sqlite-vec 向量虚拟表。
-- =============================================================

-- 同步元数据：每张镜像表只记一行 last_synced_at
CREATE TABLE IF NOT EXISTS sync_state (
  table_name   TEXT PRIMARY KEY,
  last_synced  TEXT NOT NULL
);

-- diary 镜像（仅消费侧需要的列）
CREATE TABLE IF NOT EXISTS diary_entries (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  content      TEXT NOT NULL,
  mood         TEXT,
  mood_score   REAL,
  word_count   INTEGER,
  written_at   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  is_embedded  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS diary_entries_written_idx ON diary_entries(written_at DESC);

-- checkin 镜像
CREATE TABLE IF NOT EXISTS checkins (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  mood         TEXT,
  gratitude    TEXT,
  streak_count INTEGER,
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS checkins_created_idx ON checkins(created_at DESC);

-- 灵签产出（每天一行，date 唯一）
CREATE TABLE IF NOT EXISTS soul_notes (
  date            TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL,
  body            TEXT NOT NULL,
  themes          TEXT NOT NULL,
  piercing_quote  TEXT,
  mood_arc        TEXT,
  echo_from_past  TEXT,
  portrait_path   TEXT,
  model           TEXT NOT NULL,
  generated_at    TEXT NOT NULL,
  raw_json        TEXT NOT NULL
);

-- sqlite-vec 虚拟表，向量维度由调用方在初始化时按 EMBED_DIM 注入。
-- 见 agent/db.ts → applySchema() 会根据当前 embedding 模型替换 {{EMBED_DIM}}。
CREATE VIRTUAL TABLE IF NOT EXISTS vec_diary USING vec0(
  diary_id  TEXT PRIMARY KEY,
  embedding FLOAT[{{EMBED_DIM}}]
);
