@echo off
chcp 65001 >nul
setlocal EnableExtensions EnableDelayedExpansion
set "PORT=4321"
set "WIN_TITLE=Astro Dev - %PORT%"
set "FOUND=0"

REM 1) 同会话下按窗口标题关闭整棵进程树（双击 start-dev.bat 启动的控制台）
taskkill /FI "WINDOWTITLE eq %WIN_TITLE%*" /T /F >nul 2>nul

REM 2) 跨会话兜底：按命令行特征精确结束 dev 包装 cmd 与 astro node 进程
for /f "delims=" %%L in ('powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-CimInstance Win32_Process ^| Where-Object { ($_.Name -eq 'cmd.exe' -and $_.CommandLine -match 'npm run dev') -or ($_.Name -eq 'node.exe' -and $_.CommandLine -match 'astro.*dev') } ^| ForEach-Object { Write-Host ('kill PID=' + $_.ProcessId + ' (' + $_.Name + ')'); taskkill /PID $_.ProcessId /T /F 2>$null ^| Out-Null }"') do (
  echo %%L
  set "FOUND=1"
)

REM 3) 端口兜底：直接结束仍占用端口的进程树（覆盖手动 npm run dev 等场景）
for /f "tokens=5" %%P in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":%PORT% "') do (
  echo 结束占用端口 %PORT% 的进程 PID=%%P
  taskkill /PID %%P /T /F >nul 2>nul
  set "FOUND=1"
)

ping -n 2 127.0.0.1 >nul
netstat -ano | findstr "LISTENING" | findstr ":%PORT% " >nul
if not errorlevel 1 (
  echo [警告] 端口 %PORT% 仍被占用，请打开任务管理器手动检查。
) else if "!FOUND!"=="0" (
  echo 没有发现运行在端口 %PORT% 的开发服务器，无需停止。
) else (
  echo 开发服务器已停止，端口 %PORT% 已释放。
)
ping -n 4 127.0.0.1 >nul
exit /b 0