# 灵记 LocalSoul (笔记本端 / 参赛分支)
锐龙 AI Max+ 笔记本本地端守护，每日生成"灵签"反思与画像。Node CLI（P1+P4） → Tauri 壳（P6+）。

<directory>
db/schema.sql                本地 SQLite 表结构（diary 镜像 + soul_notes + sqlite-vec）
agent/types.ts               公共类型（DiaryEntry, SoulNote, ...）
agent/db.ts                  SQLite + sqlite-vec 打开与读写
agent/llm.ts                 GPU 主反思 LLM (LMStudio /v1，OpenAI 兼容；JSON mode)
agent/llm-npu.ts             NPU 草稿 LLM (Lemonade Server / FastFlowLM)；失败返回 null 不阻塞
agent/embed.ts               本地 embedding（同样走 OpenAI 兼容 endpoint）
agent/retrieve.ts            sqlite-vec 语义检索（"历史回声"）
agent/prompt.ts              灵签生成的系统提示与 JSON 形状
agent/sync.ts                Supabase → 本地 SQLite 单向增量同步（diary_entries + checkins）
agent/portrait.ts            Amuse / SDXL 文生图 → ~/灵记/灵签画/YYYY-MM-DD.png；失败"失图不失文"
agent/generate-soulnote.ts   编排入口：sync → 草稿 → RAG → 主反思 → 画像；可被 CLI / scheduler 复用
agent/scheduler.ts           Windows Task Scheduler 入口；幂等、env 配置驱动、Toast 通知
scripts/install-models.ps1   一次性下载比赛所需 GGUF / SDXL 模型
scripts/register-task.ps1    注册 / 注销 Windows 计划任务（每日 06:30）
scripts/verify-env.ps1       P0 一键诊断：Node / SQLite / LMStudio / Lemonade / ROCm / RAM / .env / 计划任务
scripts/mock-llm.mjs         离线烟雾：起 OpenAI 兼容 mock，让 P1 不依赖 LMStudio
scripts/smoke.mjs            端到端烟雾：mock + 真 SQLite + 真 generate-soulnote + 字段断言
scripts/snapshot-memory.ps1  单次 RAM/VRAM/进程快照（JSON line）
scripts/benchmark-pipeline.ps1  调起 scheduler 并以 2s 为间隔采样，落 NDJSON + 峰值 summary
src-tauri/                   Tauri 2 桌面壳（rusqlite 读 soul_notes + sidecar 调 scheduler）
                             — 待装 Rust 工具链后 cargo tauri dev/build；详见其 README.md
web/                         Tauri 前端（极简 vanilla HTML/JS/CSS）：今日灵签 + 历史列表 + 重跑按钮
.env.example                 LINGJI_* + SUPABASE_* 全量样例
</directory>

<config>
package.json   本地 workspace（与上层 Next.js 隔离，独立装依赖）
tsconfig.json  ESM + Node 22，target ES2023
</config>

## 角色定位
本目录是**比赛专属**笔记本端，**不**进 Web/Capacitor 构建产物。上层 [../CLAUDE.md](../CLAUDE.md) 描述的云端流水线保持不动，本地端只**额外消费** Supabase 数据并产出 `soul_notes`。

## 运行前置
1. 安装并启动 [LM Studio](https://lmstudio.ai/)（默认 `http://localhost:1234/v1`，OpenAI 兼容）。
2. 加载下列模型（详见 `scripts/install-models.ps1`）：
   - **主反思 LLM 默认**：`Qwen/Qwen3-Next-80B-A3B` MXFP4（38-42GB；落 64GB GPU UMA 内不动态借）
   - 拉满档：`openai/gpt-oss-120b` MXFP4（前置：BIOS UMA ≥ 96GB）
   - 兜底档：`openai/gpt-oss-20b` MXFP4（64GB SKU / 演示拍摄机）
   - 嵌入：`nomic-ai/nomic-embed-text-v1.5-GGUF`（768 维，~80MB）
3. **必装** 服务总线：[Lemonade Server](https://lemonade-server.ai/)，**实测默认 `http://localhost:13305/v1`**（不是 8000；端口见 `lemonade_server/bin/resources/defaults.json`）。
4. （可选 / 画像）安装 [Amuse](https://github.com/TensorStack-AI/AmuseAI)，启用 SDXL Lightning。

## P1 入口（手动单点跑通）
```bash
cd local && npm install
npm run soulnote:once -- --diary-file ./fixtures/sample-diaries.json
# 关掉 NPU / 画像，仅跑文字段：
npm run soulnote:once -- --diary-file ./fixtures/sample-diaries.json --no-npu --no-portrait
# 从 Supabase 拉最新数据再生成（需 SUPABASE_URL / SUPABASE_SERVICE_KEY）：
SUPABASE_URL=... SUPABASE_SERVICE_KEY=... npm run soulnote:once -- --sync --user-id <uuid>
```

## P4 入口（每日定时）
```powershell
# 注册：每天 06:30 自动跑
powershell -ExecutionPolicy Bypass -File scripts/register-task.ps1
# 立刻试跑一次（用于演示视频）
powershell -ExecutionPolicy Bypass -File scripts/register-task.ps1 -RunNow
# 注销
powershell -ExecutionPolicy Bypass -File scripts/register-task.ps1 -Unregister
```
`scheduler.ts` 完全由环境变量驱动（`LINGJI_*`），由 Task Scheduler 持有。退出码：
0=成功 / 1=已生成跳过 / 2=部分成功（无图） / 64=配置缺失 / 70=运行时错。

## 硬件假设（开发机 verify-env.ps1 实测）
- 物理 RAM：128 GB（DIMM 容量之和）
- OS 可见 RAM：63.6 GB
- GPU UMA frame buffer：64.4 GB（BIOS 启动时已分给 iGPU 当专属 VRAM）
- GPU：AMD Radeon 8060S (gfx1151)

这是 AI Max+ 的典型生产配置——CPU 池与 GPU 池**对半分**。
内存预算（按两池分别计）见 [../llmsrc/ryzen-ai-plan.md](../llmsrc/ryzen-ai-plan.md) §2.1。

## 内存协议
- 主 LLM 与 SDXL **不**长驻同进程：调度器先跑完文字段（GPU 主反思）再唤起 Amuse 出图。
- 嵌入模型可常驻（< 2GB）。
- 历史向量库 mmap 不计入 RSS 预算。

## 数据流
```
sync (P2) :  Supabase → diary_entries / checkins (本地 SQLite)
embed     :  diary.content → /v1/embeddings (LMStudio) → vec_diary 表
retrieve  :  query → embed → vec0 KNN → diary_entries JOIN
generate  :  yesterday + echoes + persona → /v1/chat/completions (JSON mode) → soul_notes
portrait  :  themes + moodArc → SDXL prompt → Amuse → ~/灵记/灵签画/YYYY-MM-DD.png
```

## 离线烟雾（不需要 LMStudio）
```bash
npm run smoke   # 起 mock-llm + 跑 generate-soulnote + 断言 SoulNote 字段；退出码 0 = 通过
```

## P7 内存基准（演示视频/PDF 取证）
```powershell
# 跑 scheduler 并实时采样，落 ndjson + summary.json，校验是否撞到 48GB 基线
powershell -ExecutionPolicy Bypass -File scripts/benchmark-pipeline.ps1
# 仅观察当前进程内存（不主动跑 scheduler）：
powershell -ExecutionPolicy Bypass -File scripts/benchmark-pipeline.ps1 -ObserveOnly -Duration 300
```
产物在 `benchmarks/<时间戳>/{samples.ndjson,summary.json,scheduler.log}`。

## P6 桌面 UI 入口
- 上层 Next.js dashboard 顶部多了 `<TodaySoulNoteCard />`（见 `../components/local/`），
  仅当运行在 Tauri 壳内（`window.__TAURI_INTERNALS__`）才渲染；Web/Capacitor 构建无害。
- Tauri 壳本身在 `src-tauri/`，前端在 `web/`；走独立窗口时也能用同一个 `local-bridge.ts`。

## 协议
凡新增/修改 `agent/*.ts` 必须保持顶部的 `[INPUT]/[OUTPUT]/[POS]/[PROTOCOL]` 头与上层 `lib/*.ts` 一致。
PowerShell 脚本必须以 UTF-8 BOM 保存（Windows PowerShell 5.1 默认 Win-1252，否则中文注释会让 parser 炸）。
