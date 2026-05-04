# 灵记 LocalSoul · Tauri 2 桌面壳

> **状态**：骨架已就位，未在本机执行 `cargo build` 验证（Rust 工具链由用户决定是否安装）。
> 其他层（Node CLI / scheduler.ts / agent/*）已在 `npm run smoke` 端到端验证。

## 角色
极简桌面 app，把 `local/agent/*` 流水线包成 GUI：
- 启动后读 `~/.lingji/local.db` 的 `soul_notes` 表，渲染最新灵签 + 最近 30 天历史；
- "生成 / 重跑" 按钮 → spawn `npx tsx agent/scheduler.ts`（与 Windows 计划任务同一入口，确保行为一致）；
- 不在 Rust 层做模型推理；模型/SDXL 配置全部收敛在 Node 层（plan §5 不变量）。

## 一次性环境
```powershell
# 1. Rust + Cargo (rustup.rs)
# 2. Tauri CLI
cargo install tauri-cli --version "^2.0"
# 3. WebView2 (Win11 默认已装)
```

## 开发
```bash
cd local
npm install                 # Node 侧依赖（agent/* + tsx）
cargo tauri dev             # 起 Tauri 窗口；frontendDist 指向 ../web
```

## 打包
```bash
cargo tauri build            # 生成 src-tauri/target/release/bundle/{nsis,msi}/...
```

## 文件
```
src-tauri/
  Cargo.toml              依赖：tauri 2 + rusqlite (bundled) + tauri-plugin-shell
  tauri.conf.json         窗口、CSP、bundle 配置；frontendDist=../web
  build.rs                tauri-build 标准入口
  capabilities/default.json  授权：shell:allow-execute、notification、dialog
  src/main.rs             windows_subsystem 入口
  src/lib.rs              三个 #[tauri::command]：
                          - read_today_soul_note(user_id)
                          - list_recent_soul_notes(user_id, limit)
                          - trigger_generate(force) — async, 调 npx tsx
  icons/icon.png          沿用 ../../public/icon-512.png
```

## 与 Web/iOS 构建的隔离
本目录不进任何 Vercel/Capacitor 构建：
- `local/` 在上层 `next.config.ts` 的 `pageExtensions`/`turbopack` 之外；
- Capacitor 项目根（`android/`、`ios/`）单独读 `out/`，不触达 `local/`。

## 仍未完成 / 已知阻塞
- **`cargo check` 未通过**：开发机已装 Rust 1.95.0 (rustup via winget)，但缺 MSVC 链接器。
  尝试过的工具链路径与失败原因：
  - `stable-x86_64-pc-windows-msvc` → `link.exe` 不在 PATH（找到 GNU coreutils `link` 反而出错）
  - `stable-x86_64-pc-windows-gnu` → rustup 自带的 `dlltool.exe` 是精简版，编 `windows-sys` 时
    "CreateProcess␍" 失败（缺配套 assembler）
  - VS Build Tools 2022 winget 静默装两次都返回 exit 1602 (installer aborted)；
    需要用户手动运行 `vs_BuildTools.exe` 走 UAC 弹窗装 VCTools workload（约 3-7GB）
- 推荐用户操作：
  ```powershell
  # 方式一：手动下载 vs_BuildTools.exe，UAC 弹窗里勾选 "Desktop development with C++"
  winget install Microsoft.VisualStudio.2022.BuildTools --interactive
  # 装完后从 Developer Command Prompt 跑：
  rustup default stable-x86_64-pc-windows-msvc
  cargo check
  cargo install tauri-cli --version "^2.0"
  cargo tauri dev
  ```
- 应用图标的 `.ico` / `.icns` 生成（目前只放了 PNG，Tauri 打包 Windows 时会自动转，但 macOS 需额外）；
- 系统托盘 + 开机自启（plan §2.2 强调"用户主动开机+定时"，托盘并非必需）。
