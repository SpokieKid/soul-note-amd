/**
 * [INPUT]: NpuConfig（默认指向 Lemonade Server :13305）+ 当日日记拼接文本
 * [OUTPUT]: draftThemes() — 让 NPU 上的小模型快速产出 3-5 个主题词 + 一句白描
 * [POS]: GPU 主反思的"预热草稿"通道；plan §4 步骤 3
 * [PROTOCOL]: 同 llm.ts 的 OpenAI-compatible 形状；失败必须返回 null（不拖累主流程）
 */

import type { LlmConfig } from "./types.js";

export interface NpuConfig {
  baseUrl: string;
  model: string;
}

export interface NpuDraft {
  themes: string[];
  oneLine: string;
}

const DRAFT_SYSTEM = `你只做一件事：从下面的日记里抽 3-5 个主题词（每个 2-4 字）和一句白描总结（≤30字）。
严格 JSON 输出：{"themes": ["..."], "oneLine": "..."}。不要多余文字。`;

export async function draftThemes(cfg: NpuConfig, dayText: string): Promise<NpuDraft | null> {
  const trimmed = dayText.trim();
  if (!trimmed) return null;
  try {
    const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: cfg.model,
        messages: [
          { role: "system", content: DRAFT_SYSTEM },
          { role: "user", content: trimmed.slice(0, 3000) },
        ],
        temperature: 0.4,
        max_tokens: 200,
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) {
      process.stderr.write(`[npu] draft ${res.status}: ${await res.text()}\n`);
      return null;
    }
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: unknown } }> };
    const raw = data.choices?.[0]?.message?.content;
    if (typeof raw !== "string") return null;
    const parsed = JSON.parse(raw) as Partial<NpuDraft>;
    if (!Array.isArray(parsed.themes) || typeof parsed.oneLine !== "string") return null;
    return {
      themes: parsed.themes.filter((t): t is string => typeof t === "string").slice(0, 5),
      oneLine: parsed.oneLine,
    };
  } catch (err) {
    process.stderr.write(`[npu] draft unavailable: ${err instanceof Error ? err.message : err}\n`);
    return null;
  }
}

export function npuFromLlmConfig(cfg: LlmConfig | null): NpuConfig | null {
  if (!cfg) return null;
  return { baseUrl: cfg.baseUrl, model: cfg.model };
}
