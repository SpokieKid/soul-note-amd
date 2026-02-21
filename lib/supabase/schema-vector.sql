-- =============================================================
-- LingJi (灵记) Database Schema - Part 2: pgvector Setup
-- Run this AFTER enabling pgvector in Supabase Dashboard:
--   Database → Extensions → Search "vector" → Enable
-- =============================================================

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Add embedding column to diary_entries
ALTER TABLE diary_entries
  ADD COLUMN IF NOT EXISTS embedding vector(1536);

-- Track embedding status for UI indicator
ALTER TABLE diary_entries
  ADD COLUMN IF NOT EXISTS is_embedded boolean DEFAULT false;

-- HNSW index for cosine similarity search
-- (IVFFlat with lists=100 breaks on small datasets — probes=1 default
-- means only 1/100 lists checked, missing most entries)
CREATE INDEX IF NOT EXISTS diary_entries_embedding_idx
  ON diary_entries
  USING hnsw (embedding vector_cosine_ops);

-- Semantic diary search RPC
CREATE OR REPLACE FUNCTION match_diary_entries(
  query_embedding vector(1536),
  match_threshold float DEFAULT 0.5,
  match_count int DEFAULT 5,
  p_user_id uuid DEFAULT NULL
) RETURNS TABLE (
  id uuid,
  content text,
  mood text,
  written_at timestamptz,
  similarity float
) AS $$
  SELECT
    d.id,
    d.content,
    d.mood,
    d.written_at,
    1 - (d.embedding <=> query_embedding) AS similarity
  FROM diary_entries d
  WHERE d.user_id = p_user_id
    AND d.embedding IS NOT NULL
    AND 1 - (d.embedding <=> query_embedding) > match_threshold
  ORDER BY d.embedding <=> query_embedding
  LIMIT match_count;
$$ LANGUAGE sql STABLE;
