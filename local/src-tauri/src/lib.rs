// Tauri 命令暴露给 ../web/main.js 的 invoke()。
// 设计原则：
//   1. 这层只读 SQLite（rusqlite，bundled），不开 sqlite-vec — 仅查询，不做语义检索。
//   2. trigger_generate 不在 Rust 内做模型调用，而是 spawn `npx tsx agent/scheduler.ts`，
//      这样 LLM/SDXL 配置完全收敛在 Node 层，与 CLI 行为一致（plan §5 不变量）。
//   3. portrait_path 以 file:// URL 形式回传，前端用 convertFileSrc 即可加载。

use serde::Serialize;
use std::path::PathBuf;
use tauri::Manager;
use tauri_plugin_shell::ShellExt;

#[derive(Debug, Serialize)]
pub struct SoulNote {
    pub date: String,
    pub user_id: String,
    pub body: String,
    pub themes: Vec<String>,
    pub piercing_quote: Option<String>,
    pub mood_arc: Option<MoodArc>,
    pub echo_from_past: Option<String>,
    pub portrait_path: Option<String>,
    pub model: String,
    pub generated_at: String,
}

#[derive(Debug, Serialize)]
pub struct MoodArc {
    pub from: Option<String>,
    pub to: Option<String>,
    pub drift: String,
}

fn db_path() -> Result<PathBuf, String> {
    if let Ok(env_path) = std::env::var("LINGJI_DB_PATH") {
        return Ok(PathBuf::from(env_path));
    }
    let home = dirs::home_dir().ok_or_else(|| "no home dir".to_string())?;
    Ok(home.join(".lingji").join("local.db"))
}

fn open_db() -> Result<rusqlite::Connection, String> {
    let path = db_path()?;
    rusqlite::Connection::open_with_flags(
        &path,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY | rusqlite::OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(|e| format!("open {}: {}", path.display(), e))
}

fn parse_themes(raw: &str) -> Vec<String> {
    serde_json::from_str(raw).unwrap_or_default()
}

fn parse_mood_arc(raw: Option<String>) -> Option<MoodArc> {
    let s = raw?;
    let v: serde_json::Value = serde_json::from_str(&s).ok()?;
    Some(MoodArc {
        from: v.get("from").and_then(|x| x.as_str()).map(String::from),
        to: v.get("to").and_then(|x| x.as_str()).map(String::from),
        drift: v.get("drift").and_then(|x| x.as_str()).unwrap_or("").to_string(),
    })
}

fn row_to_note(row: &rusqlite::Row) -> rusqlite::Result<SoulNote> {
    Ok(SoulNote {
        date: row.get(0)?,
        user_id: row.get(1)?,
        body: row.get(2)?,
        themes: parse_themes(&row.get::<_, String>(3)?),
        piercing_quote: row.get(4)?,
        mood_arc: parse_mood_arc(row.get(5)?),
        echo_from_past: row.get(6)?,
        portrait_path: row.get(7)?,
        model: row.get(8)?,
        generated_at: row.get(9)?,
    })
}

const SELECT_COLS: &str =
    "date, user_id, body, themes, piercing_quote, mood_arc, echo_from_past, portrait_path, model, generated_at";

#[tauri::command]
fn read_today_soul_note(user_id: String) -> Result<Option<SoulNote>, String> {
    let conn = open_db()?;
    let mut stmt = conn
        .prepare(&format!(
            "SELECT {SELECT_COLS} FROM soul_notes WHERE user_id = ?1 ORDER BY date DESC LIMIT 1"
        ))
        .map_err(|e| e.to_string())?;
    let mut rows = stmt.query([user_id]).map_err(|e| e.to_string())?;
    match rows.next().map_err(|e| e.to_string())? {
        Some(r) => Ok(Some(row_to_note(r).map_err(|e| e.to_string())?)),
        None => Ok(None),
    }
}

#[tauri::command]
fn list_recent_soul_notes(user_id: String, limit: i64) -> Result<Vec<SoulNote>, String> {
    let conn = open_db()?;
    let mut stmt = conn
        .prepare(&format!(
            "SELECT {SELECT_COLS} FROM soul_notes WHERE user_id = ?1 ORDER BY date DESC LIMIT ?2"
        ))
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(rusqlite::params![user_id, limit.max(1).min(365)], row_to_note)
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

/// 触发 scheduler.ts 跑一次完整流水线。返回退出码 + 截断后的 stderr 尾部。
#[tauri::command]
async fn trigger_generate(app: tauri::AppHandle, force: bool) -> Result<TriggerResult, String> {
    let project_root = match app.path().resource_dir() {
        Ok(p) => p.parent().map(|p| p.to_path_buf()).unwrap_or(p),
        Err(_) => std::env::current_dir().map_err(|e| e.to_string())?,
    };

    let mut cmd = app.shell().command("npx");
    cmd = cmd.args(["tsx", "agent/scheduler.ts"]).current_dir(project_root);
    if force {
        cmd = cmd.env("LINGJI_FORCE", "1");
    }

    let output = cmd.output().await.map_err(|e| e.to_string())?;
    Ok(TriggerResult {
        code: output.status.code().unwrap_or(-1),
        stdout: tail(&String::from_utf8_lossy(&output.stdout), 4096),
        stderr: tail(&String::from_utf8_lossy(&output.stderr), 4096),
    })
}

fn tail(s: &str, max_chars: usize) -> String {
    if s.chars().count() <= max_chars {
        return s.to_string();
    }
    let skip = s.chars().count() - max_chars;
    s.chars().skip(skip).collect()
}

#[derive(Debug, Serialize)]
pub struct TriggerResult {
    pub code: i32,
    pub stdout: String,
    pub stderr: String,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            read_today_soul_note,
            list_recent_soul_notes,
            trigger_generate,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
