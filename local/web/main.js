// 灵记 LocalSoul · Tauri 前端入口
// 仅依赖 window.__TAURI__ 提供的 invoke / convertFileSrc。无外部依赖，无构建步骤。

const tauri = window.__TAURI__;
const invoke = tauri?.core?.invoke ?? tauri?.invoke;
const convertFileSrc = tauri?.core?.convertFileSrc ?? tauri?.convertFileSrc ?? ((p) => "file://" + p);

const USER_ID = localStorage.getItem("lingji.userId") ?? "local";

const $today = document.getElementById("today");
const $list = document.getElementById("history-list");
const $status = document.getElementById("status");
const $btn = document.getElementById("generate-btn");

function setStatus(msg, isError = false) {
  $status.textContent = msg;
  $status.className = isError ? "error" : "";
}

function renderToday(note) {
  if (!note) {
    $today.innerHTML = `<p class="empty">还没有灵签。点击右上角"生成 / 重跑"。</p>`;
    return;
  }
  const themesHtml = (note.themes || []).map((t) => `<span>${escape(t)}</span>`).join("");
  const arc = note.mood_arc;
  const arcHtml = arc ? `<div class="arc">${escape(arc.from || "")} → ${escape(arc.to || "")} · ${escape(arc.drift || "")}</div>` : "";
  const echoHtml = note.echo_from_past ? `<div class="echo">${escape(note.echo_from_past)}</div>` : "";
  const quoteHtml = note.piercing_quote ? `<div class="quote">${escape(note.piercing_quote)}</div>` : "";
  const portraitHtml = note.portrait_path
    ? `<img class="portrait" src="${convertFileSrc(note.portrait_path)}" alt="今日灵签画像" />`
    : "";

  $today.innerHTML = `
    <div class="date">${escape(note.date)}</div>
    ${portraitHtml}
    <div class="body">${escape(note.body)}</div>
    ${quoteHtml}
    <div class="themes">${themesHtml}</div>
    ${arcHtml}
    ${echoHtml}
  `;
}

function renderList(notes) {
  if (!notes || notes.length === 0) {
    $list.innerHTML = "";
    return;
  }
  $list.innerHTML = notes.map((n) =>
    `<li data-date="${escape(n.date)}">
       <span class="date">${escape(n.date)}</span>
       <span class="quote">${escape(n.piercing_quote || (n.themes || []).join(" · "))}</span>
     </li>`
  ).join("");
  for (const li of $list.querySelectorAll("li")) {
    li.addEventListener("click", () => {
      const d = li.dataset.date;
      const found = notes.find((x) => x.date === d);
      if (found) renderToday(found);
    });
  }
}

function escape(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function refresh() {
  if (!invoke) {
    setStatus("非 Tauri 运行时；请用 npm run tauri dev 启动", true);
    $today.innerHTML = `<p class="empty">非 Tauri 运行时</p>`;
    return;
  }
  try {
    const [today, recent] = await Promise.all([
      invoke("read_today_soul_note", { userId: USER_ID }),
      invoke("list_recent_soul_notes", { userId: USER_ID, limit: 30 }),
    ]);
    renderToday(today);
    renderList(recent ?? []);
    setStatus(`已加载 ${recent?.length ?? 0} 条历史灵签 · user=${USER_ID}`);
  } catch (err) {
    setStatus(`读取失败：${err}`, true);
  }
}

$btn.addEventListener("click", async () => {
  if (!invoke) return;
  $btn.disabled = true;
  setStatus("正在生成（NPU + GPU + SDXL 串联，按机器配置约 30-90s）…");
  try {
    const r = await invoke("trigger_generate", { force: true });
    if (r.code === 0 || r.code === 1 || r.code === 2) {
      await refresh();
      setStatus(`生成完成（exit=${r.code}）`);
    } else {
      setStatus(`生成失败 exit=${r.code}：${(r.stderr || "").slice(-200)}`, true);
    }
  } catch (err) {
    setStatus(`生成异常：${err}`, true);
  } finally {
    $btn.disabled = false;
  }
});

refresh();
