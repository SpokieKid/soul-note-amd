@echo off
REM ====================================================================
REM 灵记 LocalSoul · 一键启动
REM ====================================================================
REM 双击即可：单进程纯本地，无 Next.js / 无 Supabase / 无登录
REM 仅依赖：Lemonade Server :13305（聊天 + 灵签生成需要它）
REM ====================================================================

setlocal
cd /d "%~dp0"

echo === Switching better-sqlite3 ABI to Electron ===
call npm run abi:electron
if %errorlevel% neq 0 (
  echo [ERROR] electron-rebuild failed
  pause
  exit /b 1
)

echo.
echo === Starting LingJi LocalSoul ===
call npm run electron:dev

if %errorlevel% neq 0 (
  echo.
  echo [ERROR] Electron exited with code %errorlevel%
  pause
)

endlocal
