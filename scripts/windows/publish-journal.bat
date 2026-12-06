@echo off
chcp 65001 >nul
setlocal EnableExtensions

cd /d "%~dp0..\.."
if not exist "src\content\journal\" (
  echo Journal directory not found: src\content\journal\
  pause
  exit /b 1
)

:menu
cls
echo ===== Journal Publisher =====
echo 1. Open the latest journal draft
echo 2. Publish one confirmed journal
echo 3. Exit
set "CHOICE="
set /p CHOICE=Select [1-3]:
if "%CHOICE%"=="1" goto open_latest
if "%CHOICE%"=="2" goto publish
if "%CHOICE%"=="3" exit /b 0
goto menu

:open_latest
set "LATEST="
for /f "delims=" %%F in ('dir /b /a:-d /o-n "src\content\journal\*.md"') do (
  if not defined LATEST set "LATEST=src\content\journal\%%F"
)
if not defined LATEST (
  echo No journal Markdown file found.
  pause
  goto menu
)
start "" "%LATEST%"
goto menu

:publish
set "PROXY=%JOURNAL_GIT_PROXY%"
if not defined PROXY set "PROXY=http://127.0.0.1:7897"

echo [1/6] Staging only src/content/journal/ ...
git add src/content/journal/ || goto validation_failed

echo [2/6] Running journal safety scan ...
node scripts/check-journal-safety.mjs || goto validation_failed

echo [3/6] Running reference checks ...
call npm run check:refs || goto validation_failed

echo [4/6] Running production build ...
call npm run build || goto validation_failed

set "STAGED_JOURNAL="
for /f "delims=" %%F in ('git diff --cached --name-only --diff-filter=AM -- "src/content/journal/*.md"') do (
  set "STAGED_JOURNAL=%%F"
)
if not defined STAGED_JOURNAL (
  echo No journal file is staged for commit.
  goto validation_failed
)
for %%F in ("%STAGED_JOURNAL%") do set "JOURNAL_DATE=%%~nF"

echo [5/6] Committing %JOURNAL_DATE% ...
git commit -m "内容: 每日日志 %JOURNAL_DATE%（阶段7）" || goto validation_failed

echo [6/6] Pushing via proxy %PROXY% ...
git -c http.proxy="%PROXY%" push
if errorlevel 1 (
  echo.
  echo Push failed. The local commit is kept. Retry with:
  echo git -c http.proxy="%PROXY%" push
  pause
  exit /b 1
)

echo.
echo Published: %JOURNAL_DATE%
pause
exit /b 0

:validation_failed
echo.
echo Publishing aborted. Working tree files are kept; only the index is reset.
git reset -- src/content/journal/ >nul
pause
exit /b 1
