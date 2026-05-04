/**
 * [INPUT]: LlmConfig (baseUrl/model)；OpenAI 兼容 server，默认指向 LMStudio
 * [OUTPUT]: chatJson() — 强制 JSON mode 的 chat completion
 * [POS]: GPU 主反思通道入口；NPU 走同协议，仅切 baseUrl
 * [PROTOCOL]: 与上层 lib/openrouter.ts 形状对齐，便于后续 Tauri 壳通过 IPC 复用
 */

import type { LlmConfig } from "./types.js";

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function chatJson<T>(
  cfg: LlmConfig,
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number } = {}
): Promise<T> {
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: cfg.model,
      messages,
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 1500,
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) {
    throw new Error(`LLM ${cfg.baseUrl} ${res.status}: ${await res.text()}`);
  }
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: unknown } }> };
  const raw = data.choices?.[0]?.message?.content;
  if (typeof raw !== "string") throw new Error("LLM returned no content");
  return JSON.parse(raw) as T;
}
