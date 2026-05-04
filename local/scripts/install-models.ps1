# 一次性打印部署清单：服务承载层 + 模型 + 文生图。
# 核心：Lemonade Server (AMD 官方) 是唯一必装服务总线；模型走它的 OpenAI 兼容 API。
# LM Studio 仅作为可视化辅助（演示视频里漂亮的曲线图）；不是必装。
$ErrorActionPreference = "Stop"

Write-Host "灵记 LocalSoul · 部署清单（2026-04 调研版）" -ForegroundColor Cyan
Write-Host ""
Write-Host "[必装] 服务承载层" -ForegroundColor Green
Write-Host "  - Lemonade Server   : https://lemonade-server.ai/  (AMD 官方背书；统一 OpenAI 兼容 API)"
Write-Host "                        实测默认 :13305 (defaults.json)；内置 llamacpp-rocm/Vulkan/flm/sdcpp"
Write-Host ""
Write-Host "[必装] AMD 驱动栈" -ForegroundColor Green
Write-Host "  - Adrenalin 25.x     : https://www.amd.com/en/support  (Radeon 8060S 显卡驱动)"
Write-Host "  - NPU driver ≥ 32.0.203.x : 见 https://ryzenai.docs.amd.com/  (Ryzen AI Software 安装包内)"
Write-Host "  - Windows 11 24H2+   : 设置 > 系统 > 关于 检查"
Write-Host ""
Write-Host "[可选] 文生图通道（独立进程，走 iGPU）" -ForegroundColor Yellow
Write-Host "  - Amuse 3.0         : https://github.com/TensorStack-AI/AmuseAI  (Strix Halo SDXL +40% 优化)"
Write-Host "  - 备选 ComfyUI portable + ROCm 7.1.1"
Write-Host ""
Write-Host "[可选] LM Studio (仅演示视频可视化用)" -ForegroundColor Yellow
Write-Host "  - https://lmstudio.ai/   GUI 看 TPS / TTFT 曲线很漂亮，非必需"
Write-Host ""
Write-Host "[不需要] 单独装 Ryzen AI Software" -ForegroundColor DarkGray
Write-Host "  Lemonade Server 已经把 ryzenai-llm + flm 作为后端打包；除非你要做 ONNX"
Write-Host "  转换 / Quark 量化 / 自研 C++，否则不用直接装 ryzen-ai-lt-1.7.x.exe"
Write-Host ""
Write-Host "请通过 Lemonade Server 加载下列模型（lemonade-server pull <id>）：" -ForegroundColor Cyan
Write-Host ""

$models = @(
  @{ Role = "主反思 LLM · 默认 (128GB / 64GB GPU UMA)"; Id = "Qwen/Qwen3-Next-80B-A3B-GGUF";                Notes = "≈38-42GB；MoE A3B；落进 64GB GPU 池不动态借" }
  @{ Role = "主反思 LLM · 拉满 (BIOS 96GB UMA)";        Id = "lmstudio-community/gpt-oss-120b-MXFP4-GGUF";   Notes = "≈60-66GB；MoE A5.1B；30-40 tk/s @ 4K context" }
  @{ Role = "主反思 LLM · 兜底 (64GB SKU / 演示)";      Id = "lmstudio-community/gpt-oss-20b-MXFP4-GGUF";    Notes = "≈14-18GB；MoE A3.6B；流水线一致，质量稍降" }
  @{ Role = "嵌入模型 (常驻)";                          Id = "nomic-ai/nomic-embed-text-v1.5-GGUF";          Notes = "Q4_K_M ≈80MB；768 维" }
)

$i = 1
foreach ($m in $models) {
  Write-Host ("[{0}] {1}" -f $i, $m.Role) -ForegroundColor Yellow
  Write-Host ("    Model ID : {0}" -f $m.Id)
  Write-Host ("    Notes    : {0}" -f $m.Notes)
  Write-Host ""
  $i++
}

Write-Host "NPU 草稿小模型（Lemonade flm 后端，同 :13305）：" -ForegroundColor Cyan
Write-Host "  - FastFlowLM Qwen3-1.7B-NPU  https://fastflowlm.com/"
Write-Host "    （注：Strix Halo NPU 加速对 LLM 有限，主要价值是低功耗预热）"
Write-Host ""
Write-Host "启动 Lemonade Server，确认 http://localhost:13305/v1/models 有响应后：" -ForegroundColor Green
Write-Host "  npm --prefix local install"
Write-Host "  npm --prefix local run soulnote:once -- --diary-file ./local/fixtures/sample-diaries.json"
Write-Host ""
Write-Host "环境诊断：powershell -ExecutionPolicy Bypass -File local/scripts/verify-env.ps1"
