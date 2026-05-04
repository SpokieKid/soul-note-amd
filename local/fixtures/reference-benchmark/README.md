# Reference benchmark snapshot

这是 `scripts/benchmark-pipeline.ps1 -ObserveOnly -Duration 12 -IntervalSec 3` 在
**空载状态下**（未启动 LM Studio / Lemonade / Amuse）的输出，用作：

1. **演示视频拍摄前的对照基线** —— 录制时再跑一次完整 `benchmark-pipeline.ps1`
   （非 ObserveOnly，会驱动 scheduler.ts），与本快照对比即可清楚看出 LLM + SDXL
   并发驻留贡献了多少 GB；
2. **schema 文档** —— 给评委展示 `samples.ndjson` / `summary.json` 的字段含义；
3. **诊断本机 BIOS UMA 配置** —— `peak_snapshot.ram` 三个数字的关系：
   `installed_mb` (物理 DIMM 总和)
       = `total_mb` (OS 可见)
       + `gpu_uma_mb` (BIOS 分给 iGPU 的专属 VRAM)

## 本机 (开发机) 实测
- `installed_mb`: 131072 MB ≈ 128 GB（DIMM 容量之和）
- `total_mb`:      65176 MB ≈ 63.6 GB（Windows 实际可分配给进程）
- `gpu_uma_mb`:    65896 MB ≈ 64.4 GB（BIOS 分给 iGPU 当 VRAM）
- `used_mb`:       ~20.7 GB（空载 Windows + 终端进程）

详见 [../../llmsrc/ryzen-ai-plan.md](../../llmsrc/ryzen-ai-plan.md) §2.1 的两池预算表。
