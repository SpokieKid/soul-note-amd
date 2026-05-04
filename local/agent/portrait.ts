/**
 * [INPUT]: SoulNote (themes + moodArc) + PortraitConfig（默认 Amuse / OpenAI 兼容图像 API）
 * [OUTPUT]: renderPortrait() — 保存 1024×1024 PNG 到 ~/灵记/灵签画/YYYY-MM-DD.png，返回路径
 * [POS]: P5 NPU 文生图通道；plan §4 步骤 6
 * [PROTOCOL]: 失败必须返回 null（"失图不失文"原则，见 plan §4 末尾）
 *             prompt 翻译用本地小模型亦可；这里先用确定性映射，无外部依赖
 */

import { writeFile, mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { SoulNote } from "./types.js";

export interface PortraitConfig {
  baseUrl: string;
  model: string;
  size?: "512x512" | "768x768" | "1024x1024";
  steps?: number;
}

const PALETTE: Record<string, string> = {
  happy: "warm golden light, soft sunrise hues",
  calm: "muted teal, gentle morning fog",
  grateful: "honey amber, scattered window light",
  excited: "vivid coral and gold, dappled motion",
  anxious: "cool slate blue, restless brushwork",
  sad: "deep indigo, rain-blurred glass",
  angry: "smoldering rust, charcoal smoke",
  tired: "dusty lavender, dim incandescent",
};

function moodPhrase(mood: string | null): string {
  if (!mood) return "soft neutral palette";
  return PALETTE[mood] ?? "soft neutral palette";
}

export function buildSdxlPrompt(note: SoulNote): string {
  const themes = note.themes.slice(0, 5).join(", ");
  const arc = note.moodArc;
  const palette = arc
    ? `${moodPhrase(arc.from)} drifting into ${moodPhrase(arc.to)}`
    : "soft neutral palette";
  return [
    "an introspective journal illustration in the style of late 19th century lithograph",
    `meditating on: ${themes}`,
    palette,
    "loose ink lines, paper grain, no text, no characters' faces, single quiet object or landscape",
  ].join(", ");
}

const DEFAULT_NEGATIVE = "text, watermark, signature, deformed, extra limbs, multiple subjects, busy composition";

async function ensureDir(path: string) {
  await mkdir(path, { recursive: true });
}

function defaultOutDir(): string {
  return join(homedir(), "灵记", "灵签画");
}

export async function renderPortrait(
  cfg: PortraitConfig,
  note: SoulNote,
  outDir: string = defaultOutDir()
): Promise<string | null> {
  const prompt = buildSdxlPrompt(note);
  try {
    const res = await fetch(`${cfg.baseUrl}/images/generations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: cfg.model,
        prompt,
        size: cfg.size ?? "1024x1024",
        n: 1,
        response_format: "b64_json",
        // Below: non-OpenAI extensions accepted by Amuse / SD.Next / Lemonade
        negative_prompt: DEFAULT_NEGATIVE,
        steps: cfg.steps ?? 4,
      }),
    });
    if (!res.ok) {
      process.stderr.write(`[portrait] ${res.status}: ${await res.text()}\n`);
      return null;
    }
    const data = (await res.json()) as { data?: Array<{ b64_json?: unknown }> };
    const b64 = data.data?.[0]?.b64_json;
    if (typeof b64 !== "string") {
      process.stderr.write(`[portrait] no b64_json in response\n`);
      return null;
    }
    await ensureDir(outDir);
    const out = join(outDir, `${note.date}.png`);
    await writeFile(out, Buffer.from(b64, "base64"));
    return out;
  } catch (err) {
    process.stderr.write(`[portrait] unavailable: ${err instanceof Error ? err.message : err}\n`);
    return null;
  }
}
