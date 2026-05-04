// 端到端烟雾测试：mock-llm + 真 SQLite + 真 sqlite-vec + 真 generate-soulnote。
// 不依赖 LM Studio / 互联网。退出码 0 = 通过。
//
// 用法：npm run smoke

import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MOCK_PORT = 11234;
const EMBED_DIM = 64; // 小一点跑得快

function waitFor(url, timeoutMs = 5000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    (function tick() {
      fetch(url)
        .then(() => resolve())
        .catch(() => {
          if (Date.now() - start > timeoutMs) reject(new Error("mock-llm never came up"));
          else setTimeout(tick, 100);
        });
    })();
  });
}

function run(cmd, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "inherit"],
      shell: process.platform === "win32",
    });
    let out = "";
    child.stdout.on("data", (c) => (out += c.toString()));
    child.on("exit", (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} exited ${code}`))));
  });
}

async function main() {
  const tmp = mkdtempSync(join(tmpdir(), "lingji-smoke-"));
  const dbPath = join(tmp, "smoke.db");
  process.stderr.write(`[smoke] tmp=${tmp}\n`);

  const mock = spawn(process.execPath, ["scripts/mock-llm.mjs"], {
    env: { ...process.env, PORT: String(MOCK_PORT), EMBED_DIM: String(EMBED_DIM) },
    stdio: ["ignore", "ignore", "inherit"],
  });

  let exitCode = 0;
  try {
    await waitFor(`http://localhost:${MOCK_PORT}/v1/models`);
    process.stderr.write(`[smoke] mock-llm up on :${MOCK_PORT}\n`);

    const out = await run(
      "npx",
      [
        "tsx",
        "agent/generate-soulnote.ts",
        "--diary-file", "fixtures/sample-diaries.json",
        "--date", "2026-04-29",
        "--user-id", "local",
        "--base-url", `http://localhost:${MOCK_PORT}/v1`,
        "--model", "mock-llm",
        "--embedding-model", "mock-embed",
        "--embedding-dim", String(EMBED_DIM),
        "--db-path", dbPath,
        "--npu-base-url", `http://localhost:${MOCK_PORT}/v1`,
        "--npu-model", "mock-llm",
        "--portrait-base-url", `http://localhost:${MOCK_PORT}/v1`,
        "--portrait-model", "mock-sdxl",
        "--portrait-out-dir", tmp,
      ],
      {}
    );

    const note = JSON.parse(out);
    const required = ["date", "body", "themes", "moodArc"];
    for (const k of required) {
      if (!(k in note)) throw new Error(`missing field: ${k}`);
    }
    if (!Array.isArray(note.themes) || note.themes.length === 0) throw new Error("themes empty");
    if (typeof note.body !== "string" || note.body.length < 20) throw new Error("body too short");
    if (note.date !== "2026-04-29") throw new Error(`date mismatch: ${note.date}`);

    process.stderr.write(
      `[smoke] PASS — body=${note.body.length}字 themes=[${note.themes.join("/")}] portrait=${note.portraitPath ?? "none"}\n`
    );
  } catch (err) {
    process.stderr.write(`[smoke] FAIL — ${err instanceof Error ? err.message : err}\n`);
    exitCode = 1;
  } finally {
    mock.kill();
    try { rmSync(tmp, { recursive: true, force: true }); } catch {}
  }
  process.exit(exitCode);
}

main();
