# 灵记 LocalSoul

> **AMD 锐龙 AI Max+ 笔记本上完全离线的 AI 灵魂日记**
> 写日记 + AI 反思 + 长上下文 RAG 聊天，全部跑在本地。原始日记永不离开你的笔记本。
>
> 锐龙 AI 智能体创新应用大赛 · 专业组参赛作品
> 基于现有"灵记"App ([web/iOS/Android](https://github.com/SpokieKid/soul-note))
> 改造的本地化版本，主分支 = 完整 Electron 桌面端

---

## 一句话亮点

**唯一一款把 80B MoE 主反思模型 + 流式聊天 + 跨季节 RAG 全部本地化**的 AI 日记工具。
跑在 AMD Radeon 8060S iGPU + 64GB GPU UMA 上，实测峰值 70+ GB 内存，
稳压大赛 48 GB 基线。

## 适用场景

如果你：
- 把日记当**情感卸载**而不只是事件记录
- 在意"AI 看到我私生活"这件事
- 拥有 AMD Ryzen AI Max+ 395 笔记本（128 GB / 64 GB GPU UMA）

那么 LocalSoul 是为你做的。

## 核心功能

| Tab | 功能 |
|---|---|
| 🏠 首页 | hero greeting + 今日灵签 + AI Memory + 最近日记 |
| 📝 日记 | CRUD + 8 种心情 emoji + **本地嵌入**（写完即可被 AI 引用） |
| ✨ 小灵 | 流式 AI 对话 + **本地 RAG 自动召回相关日记** |
| 🔮 灵签 | 当日灵签 + 历史时间线 + "重跑"调本地 LLM 重新反思 |

## 本地栈

```
Lemonade Server :13305 (AMD 官方统一总线)
  ├─ Qwen3-Next-80B-A3B-Instruct-GGUF (MXFP4, 38-42GB GPU)  ← 主反思 + 聊天
  └─ nomic-embed-text-v1-GGUF (768d, ~80MB)                  ← 日记嵌入

Electron 桌面壳
  ├─ better-sqlite3 + sqlite-vec (~/.lingji/local.db)
  └─ 复刻 Web 版灵记 UI（侧边栏 + DiaryCard + MessageBubble + LXGW WenKai）
```

## 30 秒复跑指引

### 前置（一次性，约 30 分钟，多数是下载等待）
1. 安装 [Lemonade Server](https://lemonade-server.ai/) → 启动它（默认 :13305）
2. 在 Lemonade GUI 加载两个模型：
   - `Qwen3-Next-80B-A3B-Instruct-GGUF` (~30 GB)
   - `nomic-embed-text-v1-GGUF` (~80 MB)
3. 装 Node 22+ 和 Python 3.12（electron-rebuild 需要）

### 启动
```bash
git clone https://github.com/SpokieKid/soul-note-amd
cd soul-note-amd/local
npm install
./start-electron.bat
```

### 验证
- 双击 `local\start-electron.bat`
- 应该弹出 Electron 窗口，标题"灵记 LocalSoul"
- 切到"日记"tab 看 14 条 fixture 数据
- 切到"小灵"tab 发一句话，AI 应该流式回应并引用日记

## 比赛三大原则

| 原则 | 实测证据 |
|---|---|
| **大内存必要性 (≥48 GB)** | 实测峰值 **70.83 GB** RAM+VRAM ([benchmark](./local/fixtures/submission-benchmark/)) |
| **笔记本形态必要性** | 电池供电下完整工作；早写-夜读闭环（写日记发生在笔记本，反思也发生在笔记本） |
| **端侧必要性** | 主反思 / 嵌入 / RAG 全本地；云同步可选关闭；无 API 成本 |

## 文档

- 📄 **[完整提交说明 (PDF 草稿)](./llmsrc/p8-submission.md)** ← 评委主要阅读
- 📐 [架构与选型 plan](./llmsrc/ryzen-ai-plan.md)
- 🔬 [选型调研依据](./llmsrc/ryzen-ai-research.md)
- 📦 [Electron 桌面壳说明](./local/electron/README.md)
- 🛠 [部署 runbook](./llmsrc/setup-guide.md)

## 工程清单

```
soul-note-amd/
├── local/                       ← 本方案核心交付（脱离 Web/Capacitor 构建）
│   ├── electron/                Electron 桌面壳
│   ├── agent/                   Node CLI 流水线 (灵签生成)
│   ├── scripts/                 PowerShell 工具 (verify / benchmark / 计划任务)
│   ├── fixtures/                14 条脱敏日记 + 实测 benchmark 数据
│   └── start-electron.bat       一键启动
├── llmsrc/                      项目说明 + plan + 调研 + 提交材料
├── lib/, app/, components/      原"灵记" Web 端代码（不被本方案修改）
├── ios/, android/               原 Capacitor 移动端（不被本方案修改）
└── ...
```

## 开发命令

```bash
cd local

# 启动 Electron 桌面壳
./start-electron.bat                  # 推荐
npm run electron:dev                  # 等价

# 切 ABI（better-sqlite3 是 native binding，Electron 33 ≠ Node 24）
npm run abi:electron                  # 跑 Electron 之前
npm run abi:node                      # 跑 agent CLI / smoke 之前

# 离线烟雾测试（不需要 Lemonade）
npm run smoke

# 内存基准
powershell -File scripts/benchmark-pipeline.ps1 -ObserveOnly -Duration 30
```

## 协议
本仓库继承上游"灵记" Web 项目的 license。
本地化部分（`local/` 目录）由参赛者新增，沿用同 license。

— 详细技术细节见 [llmsrc/p8-submission.md](./llmsrc/p8-submission.md)
