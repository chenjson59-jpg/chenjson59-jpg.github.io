@echo off
chcp 65001 >nul
setlocal EnableExtensions
cd /d "%~dp0"
set "PORT=4321"
set "WIN_TITLE=Astro Dev - %PORT%"

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 22 LTS 后再运行本脚本。
  pause
  exit /b 1
)

netstat -ano | findstr "LISTENING" | findstr ":%PORT% " >nul
if not errorlevel 1 (
  echo [提示] 端口 %PORT% 已有服务在运行，直接打开浏览器。
  start "" "http://localhost:%PORT%/"
  ping -n 4 127.0.0.1 >nul
  exit /b 0
)

if not exist "node_modules" (
  echo [首次运行] 未发现 node_modules，先执行 npm install ...
  call npm install
  if errorlevel 1 (
    echo [错误] 依赖安装失败，请查看上方日志。
    pause
    exit /b 1
  )
)

echo 正在新窗口启动 Astro 开发服务器，停止请运行 stop-dev.bat ...
start "%WIN_TITLE%" cmd /k "cd /d %~dp0&& npm run dev"

set /a TRIES=0
:waitloop
netstat -ano | findstr "LISTENING" | findstr ":%PORT% " >nul
if not errorlevel 1 goto ready
set /a TRIES+=1
if %TRIES% geq 30 goto wait_timeout
ping -n 2 127.0.0.1 >nul
goto waitloop

:ready
echo 服务已就绪，打开浏览器 http://localhost:%PORT%/
start "" "http://localhost:%PORT%/"
ping -n 4 127.0.0.1 >nul
exit /b 0

:wait_timeout
echo [警告] 30 秒内未检测到端口 %PORT% 监听，请查看 Astro Dev 窗口中的日志。
pause
exit /b 1