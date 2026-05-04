/**
 * [INPUT]: window.lingjiLocal (Electron preload) 优先；window.__TAURI_INTERNALS__ (Tauri 2) 次之
 * [OUTPUT]: isLocalShell()、getTodaySoulNote()、listRecentSoulNotes()、triggerGenerate()、portraitSrc()
 * [POS]: Web/Capacitor 构建无害（typeof window 守卫，永远返回 null/false）
 *        Electron 壳与 Tauri 壳前端代码一致；只挑当前注入的 runtime
 * [PROTOCOL]: 命令名/参数形状与 local/electron/preload.js 与 local/src-tauri/src/lib.rs 双方对齐
 */

export interface LocalSoulNote {
  date: string;
  user_id: string;
  body: string;
  themes: string[];
  piercing_quote: string | null;
  mood_arc: { from: string | null; to: string | null; drift: string } | null;
  echo_from_past: string | null;
  portrait_path: string | null;
  model: string;
  generated_at: string;
}

export interface TriggerResult {
  code: number;
  stdout: string;
  stderr: string;
}

// --- Electron preload (local/electron/preload.js exposes window.lingjiLocal) ---
interface ElectronBridge {
  runtime: "electron";
  readTodaySoulNote(userId: string): Promise<LocalSoulNote | null>;
  listRecentSoulNotes(userId: string, limit: number): Promise<LocalSoulNote[]>;
  triggerGenerate(force: boolean): Promise<TriggerResult>;
  portraitUrl(filePath: string): Promise<string | null>;
}

// --- Tauri 2 (window.__TAURI__.core.invoke) ---
interface TauriCore {
  invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T>;
  convertFileSrc?(filePath: string, protocol?: string): string;
}

interface ShellWindow extends Window {
  lingjiLocal?: ElectronBridge;
  __TAURI_INTERNALS__?: unknown;
  __TAURI__?: { core?: TauriCore };
}

function getElectron(): ElectronBridge | null {
  if (typeof window === "undefined") return null;
  return (window as ShellWindow).lingjiLocal ?? null;
}

function getTauri(): TauriCore | null {
  if (typeof window === "undefined") return null;
  return (window as ShellWindow).__TAURI__?.core ?? null;
}

export function isLocalShell(): boolean {
  return !!getElectron() || !!getTauri();
}

export type Runtime = "electron" | "tauri" | null;
export function getRuntime(): Runtime {
  if (getElectron()) return "electron";
  if (getTauri()) return "tauri";
  return null;
}

export async function getTodaySoulNote(userId: string): Promise<LocalSoulNote | null> {
  const e = getElectron();
  if (e) {
    try { return await e.readTodaySoulNote(userId); }
    catch (err) { console.warn("[local-bridge] electron read failed:", err); return null; }
  }
  const t = getTauri();
  if (t) {
    try { return await t.invoke<LocalSoulNote | null>("read_today_soul_note", { userId }); }
    catch (err) { console.warn("[local-bridge] tauri read failed:", err); return null; }
  }
  return null;
}

export async function listRecentSoulNotes(userId: string, limit = 30): Promise<LocalSoulNote[]> {
  const e = getElectron();
  if (e) {
    try { return await e.listRecentSoulNotes(userId, limit); }
    catch (err) { console.warn("[local-bridge] electron list failed:", err); return []; }
  }
  const t = getTauri();
  if (t) {
    try { return await t.invoke<LocalSoulNote[]>("list_recent_soul_notes", { userId, limit }); }
    catch (err) { console.warn("[local-bridge] tauri list failed:", err); return []; }
  }
  return [];
}

export async function triggerGenerate(force = false): Promise<TriggerResult | null> {
  const e = getElectron();
  if (e) {
    try { return await e.triggerGenerate(force); }
    catch (err) { console.warn("[local-bridge] electron trigger failed:", err); return null; }
  }
  const t = getTauri();
  if (t) {
    try { return await t.invoke<TriggerResult>("trigger_generate", { force }); }
    catch (err) { console.warn("[local-bridge] tauri trigger failed:", err); return null; }
  }
  return null;
}

/**
 * 把本地绝对路径转成前端 <img src> 能加载的 URL。
 * Electron: 通过 IPC 转 file:// (异步) — 我们在调用方直接 await
 * Tauri:    convertFileSrc 同步返回 asset:// URL
 */
export async function portraitSrc(filePath: string | null | undefined): Promise<string | null> {
  if (!filePath) return null;
  const e = getElectron();
  if (e) return await e.portraitUrl(filePath);
  const t = getTauri();
  if (t?.convertFileSrc) return t.convertFileSrc(filePath);
  return null;
}
