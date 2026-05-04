# 一次性内存快照：物理内存使用 + 关键进程 RSS + GPU VRAM (rocm-smi 可用时)。
# 输出一行 JSON 到 stdout，便于被 benchmark-pipeline.ps1 串成 NDJSON。
#
# 用法：
#   powershell -ExecutionPolicy Bypass -File scripts/snapshot-memory.ps1
#   powershell -ExecutionPolicy Bypass -File scripts/snapshot-memory.ps1 | ConvertFrom-Json

[CmdletBinding()]
param()

$ErrorActionPreference = "SilentlyContinue"

# 关心的进程关键字（小写匹配 ProcessName / Path）
$WATCH = @(
  @{ Name = "lmstudio";   Match = @("LM Studio", "lms-server", "lmstudio") },
  @{ Name = "lemonade";   Match = @("lemonade", "lemonade-server") },
  @{ Name = "amuse";      Match = @("amuse") },
  @{ Name = "node";       Match = @("node", "tsx") },
  @{ Name = "ollama";     Match = @("ollama") },
  @{ Name = "llama-cpp";  Match = @("llama-server", "llama-cli") }
)

function Get-PhysicalRam {
  $os = Get-CimInstance Win32_OperatingSystem
  $dimms = Get-CimInstance Win32_PhysicalMemory
  $installedMb = [math]::Round(($dimms | Measure-Object Capacity -Sum).Sum / 1MB, 0)
  $visibleMb   = [math]::Round($os.TotalVisibleMemorySize / 1024, 0)
  return @{
    installed_mb = $installedMb
    total_mb = $visibleMb
    free_mb  = [math]::Round($os.FreePhysicalMemory / 1024, 0)
    used_mb  = [math]::Round(($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) / 1024, 0)
    gpu_uma_mb = [math]::Max(0, $installedMb - $visibleMb)
  }
}

function Get-WatchedProcesses {
  $procs = Get-Process | Select-Object Name, Path, WorkingSet64, Id
  $out = @{}
  foreach ($w in $WATCH) {
    $matched = $procs | Where-Object {
      $name = $_.Name
      $path = $_.Path
      ($w.Match | Where-Object { ($name -and $name -match $_) -or ($path -and $path -match $_) }).Count -gt 0
    }
    if ($matched) {
      $totalMb = [math]::Round(($matched | Measure-Object WorkingSet64 -Sum).Sum / 1MB, 1)
      $out[$w.Name] = @{
        rss_mb = $totalMb
        count  = $matched.Count
        pids   = @($matched | ForEach-Object { $_.Id })
      }
    } else {
      $out[$w.Name] = @{ rss_mb = 0; count = 0; pids = @() }
    }
  }
  return $out
}

function Get-VramMb {
  # 优先 Windows 内置 GPU performance counter（无需 rocm-smi）
  $counters = Get-Counter '\GPU Process Memory(*)\Dedicated Usage' -ErrorAction SilentlyContinue
  if ($counters) {
    $byPid = @{}
    foreach ($s in $counters.CounterSamples) {
      if ($s.CookedValue -lt 1MB) { continue }
      $m = [regex]::Match($s.InstanceName, 'pid_(\d+)')
      if (-not $m.Success) { continue }
      $p = [int]$m.Groups[1].Value
      if ($byPid.ContainsKey($p)) { $byPid[$p] += $s.CookedValue } else { $byPid[$p] = $s.CookedValue }
    }
    $totalBytes = 0
    foreach ($v in $byPid.Values) { $totalBytes += $v }
    # 找最大用户：通常是 llama-server（Lemonade 主模型）
    $top = ""
    $topMb = 0
    foreach ($k in $byPid.Keys) {
      $proc = Get-Process -Id $k -ErrorAction SilentlyContinue
      $mb = [math]::Round($byPid[$k] / 1MB, 0)
      if ($mb -gt $topMb -and $proc) { $topMb = $mb; $top = "$($proc.Name)(pid $k)" }
    }
    return @{
      available = $true
      backend   = "win-perfcounter"
      used_mb   = [math]::Round($totalBytes / 1MB, 0)
      top_user  = $top
      top_user_mb = $topMb
      total_mb  = $null  # GPU UMA 总量在 verify-env 已经 detect (~64GB)
    }
  }
  $rocm = Get-Command rocm-smi -ErrorAction SilentlyContinue
  if (-not $rocm) {
    return @{ available = $false; total_mb = $null; used_mb = $null; backend = "none" }
  }
  try {
    $json = & rocm-smi --showmeminfo vram --json 2>$null | ConvertFrom-Json
    $card = $json.PSObject.Properties | Select-Object -First 1
    if ($card) {
      $info = $card.Value
      $total = $info.'VRAM Total Memory (B)'
      $used  = $info.'VRAM Total Used Memory (B)'
      return @{
        available = $true
        backend   = "rocm-smi"
        total_mb  = if ($total) { [math]::Round([double]$total / 1MB, 0) } else { $null }
        used_mb   = if ($used)  { [math]::Round([double]$used  / 1MB, 0) } else { $null }
      }
    }
  } catch {}
  return @{ available = $true; backend = "rocm-smi"; total_mb = $null; used_mb = $null; error = "parse failed" }
}

$snapshot = @{
  ts        = (Get-Date).ToString("o")
  ram       = Get-PhysicalRam
  vram      = Get-VramMb
  processes = Get-WatchedProcesses
}

$snapshot | ConvertTo-Json -Depth 6 -Compress
