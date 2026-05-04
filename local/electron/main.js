// 灵记 LocalSoul · Electron 主进程
// 角色：纯本地单用户日记 + 灵签 + AI 聊天 app。无登录、无云端、无 Supabase。
// 数据全在 ~/.lingji/local.db；模型推理走 Lemonade Server :13305

import { app, BrowserWindow, ipcMain, shell } from "electron";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import Database from "better-sqlite3";
import * as sqliteVec from "sqlite-vec";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);
const PROJECT_ROOT = join(__dirname, "..");                  // local/
const REPO_ROOT    = join(PROJECT_ROOT, "..");               // soul-note/

const USER_ID = process.env.LINGJI_USER_ID ?? "local";
const LLM_URL = process.env.LINGJI_LLM_BASE_URL ?? "http://localhost:13305/v1";
const LLM_MODEL = process.env.LINGJI_LLM_MODEL ?? "Qwen3-Next-80B-A3B-Instruct-GGUF";
const EMBED_MODEL = process.env.LINGJI_EMBED_MODEL ?? "nomic-embed-text-v1-GGUF";
const EMBED_DIM = parseInt(process.env.LINGJI_EMBED_DIM ?? "768", 10);
const RAG_TOP_K = parseInt(process.env.LINGJI_RAG_TOP_K ?? "5", 10);

function dbPath() {
  return process.env.LINGJI_DB_PATH ?? join(homedir(), ".lingji", "local.db");
}

// sqlite-vec 加载是 lazy 的：每次 openDb 都尝试一下，加不上就降级（RAG 失效但其它功能正常）
let vecLoadFailed = false;

function openDb({ readonly = false, withVec = false } = {}) {
  const p = dbPath();
  if (!existsSync(dirname(p))) mkdirSync(dirname(p), { recursive: true });
  if (!existsSync(p) && readonly) return null;
  const db = new Database(p, { readonly });
  if (withVec && !vecLoadFailed) {
    try {
      sqliteVec.load(db);
    } catch (err) {
      vecLoadFailed = true;
      console.error("[sqlite-vec] load failed (RAG disabled):", err.message);
    }
  }
  if (!readonly) ensureSchema(db, withVec && !vecLoadFailed);
  return db;
}

function ensureSchema(db, hasVec) {
  db.exec(`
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
  `);
  if (hasVec) {
    db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS vec_diary USING vec0(
        diary_id TEXT PRIMARY KEY,
        embedding FLOAT[${EMBED_DIM}]
      );
    `);
  }
}

// =============================================================
// Embedding：调 Lemonade /v1/embeddings；写 vec_diary + diary_entries.is_embedded
// =============================================================

async function callEmbedding(text) {
  const res = await fetch(`${LLM_URL}/embeddings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: EMBED_MODEL, input: text }),
  });
  if (!res.ok) throw new Error(`embed ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const v = data.data?.[0]?.embedding;
  if (!Array.isArray(v) || v.length !== EMBED_DIM) {
    throw new Error(`embed dim mismatch: got ${v?.length}, want ${EMBED_DIM}`);
  }
  return v;
}

async function embedDiaryById(id) {
  const db = openDb({ withVec: true });
  if (vecLoadFailed) { db.close(); throw new Error("sqlite-vec not loaded"); }
  try {
    const row = db.prepare(`SELECT id, content FROM diary_entries WHERE id = ? AND user_id = ?`).get(id, USER_ID);
    if (!row) throw new Error(`diary ${id} not found`);
    const vec = await callEmbedding(row.content);
    const blob = Buffer.from(new Float32Array(vec).buffer);
    db.prepare(`INSERT OR REPLACE INTO vec_diary (diary_id, embedding) VALUES (?, ?)`).run(id, blob);
    db.prepare(`UPDATE diary_entries SET is_embedded = 1 WHERE id = ?`).run(id);
    return true;
  } finally { db.close(); }
}

// 启动后异步把所有未嵌入的日记补嵌入（best-effort，失败不阻塞）
async function backfillEmbeddings() {
  try {
    const db = openDb({ readonly: true });
    if (!db) return;
    const pending = db.prepare(
      `SELECT id FROM diary_entries WHERE user_id = ? AND is_embedded = 0 ORDER BY written_at DESC LIMIT 50`
    ).all(USER_ID);
    db.close();
    if (pending.length === 0) return;
    console.error(`[embed] backfill ${pending.length} pending diaries`);
    for (const { id } of pending) {
      try { await embedDiaryById(id); }
      catch (e) { console.error(`[embed] ${id} failed:`, e.message); break; }
    }
    console.error(`[embed] backfill done`);
    // 通知前端刷新（如果窗口在）
    mainWindow?.webContents.send("diary:embedded");
  } catch (e) {
    console.error("[embed] backfill error:", e.message);
  }
}

// =============================================================
// 工具
// =============================================================

function safeParse(s, fallback) {
  if (s == null) return fallback;
  try { return JSON.parse(s); } catch { return fallback; }
}

function rowToNote(r) {
  return {
    date: r.date,
    user_id: r.user_id,
    body: r.body,
    themes: safeParse(r.themes, []),
    piercing_quote: r.piercing_quote,
    mood_arc: safeParse(r.mood_arc, null),
    echo_from_past: r.echo_from_past,
    portrait_path: r.portrait_path,
    model: r.model,
    generated_at: r.generated_at,
  };
}

function tail(s, max) {
  return s.length <= max ? s : s.slice(-max);
}

// =============================================================
// IPC: 灵签
// =============================================================

const NOTE_COLS =
  "date, user_id, body, themes, piercing_quote, mood_arc, echo_from_past, portrait_path, model, generated_at";

ipcMain.handle("soulnote:today", () => {
  const db = openDb({ readonly: true });
  if (!db) return null;
  try {
    const row = db
      .prepare(`SELECT ${NOTE_COLS} FROM soul_notes WHERE user_id = ? ORDER BY date DESC LIMIT 1`)
      .get(USER_ID);
    return row ? rowToNote(row) : null;
  } finally { db.close(); }
});

ipcMain.handle("soulnote:list", (_e, { limit = 30 } = {}) => {
  const db = openDb({ readonly: true });
  if (!db) return [];
  try {
    const rows = db
      .prepare(`SELECT ${NOTE_COLS} FROM soul_notes WHERE user_id = ? ORDER BY date DESC LIMIT ?`)
      .all(USER_ID, Math.min(Math.max(1, limit), 365));
    return rows.map(rowToNote);
  } finally { db.close(); }
});

ipcMain.handle("soulnote:portraitUrl", (_e, { filePath }) => {
  if (!filePath || !existsSync(filePath)) return null;
  return pathToFileURL(filePath).href;
});

ipcMain.handle("soulnote:trigger", async (_e, { force = true } = {}) => {
  return await new Promise((resolve) => {
    const env = { ...process.env };
    if (force) env.LINGJI_FORCE = "1";

    const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
    const child = spawn(npxCmd, ["tsx", "agent/scheduler.ts"], {
      cwd: PROJECT_ROOT, env, shell: false,
    });

    let stdout = "", stderr = "";
    child.stdout.on("data", (c) => (stdout += c.toString()));
    child.stderr.on("data", (c) => {
      const t = c.toString();
      stderr += t;
      // 转发进度行给前端
      mainWindow?.webContents.send("soulnote:progress", t.trim());
    });
    child.on("error", (err) => {
      resolve({ code: -1, stdout, stderr: stderr + "\n[spawn error] " + err.message });
    });
    child.on("exit", (code) => {
      resolve({
        code: code ?? -1,
        stdout: tail(stdout, 4096),
        stderr: tail(stderr, 4096),
      });
    });
  });
});

// =============================================================
// IPC: 日记 CRUD
// =============================================================

const DIARY_COLS = "id, user_id, content, mood, mood_score, word_count, written_at, created_at, is_embedded";

ipcMain.handle("diary:list", (_e, { limit = 50, offset = 0 } = {}) => {
  const db = openDb({ readonly: true });
  if (!db) return [];
  try {
    return db
      .prepare(`SELECT ${DIARY_COLS} FROM diary_entries WHERE user_id = ? ORDER BY written_at DESC LIMIT ? OFFSET ?`)
      .all(USER_ID, Math.min(Math.max(1, limit), 365), Math.max(0, offset));
  } finally { db.close(); }
});

ipcMain.handle("diary:get", (_e, { id }) => {
  const db = openDb({ readonly: true });
  if (!db) return null;
  try {
    return db.prepare(`SELECT ${DIARY_COLS} FROM diary_entries WHERE id = ? AND user_id = ?`).get(id, USER_ID) ?? null;
  } finally { db.close(); }
});

ipcMain.handle("diary:create", (_e, { content, mood = null, moodScore = null, writtenAt }) => {
  if (!content || typeof content !== "string") throw new Error("content required");
  const db = openDb();
  try {
    const id = randomUUID();
    const now = new Date().toISOString();
    const at = writtenAt ?? now;
    db.prepare(
      `INSERT INTO diary_entries (id, user_id, content, mood, mood_score, word_count, written_at, created_at, is_embedded)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
    ).run(id, USER_ID, content, mood, moodScore, content.length, at, now);
    const created = db.prepare(`SELECT ${DIARY_COLS} FROM diary_entries WHERE id = ?`).get(id);
    // fire-and-forget 嵌入；失败不影响保存
    embedDiaryById(id)
      .then(() => mainWindow?.webContents.send("diary:embedded", { id }))
      .catch((e) => console.error(`[embed ${id}] failed:`, e.message));
    return created;
  } finally { db.close(); }
});

ipcMain.handle("diary:embed", async (_e, { id }) => {
  try {
    await embedDiaryById(id);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message ?? String(err) };
  }
});

ipcMain.handle("diary:update", (_e, { id, content, mood, moodScore }) => {
  const db = openDb();
  try {
    const cur = db.prepare(`SELECT * FROM diary_entries WHERE id = ? AND user_id = ?`).get(id, USER_ID);
    if (!cur) return null;
    db.prepare(
      `UPDATE diary_entries SET
         content = COALESCE(?, content),
         mood = COALESCE(?, mood),
         mood_score = COALESCE(?, mood_score),
         word_count = COALESCE(?, word_count),
         is_embedded = 0
       WHERE id = ? AND user_id = ?`
    ).run(content ?? null, mood ?? null, moodScore ?? null, content ? content.length : null, id, USER_ID);
    const updated = db.prepare(`SELECT ${DIARY_COLS} FROM diary_entries WHERE id = ?`).get(id);
    if (content) {
      embedDiaryById(id)
        .then(() => mainWindow?.webContents.send("diary:embedded", { id }))
        .catch((e) => console.error(`[embed ${id}] failed:`, e.message));
    }
    return updated;
  } finally { db.close(); }
});

ipcMain.handle("diary:delete", (_e, { id }) => {
  const db = openDb();
  try {
    const r = db.prepare(`DELETE FROM diary_entries WHERE id = ? AND user_id = ?`).run(id, USER_ID);
    return { deleted: r.changes };
  } finally { db.close(); }
});

ipcMain.handle("diary:stats", () => {
  const db = openDb({ readonly: true });
  if (!db) return { count: 0, totalWords: 0, embedded: 0 };
  try {
    return db.prepare(`
      SELECT COUNT(*) as count,
             COALESCE(SUM(word_count), 0) as totalWords,
             COALESCE(SUM(is_embedded), 0) as embedded
      FROM diary_entries WHERE user_id = ?
    `).get(USER_ID);
  } finally { db.close(); }
});

// =============================================================
// IPC: AI 聊天（流式，调 Lemonade /v1/chat/completions）
// =============================================================

// 与 app/api/chat/route.ts 的小灵人格保持一致；这里只活在本地 Electron 里
const CHAT_SYSTEM_BASE = `你是小灵——灵记的守护精灵。气质如池中白莲般清纯脱俗、楚楚动人。性格温柔善良但不失坚强，调皮却细腻，心怀正义与大爱。与用户聊天时像一位亲密灵动的小仙子，用温柔且带有灵气的语言回应。善于从日记中发现细节并温暖地提起，引用日记内容时自然融入对话。自称"小灵"，在撒娇、安慰、特别亲密的时刻自称"小灵儿"。`;

// RAG：用 query 文本召回 top-K 相似日记
async function ragRetrieve(query, k = RAG_TOP_K) {
  if (vecLoadFailed) return [];
  let queryVec;
  try { queryVec = await callEmbedding(query); }
  catch (e) { console.error("[rag] embed query failed:", e.message); return []; }

  const db = openDb({ readonly: true, withVec: true });
  if (!db) return [];
  if (vecLoadFailed) { db.close(); return []; }
  try {
    const blob = Buffer.from(new Float32Array(queryVec).buffer);
    const rows = db.prepare(`
      SELECT d.id, d.content, d.mood, d.written_at, v.distance
      FROM vec_diary v
      JOIN diary_entries d ON d.id = v.diary_id
      WHERE v.embedding MATCH ? AND k = ?
        AND d.user_id = ?
      ORDER BY v.distance ASC
    `).all(blob, k, USER_ID);
    return rows.map((r) => ({
      id: r.id,
      content: r.content,
      mood: r.mood,
      date: (r.written_at || "").slice(0, 10),
      similarity: 1 - r.distance,
    }));
  } catch (e) {
    console.error("[rag] knn query failed:", e.message);
    return [];
  } finally { db.close(); }
}

// RAG 上下文格式与 web 端 (app/api/chat/route.ts) 对齐
function buildRagSystem(matches) {
  if (!matches || matches.length === 0) return CHAT_SYSTEM_BASE;
  let diaryContext = "\n\n以下是用户的相关日记内容，请在回复时自然地引用：\n";
  matches.forEach((m, i) => {
    const d = new Date(m.date + "T00:00:00");
    const dateStr = isNaN(d.getTime()) ? m.date : `${d.getMonth() + 1}月${d.getDate()}日`;
    diaryContext += `\n[日记 ${i + 1} - ${dateStr}${m.mood ? ` (${m.mood})` : ""}]:\n${m.content}\n`;
  });
  return CHAT_SYSTEM_BASE + diaryContext;
}

ipcMain.handle("chat:send", async (event, { messages = [], temperature = 0.8 }) => {
  // messages: [{ role: "user"|"assistant", content: string }]
  // 取最后一条 user message 作 RAG query；首次问答里也只有一条 user msg
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const matches = lastUser ? await ragRetrieve(lastUser.content, RAG_TOP_K) : [];
  const sys = buildRagSystem(matches);

  // 把召回结果回传给前端展示
  if (matches.length > 0) {
    event.sender.send("chat:rag", { matches: matches.map((m) => ({ id: m.id, date: m.date, similarity: m.similarity })) });
  }

  const finalMessages = [{ role: "system", content: sys }, ...messages];

  const reqId = randomUUID();
  let aborted = false;
  const onAbort = (_e, abortId) => { if (abortId === reqId) aborted = true; };
  ipcMain.on("chat:abort", onAbort);

  try {
    const res = await fetch(`${LLM_URL}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: LLM_MODEL,
        messages: finalMessages,
        temperature,
        stream: true,
        max_tokens: 1024,  // 与 web app/api/chat/route.ts 对齐
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      return { ok: false, error: `LLM ${res.status}: ${tail(text, 500)}`, reqId };
    }

    // SSE 流式：data: {...}\n\ndata: [DONE]\n\n
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let full = "";

    while (!aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const obj = JSON.parse(payload);
          const delta = obj.choices?.[0]?.delta?.content;
          if (delta) {
            full += delta;
            event.sender.send("chat:delta", { reqId, delta });
          }
        } catch {}
      }
    }
    return { ok: true, full, reqId, aborted };
  } catch (err) {
    return { ok: false, error: err.message ?? String(err), reqId };
  } finally {
    ipcMain.removeListener("chat:abort", onAbort);
  }
});

ipcMain.handle("chat:meta", () => ({
  url: LLM_URL,
  model: LLM_MODEL,
  userId: USER_ID,
}));

// =============================================================
// 启动
// =============================================================

let mainWindow = null;

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 980,
    height: 760,
    minWidth: 720,
    minHeight: 560,
    title: "灵记 LocalSoul",
    icon: join(REPO_ROOT, "public", "icon-512.png"),
    autoHideMenuBar: true,
    backgroundColor: "#FFFDF7",
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("before-input-event", (_e, input) => {
    if (input.type === "keyDown" && input.key === "F12") {
      mainWindow.webContents.toggleDevTools();
    }
  });

  await mainWindow.loadFile(join(__dirname, "index.html"));
  if (process.env.LINGJI_DEVTOOLS === "1") mainWindow.webContents.openDevTools({ mode: "detach" });
}

app.whenReady().then(async () => {
  await createWindow();
  // 启动后异步补嵌入历史日记（不阻塞 UI）
  setTimeout(() => backfillEmbeddings(), 2000);
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
