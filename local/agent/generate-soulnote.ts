/**
 * [INPUT]: CLI args + LMStudio HTTP server + 本地 SQLite (+ 可选 Supabase / NPU / Amuse)
 * [OUTPUT]: P1+P4 入口 — 跑通"昨日日记 → 灵签 JSON (+画像)"流水线
 * [POS]: 编排器；后续 Tauri 壳的调度器会直接调本文件导出的 generateSoulNote()
 * [PROTOCOL]: 不写 stderr 之外的副作用，便于被 IPC / scheduler 包裹
 */

import { parseArgs } from "node:util";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { mkdirSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

// 自动加载 ./.env 与 ../.env（local/.env），无则静默跳过。
// 用 Node 22+ 的 process.loadEnvFile（不污染顶层 import 顺序）。
for (const envPath of [".env", join(import.meta.dirname ?? "", "..", ".env")]) {
  if (existsSync(envPath)) {
    try { process.loadEnvFile(envPath); break; } catch {}
  }
}
import {
  openDb,
  upsertDiary,
  storeDiaryEmbedding,
  selectDiariesInRange,
  insertSoulNote,
  type DB,
} from "./db.js";
import { createEmbedding } from "./embed.js";
import { searchDiaries } from "./retrieve.js";
import { chatJson } from "./llm.js";
import { buildSoulNoteMessages } from "./prompt.js";
import { draftThemes, type NpuConfig } from "./llm-npu.js";
import { renderPortrait, type PortraitConfig } from "./portrait.js";
import { syncFromSupabase } from "./sync.js";
import type { DiaryEntry, LlmConfig, SoulNote } from "./types.js";

interface Cli {
  diaryFile?: string;
  date?: string;
  userId: string;
  baseUrl: string;
  model: string;
  embeddingModel: string;
  embeddingDim: number;
  dbPath: string;
  npuBaseUrl?: string;
  npuModel?: string;
  noNpu: boolean;
  portraitBaseUrl?: string;
  portraitModel?: string;
  portraitOutDir?: string;
  noPortrait: boolean;
  sync: boolean;
  syncFull: boolean;
}

function parseCli(): Cli {
  // 优先级：CLI 参数 > 环境变量 (LINGJI_*) > 内置默认。
  // .env 由调用方负责加载（推荐 `npx tsx --env-file=.env agent/generate-soulnote.ts`，
  // 或被 scheduler.ts 调用时已经在 process.env）。
  const env = process.env;
  const { values } = parseArgs({
    options: {
      "diary-file": { type: "string" },
      "date": { type: "string" },
      "user-id": { type: "string" },
      "base-url": { type: "string" },
      "model": { type: "string" },
      "embedding-model": { type: "string" },
      "embedding-dim": { type: "string" },
      "db-path": { type: "string" },
      "npu-base-url": { type: "string" },
      "npu-model": { type: "string" },
      "no-npu": { type: "boolean", default: false },
      "portrait-base-url": { type: "string" },
      "portrait-model": { type: "string" },
      "portrait-out-dir": { type: "string" },
      "no-portrait": { type: "boolean", default: false },
      "sync": { type: "boolean", default: false },
      "sync-full": { type: "boolean", default: false },
    },
  });
  const home = join(homedir(), ".lingji");
  if (!existsSync(home)) mkdirSync(home, { recursive: true });
  return {
    diaryFile: values["diary-file"],
    date: values["date"],
    userId: values["user-id"] ?? env.LINGJI_USER_ID ?? "local",
    baseUrl: values["base-url"] ?? env.LINGJI_LLM_BASE_URL ?? "http://localhost:13305/v1",
    model: values["model"] ?? env.LINGJI_LLM_MODEL ?? "Qwen3-Next-80B-A3B-Instruct-GGUF",
    embeddingModel: values["embedding-model"] ?? env.LINGJI_EMBED_MODEL ?? "nomic-embed-text-v1-GGUF",
    embeddingDim: parseInt(values["embedding-dim"] ?? env.LINGJI_EMBED_DIM ?? "768", 10),
    dbPath: values["db-path"] ?? env.LINGJI_DB_PATH ?? join(home, "local.db"),
    npuBaseUrl: values["npu-base-url"] ?? env.LINGJI_NPU_BASE_URL ?? "http://localhost:13305/v1",
    npuModel: values["npu-model"] ?? env.LINGJI_NPU_MODEL ?? "Qwen3-1.7B-NPU",
    noNpu: values["no-npu"]! || !!env.LINGJI_NPU_DISABLED,
    portraitBaseUrl: values["portrait-base-url"] ?? env.LINGJI_PORTRAIT_BASE_URL ?? "http://localhost:13305/v1",
    portraitModel: values["portrait-model"] ?? env.LINGJI_PORTRAIT_MODEL ?? "stabilityai/sdxl-turbo",
    portraitOutDir: values["portrait-out-dir"] ?? env.LINGJI_PORTRAIT_DIR,
    noPortrait: values["no-portrait"]! || !!env.LINGJI_PORTRAIT_DISABLED,
    sync: values["sync"]!,
    syncFull: values["sync-full"]!,
  };
}

function yesterdayIso(now = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function dayBoundaries(dateIso: string): { from: string; to: string } {
  const from = new Date(`${dateIso}T00:00:00.000Z`);
  const to = new Date(from);
  to.setUTCDate(to.getUTCDate() + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

async function ingestFromFile(db: DB, cfg: LlmConfig, file: string): Promise<DiaryEntry[]> {
  const raw = JSON.parse(readFileSync(file, "utf-8")) as Array<Partial<DiaryEntry> & { content: string; writtenAt: string }>;
  const out: DiaryEntry[] = [];
  for (const r of raw) {
    const e: DiaryEntry = {
      id: r.id ?? `local-${Buffer.from(r.writtenAt + r.content.slice(0, 32)).toString("base64url").slice(0, 24)}`,
      userId: r.userId ?? "local",
      content: r.content,
      mood: r.mood ?? null,
      moodScore: r.moodScore ?? null,
      wordCount: r.wordCount ?? r.content.length,
      writtenAt: r.writtenAt,
    };
    upsertDiary(db, e);
    const vec = await createEmbedding(cfg, e.content);
    storeDiaryEmbedding(db, e.id, vec);
    out.push(e);
  }
  return out;
}

export interface GenerateOpts {
  npu?: NpuConfig | null;
  portrait?: PortraitConfig | null;
  portraitOutDir?: string;
}

export async function generateSoulNote(
  cfg: LlmConfig,
  db: DB,
  userId: string,
  date: string,
  opts: GenerateOpts = {}
): Promise<{ note: SoulNote; portraitPath: string | null }> {
  const { from, to } = dayBoundaries(date);
  const yesterday = selectDiariesInRange(db, userId, from, to);
  const dayText = yesterday.map((d) => d.content).join("\n");

  // Step 1 (optional NPU draft) — produces seed themes for tighter RAG retrieval
  const draft = opts.npu ? await draftThemes(opts.npu, dayText) : null;
  if (draft) {
    process.stderr.write(`[npu-draft] themes=${draft.themes.join("/")} oneLine="${draft.oneLine}"\n`);
  }

  // Step 2 — RAG seed: prefer NPU draft themes (focused) over raw concatenation
  const seed = draft?.themes.length
    ? draft.themes.join(" ") + (draft.oneLine ? "\n" + draft.oneLine : "")
    : dayText.slice(0, 1500) || `${date} 的反思`;
  const echoes = (await searchDiaries(db, cfg, userId, seed, 5, from)).filter(
    (e) => !yesterday.some((y) => y.id === e.id)
  );

  // Step 3 — main GPU reflect
  const messages = buildSoulNoteMessages(date, yesterday, echoes);
  const partial = await chatJson<Omit<SoulNote, "date">>(cfg, messages, { temperature: 0.8, maxTokens: 1200 });
  const note: SoulNote = { ...partial, date };

  // Step 4 (optional) — portrait
  const portraitPath = opts.portrait
    ? await renderPortrait(opts.portrait, note, opts.portraitOutDir)
    : null;

  return { note, portraitPath };
}

async function maybeSync(cli: Cli, db: DB, cfg: LlmConfig) {
  if (!cli.sync) return;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY ?? process.env.SUPABASE_KEY;
  if (!url || !key) {
    process.stderr.write(`[sync] skipped: SUPABASE_URL / SUPABASE_SERVICE_KEY not set\n`);
    return;
  }
  process.stderr.write(`[sync] pulling for user=${cli.userId} full=${cli.syncFull}\n`);
  const r = await syncFromSupabase(db, cfg, {
    url,
    key,
    userId: cli.userId,
    full: cli.syncFull,
    embedNew: true,
  });
  process.stderr.write(
    `[sync] diaries=${r.diariesPulled} embedded=${r.diariesEmbedded} checkins=${r.checkinsPulled} watermark=${r.watermark}\n`
  );
}

async function main() {
  const cli = parseCli();
  const cfg: LlmConfig = {
    baseUrl: cli.baseUrl,
    model: cli.model,
    embeddingModel: cli.embeddingModel,
    embeddingDim: cli.embeddingDim,
  };
  const db = openDb(cli.dbPath, cfg.embeddingDim);

  await maybeSync(cli, db, cfg);

  if (cli.diaryFile) {
    process.stderr.write(`[ingest] ${cli.diaryFile}\n`);
    await ingestFromFile(db, cfg, cli.diaryFile);
  }

  const npu: NpuConfig | null =
    !cli.noNpu && cli.npuBaseUrl && cli.npuModel
      ? { baseUrl: cli.npuBaseUrl, model: cli.npuModel }
      : null;

  const portrait: PortraitConfig | null =
    !cli.noPortrait && cli.portraitBaseUrl && cli.portraitModel
      ? { baseUrl: cli.portraitBaseUrl, model: cli.portraitModel, size: "1024x1024", steps: 4 }
      : null;

  const date = cli.date ?? yesterdayIso();
  process.stderr.write(`[generate] date=${date} model=${cli.model} npu=${!!npu} portrait=${!!portrait}\n`);
  const { note, portraitPath } = await generateSoulNote(cfg, db, cli.userId, date, {
    npu,
    portrait,
    portraitOutDir: cli.portraitOutDir,
  });
  insertSoulNote(db, cli.userId, cli.model, note, portraitPath);
  process.stdout.write(JSON.stringify({ ...note, portraitPath }, null, 2) + "\n");
}

const isMain = process.argv[1] ? import.meta.url === pathToFileURL(process.argv[1]).href : false;
if (isMain) {
  main().catch((err) => {
    process.stderr.write(`[error] ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}
