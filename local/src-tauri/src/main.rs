// 灵记 LocalSoul · Tauri 2 入口
// 角色：把 agent/ Node 流水线包成桌面 app；UI 是 ../web 的极简单页。
// 不在这层做 LLM 推理或 SDXL；那些都通过 trigger_generate 子进程交给 scheduler.ts。

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    lingji_localsoul_lib::run()
}
