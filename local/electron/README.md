# 灵记 LocalSoul · 桌面端 (Electron)

> **角色**：纯本地单用户工具，写日记 + 看灵签 + 跟"灵记"聊天
> **不要**：登录 / 邀请码 / Supabase / Next.js / 云端服务
> **仅依赖**：Lemonade Server :13305（聊天 + 灵签生成）

## 一键启动
双击：
```
local\start-electron.bat
```

## 它做什么
| Tab | 功能 |
|---|---|
| 日记 | CRUD（本地 SQLite ~/.lingji/local.db）；心情 emoji；按时间排序 |
| 今日灵签 | 看最新生成的灵签；历史时间线；点"重跑"调 agent/scheduler.ts 重新生成 |
| 陪我聊聊 | 跟本地"灵记"流式对话，调 Lemonade :13305 chat completions |

## 功能背后
```
Electron 主进程 (main.js)
├─ better-sqlite3 直读写 ~/.lingji/local.db
├─ ipcMain handlers
│  ├─ diary:list / get / create / update / delete / stats
│  ├─ soulnote:today / list / portraitUrl / trigger / progress
│  └─ chat:send (流式) / abort / meta
└─ trigger 走 spawn `npx tsx agent/scheduler.ts`（与 CLI 行为一致）

Preload (preload.js, contextIsolated)
└─ window.lingji = { diary, soulnote, chat, runtime: "electron" }

Renderer (vanilla JS, 无框架)
└─ 三 tab + 弹窗，所有状态 in-memory
```

## ABI 切换（必须了解）
better-sqlite3 是 native binding，**Electron 33 (Node ABI 130) ≠ 系统 Node 24 (ABI 137)**。

| 用法 | 命令 |
|---|---|
| 跑 Electron 之前 | `npm run abi:electron`（start-electron.bat 已自动） |
| 跑 agent CLI / scheduler / smoke 之前 | `npm run abi:node` |

切错了会报 `NODE_MODULE_VERSION mismatch`；按上表切回去即可。

## 自定义
| 环境变量 | 默认 | 作用 |
|---|---|---|
| `LINGJI_LLM_BASE_URL` | http://localhost:13305/v1 | Lemonade Server 地址 |
| `LINGJI_LLM_MODEL` | Qwen3-Next-80B-A3B-Instruct-GGUF | 主模型 ID（chat + soulnote 都用） |
| `LINGJI_USER_ID` | local | 单用户标识（多人共用一台机时换） |
| `LINGJI_DB_PATH` | ~/.lingji/local.db | SQLite 路径 |
| `LINGJI_DEVTOOLS=1` | (off) | 启动时开 DevTools |

按 F12 也可临时开 DevTools。

## 数据位置
- 日记 + 灵签：`~/.lingji/local.db`（SQLite）
- 灵签画像：`~/灵记/灵签画/<日期>.png`
- 没了想全清：删上述两个目录

## 已知坑
- 聊天报 "fetch failed"：Lemonade Server 没在 :13305；启动它或改 `LINGJI_LLM_BASE_URL`
- "重跑"卡住：scheduler.ts 在跑，等右栏进度条；首次约 25-90s
- Renderer 里 `window.lingji is undefined`：没通过 .bat / npm 启动，是直接打开了 index.html

## 文件
```
electron/
├── main.js         主进程 + IPC + DB I/O + chat passthrough
├── preload.js      contextIsolated bridge
├── index.html      三 tab 骨架 + 日记弹窗
├── styles.css      灵记品牌色 + LXGW WenKai
├── renderer.js     渲染端逻辑（vanilla JS）
└── README.md       本文
```
