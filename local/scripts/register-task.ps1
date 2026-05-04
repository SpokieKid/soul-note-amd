# 注册 Windows Task Scheduler 任务：每天 06:30 调起 灵记 LocalSoul 调度器。
#
# 使用：
#   powershell -ExecutionPolicy Bypass -File local/scripts/register-task.ps1            # 注册
#   powershell -ExecutionPolicy Bypass -File local/scripts/register-task.ps1 -Unregister # 注销
#   powershell -ExecutionPolicy Bypass -File local/scripts/register-task.ps1 -RunNow     # 立刻试跑一次
#
# 设计要点（见 plan §2.2）：
# - LogonType = Interactive，仅当用户已登录时跑（盒盖断电不强行唤醒）
# - StartWhenAvailable = True，错过启动时间会在下次唤醒后补跑（差旅场景）
# - 不允许并发执行，单次最长运行时长 30 分钟

[CmdletBinding()]
param(
  [switch]$Unregister,
  [switch]$RunNow,
  [string]$TaskName = "LingJi-LocalSoul-Daily",
  [string]$RunTime = "06:30",
  [string]$NodeExe = $null,
  [string]$ProjectRoot = $null
)

$ErrorActionPreference = "Stop"

if (-not $ProjectRoot) {
  $ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
}
$SchedulerJs = Join-Path $ProjectRoot "agent\scheduler.ts"

if ($Unregister) {
  if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    Write-Host "已注销任务 $TaskName" -ForegroundColor Green
  } else {
    Write-Host "任务 $TaskName 不存在，无需注销" -ForegroundColor Yellow
  }
  exit 0
}

if (-not (Test-Path $SchedulerJs)) {
  Write-Error "找不到 $SchedulerJs，请确认 ProjectRoot 是否指向 local/"
  exit 1
}

if (-not $NodeExe) {
  $NodeExe = $(if ($cmd = Get-Command node -ErrorAction SilentlyContinue) { $cmd.Source })
  if (-not $NodeExe) {
    Write-Error "找不到 node 可执行文件，请通过 -NodeExe 显式指定"
    exit 1
  }
}

# 用 npx tsx 启动（避免每次构建）。npm/npx 走 node 同目录。
$NpxExe = Join-Path (Split-Path $NodeExe -Parent) "npx.cmd"
if (-not (Test-Path $NpxExe)) {
  Write-Error "找不到 npx.cmd（应在 $NpxExe）"
  exit 1
}

# 任务动作：在 ProjectRoot 中执行 `npx tsx agent/scheduler.ts`
$action = New-ScheduledTaskAction `
  -Execute $NpxExe `
  -Argument "tsx agent/scheduler.ts" `
  -WorkingDirectory $ProjectRoot

# 触发器：每天 06:30
$trigger = New-ScheduledTaskTrigger -Daily -At $RunTime

$settings = New-ScheduledTaskSettingsSet `
  -StartWhenAvailable `
  -DontStopOnIdleEnd `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 30) `
  -MultipleInstances IgnoreNew `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries

$principal = New-ScheduledTaskPrincipal `
  -UserId $env:USERNAME `
  -LogonType Interactive `
  -RunLevel Limited

$task = New-ScheduledTask `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Principal $principal `
  -Description "灵记 LocalSoul · 每日清晨生成昨日灵签（Ryzen AI 本地端）"

Register-ScheduledTask -TaskName $TaskName -InputObject $task -Force | Out-Null

Write-Host "已注册任务 $TaskName" -ForegroundColor Green
Write-Host "  触发：每天 $RunTime"
Write-Host "  执行：$NpxExe tsx agent/scheduler.ts"
Write-Host "  目录：$ProjectRoot"

if ($RunNow) {
  Start-ScheduledTask -TaskName $TaskName
  Write-Host "已触发首次运行；查看输出请 Get-ScheduledTaskInfo -TaskName $TaskName" -ForegroundColor Cyan
}
