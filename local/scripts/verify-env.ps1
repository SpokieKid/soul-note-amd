# 探测本地端依赖是否就位。打印一份"红绿灯"诊断，不做安装。
# 使用：powershell -ExecutionPolicy Bypass -File local/scripts/verify-env.ps1

$ErrorActionPreference = "Continue"

function Write-Status($label, $ok, $detail) {
  if ($ok) {
    Write-Host ("[OK]   {0,-32} {1}" -f $label, $detail) -ForegroundColor Green
  } else {
    Write-Host ("[MISS] {0,-32} {1}" -f $label, $detail) -ForegroundColor Yellow
  }
}

function Write-Fail($label, $detail) {
  Write-Host ("[FAIL] {0,-32} {1}" -f $label, $detail) -ForegroundColor Red
}

function Test-OpenAiServer($name, $url, $purpose) {
  try {
    $r = Invoke-RestMethod -Uri "$url/models" -Method Get -TimeoutSec 3
    $models = if ($r.data) { ($r.data | ForEach-Object { $_.id }) -join ", " } else { "(empty)" }
    Write-Status $name $true "$purpose; models: $models"
    return $true
  } catch {
    Write-Status $name $false "$purpose @ $url not reachable"
    return $false
  }
}

Write-Host "======================================================" -ForegroundColor Cyan
Write-Host " 灵记 LocalSoul · 环境诊断" -ForegroundColor Cyan
Write-Host "======================================================" -ForegroundColor Cyan

# 1. Node + npm
$node = $(if ($cmd = Get-Command node -ErrorAction SilentlyContinue) { $cmd.Source })
if ($node) {
  $ver = & node --version
  Write-Status "Node.js" $true "$ver @ $node"
} else {
  Write-Fail "Node.js" "未安装；建议 Node 22+"
}

$npx = $(if ($cmd = Get-Command npx -ErrorAction SilentlyContinue) { $cmd.Source })
if (-not $npx) { Write-Fail "npx" "缺失，无法运行 tsx" }

# 2. local/ 依赖
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$nodeModules = Join-Path $projectRoot "node_modules"
if (Test-Path $nodeModules) {
  Write-Status "local/node_modules" $true $nodeModules
} else {
  Write-Status "local/node_modules" $false "未安装；cd local && npm install"
}

# 3. SQLite native build
try {
  Push-Location $projectRoot
  $sqliteOk = & npx --no-install tsx -e "import('better-sqlite3').then(m=>{const d=new m.default(':memory:');console.log('ok');})" 2>&1
  if ($LASTEXITCODE -eq 0 -and $sqliteOk -match 'ok') {
    Write-Status "better-sqlite3 native" $true "load OK"
  } else {
    Write-Fail "better-sqlite3 native" "load failed: $sqliteOk"
  }
} finally {
  Pop-Location
}

# 4. Lemonade Server (主服务总线，必装)
# 实测默认端口 :13305（lemonade_server/bin/resources/defaults.json）
$lemOk = Test-OpenAiServer "Lemonade Server :13305" "http://localhost:13305/v1" "主反思 LLM + NPU 草稿统一总线"

# 5. LM Studio (可选；仅演示视频可视化用)
$lmOk = Test-OpenAiServer "LM Studio :1234 (可选)" "http://localhost:1234/v1" "GUI 可视化辅助；非必需"

# 6. AMD GPU 探测 + 驱动版本（Adrenalin 25.x+）
try {
  $gpus = Get-CimInstance Win32_VideoController | Where-Object { $_.Name -match 'AMD|Radeon' }
  if ($gpus) {
    foreach ($g in $gpus) {
      $verRaw = $g.DriverVersion
      # Adrenalin 25.x ≈ driver major 32；24.x ≈ 31；23.x ≈ 30。简单按 major 判断
      $major = if ($verRaw -match '^(\d+)\.') { [int]$matches[1] } else { 0 }
      $isAdrenalin25 = $major -ge 32
      $tag = if ($isAdrenalin25) { "(Adrenalin 25.x+ ✓)" } else { "(建议升级到 Adrenalin 25.x+ — driver major ≥ 32)" }
      Write-Status "AMD GPU" $isAdrenalin25 "$($g.Name)  driver=$verRaw $tag"
    }
  } else {
    Write-Status "AMD GPU" $false "未检测到 AMD GPU；非比赛设备"
  }
} catch {
  Write-Fail "AMD GPU detect" $_.Exception.Message
}

# 7. NPU driver (XDNA2 / Ryzen AI)
try {
  $npu = Get-PnpDevice -Class System -ErrorAction SilentlyContinue | Where-Object {
    $_.FriendlyName -match 'NPU|Neural|XDNA|AI Processor'
  }
  if (-not $npu) {
    $npu = Get-PnpDevice -ErrorAction SilentlyContinue | Where-Object {
      $_.FriendlyName -match 'AMD IPU|XDNA' -and $_.Status -eq 'OK'
    }
  }
  if ($npu) {
    $first = $npu | Select-Object -First 1
    $drv = Get-PnpDeviceProperty -InstanceId $first.InstanceId -KeyName DEVPKEY_Device_DriverVersion -ErrorAction SilentlyContinue
    $ver = if ($drv) { $drv.Data } else { "?" }
    # NPU driver 建议 ≥ 32.0.203.x（Ryzen AI 1.7+）
    $verOk = $ver -and ($ver -match '^(\d+)\.(\d+)\.(\d+)\.' -and [int]$matches[1] -ge 32 -and [int]$matches[3] -ge 203)
    $tag = if ($verOk) { "(≥ 32.0.203 ✓)" } else { "(建议 ≥ 32.0.203.x，见 ryzenai.docs.amd.com)" }
    Write-Status "NPU driver" $verOk "$($first.FriendlyName) v$ver $tag"
  } else {
    Write-Status "NPU driver" $false "未检测到 NPU 设备；可装 Ryzen AI Software 1.7+ 自带的驱动包"
  }
} catch {
  Write-Status "NPU driver" $false "探测失败：$($_.Exception.Message)"
}

# 8. ROCm rocm-smi (可选；llamacpp-rocm 主路径用)
$rocm = $(if ($cmd = Get-Command rocm-smi -ErrorAction SilentlyContinue) { $cmd.Source })
if ($rocm) {
  $line = & rocm-smi --showproductname 2>&1 | Select-String "GPU" | Select-Object -First 1
  Write-Status "ROCm rocm-smi" $true "$line"
} else {
  Write-Status "ROCm rocm-smi" $false "未在 PATH；ROCm 7 装上后 llamacpp-rocm 后端 +20-30% TPS（Vulkan 兜底亦可）"
}

# 9. Windows 11 版本（建议 24H2+）
try {
  $os = Get-CimInstance Win32_OperatingSystem
  $build = [int]$os.BuildNumber
  # Win11 24H2 = build 26100+；23H2 = 22631
  $is24H2 = $build -ge 26100
  $tag = if ($is24H2) { "(24H2+ ✓)" } else { "(建议升级到 24H2+，NPU/ROCm 路径更稳)" }
  Write-Status "Windows version" $is24H2 "$($os.Caption) build=$build $tag"
} catch {
  Write-Fail "Windows version" $_.Exception.Message
}

# 10. 内存（应 >= 48GB 才能撞基线；区分物理 vs OS 可见 vs GPU UMA）
try {
  $installedGB = [math]::Round((Get-CimInstance Win32_PhysicalMemory | Measure-Object Capacity -Sum).Sum / 1GB, 1)
  $visibleGB   = [math]::Round((Get-CimInstance Win32_OperatingSystem).TotalVisibleMemorySize / 1024 / 1024, 1)
  $umaGB       = [math]::Round($installedGB - $visibleGB, 1)
  if ($installedGB -ge 48) {
    Write-Status "Physical RAM (DIMM)" $true "$installedGB GB"
  } else {
    Write-Status "Physical RAM (DIMM)" $false "$installedGB GB (< 48GB plan §2.1 基线)"
  }
  Write-Status "OS-visible RAM" $true "$visibleGB GB (Windows 实际可分配给进程)"
  if ($umaGB -ge 8) {
    Write-Status "GPU UMA frame buffer" $true "$umaGB GB (BIOS 已分给 iGPU；可被 ROCm/Vulkan 直接当 VRAM 用)"
  } elseif ($umaGB -gt 0) {
    Write-Status "GPU UMA frame buffer" $false "$umaGB GB (建议 BIOS 调到 ≥ 32GB 给 iGPU)"
  }
} catch {
  Write-Fail "Total RAM detect" $_.Exception.Message
}

# 11. .env
$envFile = Join-Path $projectRoot ".env"
if (Test-Path $envFile) {
  Write-Status ".env" $true $envFile
} else {
  Write-Status ".env" $false "缺失；可 cp .env.example .env 后填值（仅同步功能强制需要）"
}

# 12. Windows 计划任务
$task = Get-ScheduledTask -TaskName "LingJi-LocalSoul-Daily" -ErrorAction SilentlyContinue
if ($task) {
  $info = Get-ScheduledTaskInfo -TaskName "LingJi-LocalSoul-Daily"
  Write-Status "Daily task" $true "next run: $($info.NextRunTime)"
} else {
  Write-Status "Daily task" $false "未注册；运行 scripts/register-task.ps1 即可"
}

Write-Host ""
Write-Host "======================================================" -ForegroundColor Cyan
Write-Host " 总结" -ForegroundColor Cyan
Write-Host "======================================================" -ForegroundColor Cyan
if (-not $lemOk) {
  Write-Host "→ 必装：从 https://lemonade-server.ai/ 装 Lemonade Server，启动后默认 :13305" -ForegroundColor Yellow
  Write-Host "  Lemonade 是主服务总线（AMD 官方），不装无法跑主反思" -ForegroundColor Yellow
}
if (-not $lmOk) {
  Write-Host "→ LM Studio 不是必需的，跳过即可（仅做演示视频可视化时启动）" -ForegroundColor DarkGray
}
Write-Host "完成 [OK] 后即可：npm run soulnote:once -- --diary-file fixtures/sample-diaries.json" -ForegroundColor Green
