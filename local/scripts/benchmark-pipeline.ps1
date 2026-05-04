# 在 scheduler.ts 跑流水线时持续采样内存，输出 NDJSON 时序 + 峰值汇总。
# 用于演示视频/PDF 的 plan §7 验收：峰值 RAM+VRAM ≥ 48GB。
#
# 用法：
#   powershell -ExecutionPolicy Bypass -File scripts/benchmark-pipeline.ps1
#   # 或仅观察现有进程（不主动跑 scheduler）：
#   powershell -ExecutionPolicy Bypass -File scripts/benchmark-pipeline.ps1 -ObserveOnly -Duration 300

[CmdletBinding()]
param(
  [int]$IntervalSec = 2,
  [int]$Duration = 600,
  [string]$OutDir = $null,
  [switch]$ObserveOnly,
  [switch]$Force,
  [int]$BaselineGB = 48
)

$ErrorActionPreference = "Stop"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$snapshotScript = Join-Path $PSScriptRoot "snapshot-memory.ps1"

if (-not $OutDir) {
  $stamp = (Get-Date).ToString("yyyyMMdd-HHmmss")
  $OutDir = Join-Path $projectRoot "benchmarks\$stamp"
}
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$ndjson = Join-Path $OutDir "samples.ndjson"
$summary = Join-Path $OutDir "summary.json"

Write-Host "灵记 LocalSoul · 内存基准测试" -ForegroundColor Cyan
Write-Host "  采样间隔 : $IntervalSec s"
Write-Host "  最长时长 : $Duration s"
Write-Host "  输出目录 : $OutDir"
Write-Host ""

# 1. 启动 scheduler.ts (除非 ObserveOnly)
$schedulerJob = $null
if (-not $ObserveOnly) {
  $env:LINGJI_FORCE = if ($Force) { "1" } else { $env:LINGJI_FORCE }
  Write-Host "→ 启动 scheduler.ts (npx tsx agent/scheduler.ts)" -ForegroundColor Green
  $schedulerJob = Start-Job -ScriptBlock {
    param($root)
    Set-Location $root
    & npx tsx agent/scheduler.ts 2>&1
  } -ArgumentList $projectRoot
}

# 2. 采样循环
$start = Get-Date
$peakRamMb = 0
$peakVramMb = 0
$peakSnapshot = $null
$samples = 0

try {
  while ($true) {
    $elapsed = ((Get-Date) - $start).TotalSeconds
    if ($elapsed -ge $Duration) {
      Write-Host "→ 已达最长时长 $Duration s，停止采样" -ForegroundColor Yellow
      break
    }
    if ($schedulerJob -and $schedulerJob.State -in @("Completed", "Failed", "Stopped")) {
      Write-Host "→ scheduler.ts 退出（state=$($schedulerJob.State)），多采 5 个样本作为冷却" -ForegroundColor Yellow
      for ($i = 0; $i -lt 5; $i++) {
        & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $snapshotScript | Add-Content $ndjson
        Start-Sleep -Seconds $IntervalSec
      }
      break
    }

    $line = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $snapshotScript
    Add-Content $ndjson $line
    $samples++

    try {
      $obj = $line | ConvertFrom-Json
      $ramUsed = $obj.ram.used_mb
      $vramUsed = if ($obj.vram.available) { $obj.vram.used_mb } else { 0 }
      if ($ramUsed -gt $peakRamMb) { $peakRamMb = $ramUsed; $peakSnapshot = $obj }
      if ($vramUsed -and $vramUsed -gt $peakVramMb) { $peakVramMb = $vramUsed }
      $vramSafe = if ($null -ne $vramUsed) { $vramUsed } else { 0 }
      $vramDisp = if ($null -ne $vramUsed) { $vramUsed } else { "n/a" }
      $combined = $ramUsed + $vramSafe
      $procStr = (($obj.processes.PSObject.Properties | Where-Object { $_.Value.rss_mb -gt 0 } | ForEach-Object { "$($_.Name)=$($_.Value.rss_mb)MB" }) -join " ")
      Write-Host ("[{0,4}s] RAM={1,6} MB  VRAM={2,6} MB  Sum={3,6} MB  {4}" -f `
        [int]$elapsed, $ramUsed, $vramDisp, $combined, $procStr)
    } catch {}

    Start-Sleep -Seconds $IntervalSec
  }
} finally {
  if ($schedulerJob) {
    Wait-Job $schedulerJob -Timeout 30 | Out-Null
    $stdout = Receive-Job $schedulerJob -Keep
    Remove-Job $schedulerJob -Force | Out-Null
    $stdout | Set-Content (Join-Path $OutDir "scheduler.log")
  }
}

# 3. 汇总
$peakSumGb = [math]::Round(($peakRamMb + $peakVramMb) / 1024, 2)
$summaryObj = @{
  started_at      = $start.ToString("o")
  ended_at        = (Get-Date).ToString("o")
  samples         = $samples
  peak_ram_mb     = $peakRamMb
  peak_vram_mb    = $peakVramMb
  peak_total_gb   = $peakSumGb
  baseline_gb     = $BaselineGB
  meets_baseline  = ($peakSumGb -ge $BaselineGB)
  peak_snapshot   = $peakSnapshot
}
$summaryObj | ConvertTo-Json -Depth 8 | Set-Content $summary

Write-Host ""
Write-Host "======================================================" -ForegroundColor Cyan
if ($summaryObj.meets_baseline) {
  Write-Host (" 峰值 RAM+VRAM = {0} GB  ✓  达到 plan §2.1 基线 ({1} GB)" -f $peakSumGb, $BaselineGB) -ForegroundColor Green
} else {
  Write-Host (" 峰值 RAM+VRAM = {0} GB  ✗  低于 plan §2.1 基线 ({1} GB)" -f $peakSumGb, $BaselineGB) -ForegroundColor Yellow
  Write-Host " → 同时打开 SDXL + 32K context + 多日记 RAG 召回，再跑一次" -ForegroundColor Yellow
}
Write-Host "======================================================" -ForegroundColor Cyan
Write-Host "样本：$ndjson"
Write-Host "汇总：$summary"
