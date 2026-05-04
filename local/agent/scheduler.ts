/**
 * [INPUT]: 环境变量（见 lingji 配置块）；本地 SQLite；可选 Supabase / NPU / Amuse
 * [OUTPUT]: 每日定时入口 — Windows Task Scheduler 调起，跑完整流水线一次
 * [POS]: P4 调度器；plan §4 触发器
 * [PROTOCOL]: 严格幂等（按 date PK），失败不写库；以退出码区分
 *             0=成功；1=已生成（跳过）；2=部分成功（无图）；64=配置缺失；非0=运行时错
 */

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// 自动加载 .env（与 generate-soulnote.ts 一致）
for (const envPath of [".env", join(import.meta.dirname ?? "", "..", ".env")]) {
  if (existsSync(envPath)) {
    try { process.loadEnvFile(envPath); break; } catch {}
  }
}
import { generateSoulNote } from "./generate-soulnote.js";
import { openDb, insertSoulNote, type DB } from "./db.js";
import { syncFromSupabase } from "./sync.js";
import type { LlmConfig } from "./types.js";
import type { NpuConfig } from "./llm-npu.js";
import type { PortraitConfig } from "./portrait.js";

const EXIT_OK = 0;
const EXIT_ALREADY = 1;
const EXIT_PARTIAL = 2;
const EXIT_CONFIG = 64;

interface SchedulerConfig {
  userId: string;
  dbPath: string;
  llm: LlmConfig;
  npu: NpuConfig | null;
  portrait: PortraitConfig | null;
  portraitOutDir: string;
  supabase: { url: string; key: string } | null;
}

function loadConfig(): SchedulerConfig | null {
  const home = join(homedir(), ".lingji");
  if (!existsSync(home)) mkdirSync(home, { recursive: true });

  const userId = process.env.LINGJI_USER_ID ?? "local";

  const llm: LlmConfig = {
    // 默认 Lemonade Server (AMD 官方统一总线) :13305 (defaults.json)；走 LM Studio 时改 :1234
    baseUrl: process.env.LINGJI_LLM_BASE_URL ?? "http://localhost:13305/v1",
    // 128GB SKU / 64GB GPU UMA 默认走 80B MoE（落 GPU 池内不动态借）；
    // BIOS 调到 96GB UMA 后可切 gpt-oss-120b；64GB SKU 切 gpt-oss-20b。详见 plan §2.1
    model: process.env.LINGJI_LLM_MODEL ?? "Qwen/Qwen3-Next-80B-A3B",
    embeddingModel: process.env.LINGJI_EMBED_MODEL ?? "nomic-ai/nomic-embed-text-v1.5-GGUF",
    embeddingDim: parseInt(process.env.LINGJI_EMBED_DIM ?? "768", 10),
  };

  const npu: NpuConfig | null = process.env.LINGJI_NPU_DISABLED
    ? null
    : {
        baseUrl: process.env.LINGJI_NPU_BASE_URL ?? "http://localhost:13305/v1",
        model: process.env.LINGJI_NPU_MODEL ?? "Qwen3-1.7B",
      };

  const portrait: PortraitConfig | null = process.env.LINGJI_PORTRAIT_DISABLED
    ? null
    : {
        baseUrl: process.env.LINGJI_PORTRAIT_BASE_URL ?? "http://localhost:13305/v1",
        model: process.env.LINGJI_PORTRAIT_MODEL ?? "stabilityai/sdxl-turbo",
        size: "1024x1024",
        steps: parseInt(process.env.LINGJI_PORTRAIT_STEPS ?? "4", 10) as 4,
      };

  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_KEY ?? process.env.SUPABASE_KEY;
  const supabase = supabaseUrl && supabaseKey ? { url: supabaseUrl, key: supabaseKey } : null;

  return {
    userId,
    dbPath: process.env.LINGJI_DB_PATH ?? join(home, "local.db"),
    llm,
    npu,
    portrait,
    portraitOutDir: process.env.LINGJI_PORTRAIT_DIR ?? join(homedir(), "灵记", "灵签画"),
    supabase,
  };
}

function targetDate(now = new Date()): string {
  // 触发时点为清晨 06:30（plan §4），生成的是"昨日"灵签
  const d = new Date(now);
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function alreadyGenerated(db: DB, userId: string, date: string): boolean {
  const row = db.prepare(`SELECT 1 FROM soul_notes WHERE user_id = ? AND date = ?`).get(userId, date);
  return !!row;
}

function fireToast(title: string, body: string, imagePath: string | null) {
  if (process.platform !== "win32") return;
  // BurntToast (PowerShell module) — best effort. 用户没装就静默失败。
  const args: string[] = [
    "-NoProfile",
    "-NonInteractive",
    "-ExecutionPolicy",
    "Bypass",
    "-Command",
  ];
  const escTitle = title.replace(/'/g, "''");
  const escBody = body.replace(/'/g, "''");
  let psCmd = `if (Get-Module -ListAvailable -Name BurntToast) {`;
  if (imagePath && existsSync(imagePath)) {
    const escImg = imagePath.replace(/'/g, "''");
    psCmd += ` New-BurntToastNotification -Text '${escTitle}','${escBody}' -AppLogo '${escImg}'`;
  } else {
    psCmd += ` New-BurntToastNotification -Text '${escTitle}','${escBody}'`;
  }
  psCmd += ` }`;
  args.push(psCmd);
  const child = spawn("powershell.exe", args, { stdio: "ignore", detached: true });
  child.unref();
}

async function main(): Promise<number> {
  const cfg = loadConfig();
  if (!cfg) return EXIT_CONFIG;

  const date = process.env.LINGJI_FORCE_DATE ?? targetDate();
  process.stderr.write(`[scheduler] date=${date} user=${cfg.userId}\n`);

  const db = openDb(cfg.dbPath, cfg.llm.embeddingDim);

  if (alreadyGenerated(db, cfg.userId, date) && !process.env.LINGJI_FORCE) {
    process.stderr.write(`[scheduler] soul_note for ${date} already exists; skipping (set LINGJI_FORCE=1 to override)\n`);
    return EXIT_ALREADY;
  }

  if (cfg.supabase) {
    try {
      const r = await syncFromSupabase(db, cfg.llm, {
        url: cfg.supabase.url,
        key: cfg.supabase.key,
        userId: cfg.userId,
        full: false,
        embedNew: true,
      });
      process.stderr.write(
        `[scheduler] sync diaries=${r.diariesPulled} embedded=${r.diariesEmbedded} checkins=${r.checkinsPulled}\n`
      );
    } catch (err) {
      process.stderr.write(`[scheduler] sync failed (continuing offline): ${err instanceof Error ? err.message : err}\n`);
    }
  }

  const { note, portraitPath } = await generateSoulNote(cfg.llm, db, cfg.userId, date, {
    npu: cfg.npu,
    portrait: cfg.portrait,
    portraitOutDir: cfg.portraitOutDir,
  });
  insertSoulNote(db, cfg.userId, cfg.llm.model, note, portraitPath);

  const toastBody = note.piercingQuote ?? note.body.slice(0, 60);
  fireToast(`灵签 · ${date}`, toastBody, portraitPath);

  process.stderr.write(
    `[scheduler] done date=${date} portrait=${portraitPath ? statSync(portraitPath).size + "B" : "none"}\n`
  );
  return portraitPath ? EXIT_OK : EXIT_PARTIAL;
}

const isMain = process.argv[1] ? import.meta.url === pathToFileURL(process.argv[1]).href : false;
if (isMain) {
  main()
    .then((code) => process.exit(code))
    .catch((err) => {
      process.stderr.write(`[scheduler:error] ${err instanceof Error ? err.message : String(err)}\n`);
      process.exit(70);
    });
}
