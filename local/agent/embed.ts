/**
 * [INPUT]: LlmConfig.embeddingModel/baseUrl
 * [OUTPUT]: createEmbedding(text) — Float32 向量
 * [POS]: 本地嵌入唯一入口；走 LMStudio /v1/embeddings (OpenAI 兼容)
 * [PROTOCOL]: 与 lib/openrouter.ts.createEmbedding 形状一致
 */

import type { LlmConfig } from "./types.js";

export async function createEmbedding(cfg: LlmConfig, text: string): Promise<number[]> {
  const res = await fetch(`${cfg.baseUrl}/embeddings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: cfg.embeddingModel, input: text }),
  });
  if (!res.ok) {
    throw new Error(`Embed ${cfg.baseUrl} ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as { data?: Array<{ embedding?: number[] }> };
  const v = data.data?.[0]?.embedding;
  if (!Array.isArray(v) || v.length !== cfg.embeddingDim) {
    throw new Error(`embedding dim mismatch: got ${v?.length}, expected ${cfg.embeddingDim}`);
  }
  return v;
}
