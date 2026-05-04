// 灵记 LocalSoul · 渲染端 — UI 复刻 web 设计
// 4 个 tab：首页（仿 dashboard） / 日记 / 小灵 / 灵签

const api = window.lingji;

// ============== 工具 ==============

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function escape(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function pad(n) { return String(n).padStart(2, "0"); }

function fmtFullDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 6)  return "夜深了";
  if (h < 9)  return "早上好";
  if (h < 12) return "上午好";
  if (h < 14) return "中午好";
  if (h < 18) return "下午好";
  if (h < 22) return "晚上好";
  return "夜深了";
}

const MOODS = [
  { key: "happy",    emoji: "😊", label: "开心", color: "#FFD93D" },
  { key: "calm",     emoji: "😌", label: "平静", color: "#93C293" },
  { key: "grateful", emoji: "🥰", label: "感恩", color: "#FF8A8A" },
  { key: "excited",  emoji: "🤩", label: "兴奋", color: "#FF6B6B" },
  { key: "anxious",  emoji: "😰", label: "焦虑", color: "#9B7AFF" },
  { key: "sad",      emoji: "😢", label: "难过", color: "#7BA7BC" },
  { key: "angry",    emoji: "😤", label: "生气", color: "#FF9B50" },
  { key: "tired",    emoji: "😴", label: "疲惫", color: "#B5AFA7" },
];
const MOOD_BY_KEY = Object.fromEntries(MOODS.map((m) => [m.key, m]));

// ============== Tab 切换 ==============

const tabs = $$(".sidebar-nav .nav-item");
const panels = $$(".tab-panel");

function switchTab(target) {
  tabs.forEach((x) => x.classList.toggle("active", x.dataset.tab === target));
  panels.forEach((p) => p.classList.toggle("active", p.id === `tab-${target}`));
  if (target === "home")  loadHome();
  if (target === "diary") loadDiaries();
  if (target === "soul")  loadSouls();
  if (target === "chat")  initChat();
}

tabs.forEach((t) => t.addEventListener("click", () => switchTab(t.dataset.tab)));
// inline data-tab on cards / banners can also navigate
document.body.addEventListener("click", (e) => {
  const el = e.target.closest("[data-tab]");
  if (el && !el.classList.contains("nav-item")) {
    switchTab(el.dataset.tab);
  }
});

// ============== 首页 ==============

async function loadHome() {
  $("#greeting").textContent = `${getGreeting()} ✨`;

  const stats = await api.diary.stats();
  $("#stat-count").textContent = stats.count;
  $("#stat-words").textContent = formatWords(stats.totalWords);
  $("#stat-embedded").textContent = stats.embedded;
  $("#memory-title").textContent =
    stats.count > 0
      ? `小灵已读完你的 ${stats.count} 篇日记`
      : "小灵会记住你写的每一篇日记";
  $("#greeting-sub").textContent =
    stats.count > 0 ? "今天想聊点什么？" : "写下第一篇，开始你的灵记之旅";

  // 今日灵签 banner
  const today = await api.soulnote.today();
  const $body = $("#home-soulnote-body");
  if (!today) {
    $body.innerHTML = `<p class="dim">还没有今日灵签。点"生成"启动本地流水线。</p>`;
  } else {
    $body.innerHTML = await renderSoulnoteBody(today, true);
  }

  // 最近 3 条日记
  const recent = await api.diary.list({ limit: 3 });
  const $recent = $("#recent-diary-list");
  if (recent.length === 0) {
    $recent.innerHTML = `<div class="empty">还没有日记，开始写下第一篇吧</div>`;
  } else {
    $recent.innerHTML = recent.map(renderDiaryCard).join("");
    bindDiaryCardActions($recent);
  }
}

function formatWords(n) {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}万`;
  return String(n ?? 0);
}

async function renderSoulnoteBody(s, compact = false) {
  const portrait = s.portrait_path ? await api.soulnote.portraitUrl(s.portrait_path) : null;
  const portraitHtml = portrait
    ? `<img class="portrait" src="${portrait}" alt="灵签画像" />`
    : "";
  const body = compact && s.body.length > 160 ? s.body.slice(0, 150) + "…" : s.body;
  return `
    ${portraitHtml}
    <p class="body-text">${escape(body)}</p>
    ${s.piercing_quote ? `<div class="quote">${escape(s.piercing_quote)}</div>` : ""}
    <div class="themes">${(s.themes || []).map((t) => `<span>${escape(t)}</span>`).join("")}</div>
    ${s.echo_from_past ? `<div class="echo">✨ ${escape(s.echo_from_past)}</div>` : ""}
  `;
}

$("#home-regen").addEventListener("click", async () => {
  await runRegen($("#home-regen"));
  await loadHome();
});
$("#quick-write").addEventListener("click", () => openDiaryDialog());

// ============== 日记 tab ==============

let diaries = [];

async function loadDiaries() {
  diaries = await api.diary.list({ limit: 200 });
  $("#diary-count").textContent = diaries.length;
  const $list = $("#diary-list");
  if (diaries.length === 0) {
    $list.innerHTML = `<div class="empty dim" style="text-align:center;padding:40px 0;">还没写过日记。点"+ 新日记"开始。</div>`;
    return;
  }
  $list.innerHTML = diaries.map(renderDiaryCard).join("");
  bindDiaryCardActions($list);
}

function renderDiaryCard(d) {
  const mood = MOOD_BY_KEY[d.mood];
  const moodTag = mood
    ? `<span class="mood-tag" style="background:${mood.color}">${mood.emoji} ${mood.label}</span>`
    : "";
  const embeddedTag = d.is_embedded
    ? `<span class="embedded ok">✓ 小灵已记住</span>`
    : `<span class="embedded retry" data-action="embed" title="点击重试嵌入">⏳ 小灵记忆中… 点此重试</span>`;
  return `
    <li class="diary-card" data-id="${escape(d.id)}">
      <div class="meta-row">
        <span class="date">${escape(fmtFullDate(d.written_at))}</span>
        ${moodTag}
      </div>
      <div class="preview">${escape(d.content)}</div>
      <div class="foot">
        <span>${d.word_count ?? 0} 字</span>
        ${embeddedTag}
        <span class="actions">
          <button data-action="edit">编辑</button>
          <button data-action="delete">删除</button>
        </span>
      </div>
    </li>
  `;
}

function bindDiaryCardActions(root) {
  root.querySelectorAll(".diary-card").forEach((card) => {
    const id = card.dataset.id;
    card.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-action]");
      const span = e.target.closest("span[data-action='embed']");
      if (btn) {
        e.stopPropagation();
        const d = diaries.find((x) => x.id === id);
        if (btn.dataset.action === "edit" && d) openDiaryDialog(d);
        if (btn.dataset.action === "delete") deleteDiary(id);
        return;
      }
      if (span) {
        e.stopPropagation();
        span.textContent = "⏳ 嵌入中…";
        const r = await api.diary.embed(id);
        if (r.ok) {
          span.textContent = "✓ 小灵已记住";
          span.classList.remove("retry");
          span.classList.add("ok");
          // 延迟刷新避免闪烁
          setTimeout(() => loadDiaries(), 600);
        } else {
          span.textContent = `× 失败：${r.error}`;
        }
        return;
      }
      // 点卡片本身：toggle 展开
      card.classList.toggle("expanded");
    });
  });
}

async function deleteDiary(id) {
  if (!confirm("确定删除这篇日记？此操作不可撤销。")) return;
  await api.diary.delete(id);
  await loadDiaries();
  if ($("#tab-home").classList.contains("active")) loadHome();
}

// ----- 日记弹窗 -----

const $dlg = $("#diary-dialog");
const $dlgForm = $("#diary-form");
const $dlgContent = $("#diary-content");
const $dlgTitle = $("#diary-dialog-title");
const $moodPicker = $("#mood-picker");
let editingId = null;
let selectedMood = null;

function openDiaryDialog(d = null) {
  editingId = d?.id ?? null;
  $dlgTitle.textContent = editingId ? "编辑日记" : "新日记";
  $dlgContent.value = d?.content ?? "";
  selectedMood = d?.mood ?? null;
  highlightMood();
  $("#diary-err")?.remove();
  $dlg.showModal();
  setTimeout(() => $dlgContent.focus(), 50);
}

function highlightMood() {
  $moodPicker.querySelectorAll("button").forEach((b) => {
    const isSel = b.dataset.mood === selectedMood;
    b.classList.toggle("selected", isSel);
    b.style.backgroundColor = isSel ? b.dataset.color : "";
  });
}

$moodPicker.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-mood]");
  if (!btn) return;
  selectedMood = selectedMood === btn.dataset.mood ? null : btn.dataset.mood;
  highlightMood();
});

$("#new-diary-btn").addEventListener("click", () => openDiaryDialog());
$("#diary-cancel").addEventListener("click", () => $dlg.close());

$dlgForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  e.stopPropagation();
  const content = $dlgContent.value.trim();
  if (!content) return;
  const $err = ensureDialogErr();
  $err.textContent = "";
  try {
    if (editingId) {
      await api.diary.update(editingId, { content, mood: selectedMood });
    } else {
      await api.diary.create({ content, mood: selectedMood });
    }
    $dlg.close();
    await loadDiaries();
    if ($("#tab-home").classList.contains("active")) loadHome();
  } catch (err) {
    console.error("[diary save failed]", err);
    $err.textContent = `保存失败：${err?.message ?? String(err)}`;
  }
});

function ensureDialogErr() {
  let el = document.getElementById("diary-err");
  if (!el) {
    el = document.createElement("div");
    el.id = "diary-err";
    $dlgForm.insertBefore(el, $dlgForm.querySelector(".dialog-foot"));
  }
  return el;
}

// ============== 灵签 tab ==============

let souls = [];
let activeSoulDate = null;

async function loadSouls() {
  souls = await api.soulnote.list(60);
  if (souls.length === 0) {
    $("#soul-current").innerHTML = `
      <div class="dim" style="text-align:center;padding:60px 0;">
        <p>还没有灵签。</p>
        <p style="font-size:12px;margin-top:8px">点右侧"生成 / 重跑"，让本地 LLM 读你最近的日记，写一段反思。</p>
      </div>`;
    $("#soul-list").innerHTML = "";
    return;
  }
  if (!activeSoulDate || !souls.find((s) => s.date === activeSoulDate)) {
    activeSoulDate = souls[0].date;
  }
  await renderSoulCurrent(souls.find((s) => s.date === activeSoulDate));
  renderSoulList();
}

function renderSoulList() {
  $("#soul-list").innerHTML = souls.map((s) => `
    <li data-date="${s.date}" class="${s.date === activeSoulDate ? "active" : ""}">
      <div class="date-line">${escape(s.date)}</div>
      <div class="preview">${escape(s.piercing_quote ?? (s.themes ?? []).join(" · "))}</div>
    </li>`).join("");
  $("#soul-list").querySelectorAll("li").forEach((li) => {
    li.addEventListener("click", async () => {
      activeSoulDate = li.dataset.date;
      renderSoulList();
      await renderSoulCurrent(souls.find((s) => s.date === activeSoulDate));
    });
  });
}

async function renderSoulCurrent(s) {
  if (!s) return;
  const portrait = s.portrait_path ? await api.soulnote.portraitUrl(s.portrait_path) : null;
  const arc = s.mood_arc;
  const arcHtml = arc
    ? `<div class="arc">${escape(arc.from || "")} → ${escape(arc.to || "")} · ${escape(arc.drift || "")}</div>` : "";
  const echoHtml = s.echo_from_past ? `<div class="echo">✨ ${escape(s.echo_from_past)}</div>` : "";
  const quoteHtml = s.piercing_quote ? `<div class="quote">${escape(s.piercing_quote)}</div>` : "";
  const portraitHtml = portrait ? `<img class="portrait" src="${portrait}" alt="灵签画像" />` : "";

  $("#soul-current").innerHTML = `
    <div class="date">${escape(s.date)}<span class="model-tag">${escape(s.model || "")}</span></div>
    ${portraitHtml}
    <div class="body">${escape(s.body)}</div>
    ${quoteHtml}
    <div class="themes">${(s.themes || []).map((t) => `<span>${escape(t)}</span>`).join("")}</div>
    ${arcHtml}
    ${echoHtml}
  `;
}

// ----- 重跑（共用，被 home banner + 灵签页都调用）-----

let unsubProgress = null;
const $progress = $("#soul-progress");

async function runRegen(triggeringBtn) {
  const labels = [triggeringBtn];
  // 同时锁住灵签页和首页两个按钮
  const $regenBtn = $("#regen-btn");
  const $homeBtn = $("#home-regen");
  if (triggeringBtn !== $regenBtn) labels.push($regenBtn);
  if (triggeringBtn !== $homeBtn) labels.push($homeBtn);

  for (const b of labels) { b.disabled = true; }
  triggeringBtn.textContent = "生成中…";

  $progress.hidden = false;
  $progress.textContent = "";
  unsubProgress?.();
  unsubProgress = api.soulnote.onProgress((line) => {
    $progress.textContent += line + "\n";
    $progress.scrollTop = $progress.scrollHeight;
  });

  try {
    const r = await api.soulnote.trigger(true);
    if (r.code === 0 || r.code === 1 || r.code === 2) {
      $progress.textContent += `\n[完成] exit=${r.code}`;
      // 让灵签页也刷新
      if ($("#tab-soul").classList.contains("active")) await loadSouls();
    } else {
      $progress.textContent += `\n[失败] exit=${r.code}\n${(r.stderr || "").split("\n").slice(-3).join("\n")}`;
    }
  } finally {
    for (const b of labels) { b.disabled = false; }
    $regenBtn.textContent = "生成 / 重跑";
    $homeBtn.textContent = "生成 / 重跑";
    unsubProgress?.(); unsubProgress = null;
  }
}

$("#regen-btn").addEventListener("click", async () => {
  await runRegen($("#regen-btn"));
});

// ============== 聊天 tab ==============

let chatHistory = [];
let chatBusy = false;
let activeReqId = null;
let chatMetaShown = false;

async function initChat() {
  if (chatMetaShown) return;
  chatMetaShown = true;
  try {
    const meta = await api.chat.meta();
    $("#chat-meta").textContent = `${meta.model.split("-").slice(0, 4).join("-")}  ·  ${meta.url}`;
  } catch (e) { $("#chat-meta").textContent = `[无法连接] ${e?.message ?? e}`; }
}

const $stream = $("#chat-stream");
const $chatText = $("#chat-text");
const $chatForm = $("#chat-form");

function appendMsg(role, text) {
  const cls =
    role === "user" ? "msg-user" :
    role === "assistant" ? "msg-assistant" :
    role === "error" ? "msg-error" : "msg-system";
  const el = document.createElement("div");
  el.className = `msg ${cls}`;
  el.textContent = text;
  $stream.appendChild(el);
  $stream.scrollTop = $stream.scrollHeight;
  return el;
}

api.chat.onDelta(({ reqId, delta }) => {
  if (reqId !== activeReqId) return;
  const last = $stream.querySelector(".msg.msg-assistant.streaming");
  if (last) {
    const cur = last.dataset.full ?? "";
    last.dataset.full = cur + delta;
    last.textContent = cur + delta;
    $stream.scrollTop = $stream.scrollHeight;
  }
});

api.chat.onRag(({ matches }) => {
  if (!matches || matches.length === 0) return;
  // 在最后一条 user msg 之后插入引用 chips
  const lastUser = $stream.querySelector(".msg.msg-user:last-of-type");
  if (!lastUser) return;
  const chips = document.createElement("div");
  chips.className = "rag-refs";
  chips.innerHTML = matches.map((m) =>
    `<span class="ref-chip" title="相似度 ${(m.similarity * 100).toFixed(0)}%">参考 ${escape(m.date)} 的日记</span>`
  ).join("");
  lastUser.insertAdjacentElement("afterend", chips);
  $stream.scrollTop = $stream.scrollHeight;
});

// 后端补嵌完成后刷新当前列表
api.diary.onEmbedded(() => {
  if ($("#tab-diary").classList.contains("active")) loadDiaries();
  if ($("#tab-home").classList.contains("active")) loadHome();
});

$chatText.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    $chatForm.requestSubmit();
  }
});

$chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (chatBusy) return;
  const text = $chatText.value.trim();
  if (!text) return;

  chatBusy = true;
  $("#chat-send").disabled = true;
  $chatText.value = "";
  $chatText.disabled = true;

  appendMsg("user", text);
  chatHistory.push({ role: "user", content: text });

  const placeholder = appendMsg("assistant", "");
  placeholder.classList.add("streaming", "cursor");
  placeholder.dataset.full = "";

  try {
    const r = await api.chat.send(chatHistory, { temperature: 0.85 });
    activeReqId = r.reqId;
    placeholder.classList.remove("cursor", "streaming");
    if (!r.ok) {
      placeholder.remove();
      appendMsg("error", r.error ?? "未知错误");
      chatHistory.pop();
    } else {
      placeholder.textContent = r.full || "(空回应)";
      chatHistory.push({ role: "assistant", content: r.full });
    }
  } catch (err) {
    placeholder.remove();
    appendMsg("error", err.message ?? String(err));
    chatHistory.pop();
  } finally {
    chatBusy = false;
    $("#chat-send").disabled = false;
    $chatText.disabled = false;
    $chatText.focus();
  }
});

// ============== 全局错误兜底 ==============

window.addEventListener("unhandledrejection", (e) => {
  console.error("[unhandled rejection]", e.reason);
});
window.addEventListener("error", (e) => {
  console.error("[window error]", e.error ?? e.message);
});

// ============== 启动 ==============

(async function main() {
  if (!api) {
    document.body.innerHTML = `
      <div style="padding:60px;text-align:center;color:#c44;font-family:sans-serif">
        非 Electron 环境（window.lingji 缺失）。<br>
        请通过 <code>local\\start-electron.bat</code> 启动。
      </div>`;
    return;
  }
  $("#brand-sub").textContent = "本地端 · Ryzen AI · Electron";
  await loadHome();
})();
