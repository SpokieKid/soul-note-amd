/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 公共类型 — DiaryEntry, SoulNote, ...
 * [POS]: agent/ 内所有模块共享的形状定义
 * [PROTOCOL]: 修改字段需同步 db/schema.sql 与 prompt.ts 的 JSON schema
 */

export interface DiaryEntry {
  id: string;
  userId: string;
  content: string;
  mood: string | null;
  moodScore: number | null;
  wordCount: number | null;
  writtenAt: string;
}

export interface DiaryMatch extends DiaryEntry {
  similarity: number;
}

export interface SoulNote {
  date: string;
  body: string;
  themes: string[];
  piercingQuote: string | null;
  moodArc: { from: string | null; to: string | null; drift: string } | null;
  echoFromPast: string | null;
}

export interface LlmConfig {
  baseUrl: string;
  model: string;
  embeddingModel: string;
  embeddingDim: number;
}
