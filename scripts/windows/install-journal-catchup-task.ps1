#Requires -Version 5.1
<#
  安装阶段 7 的 Windows 登录补偿任务：用户登录时运行 new-journal-draft.mjs --catchup。
  只生成 draft:true 草稿，不发布、不提交、不推送。
  用法（如普通权限报 Access is denied，请用“以管理员身份运行”的 PowerShell 执行）：
    powershell -ExecutionPolicy Bypass -File .\scripts\windows\install-journal-catchup-task.ps1
#>
$ErrorActionPreference = 'Stop'

$taskName = 'PersonalBlogJournalCatchup'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$scriptPath = Join-Path $repoRoot 'scripts\new-journal-draft.mjs'
$outputDir = Join-Path $repoRoot 'outputs'
$logPath = Join-Path $outputDir 'journal-catchup.log'
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null

$nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
if (-not $nodeCommand) {
  throw '未找到 node.exe，请先安装 Node.js >=22.23.4 或在本脚本中指定绝对路径。'
}
if (-not (Test-Path $scriptPath)) {
  throw "找不到日志脚手架：$scriptPath"
}

$taskCommand = '/d /c ""{0}" "{1}" --catchup >>"{2}" 2>&1"' -f $nodeCommand, $scriptPath, $logPath
$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument $taskCommand -WorkingDirectory $repoRoot
$trigger = New-ScheduledTaskTrigger -AtLogOn
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'Create missing public journal drafts (draft:true only); never publish or push.' -Force | Out-Null
Get-ScheduledTask -TaskName $taskName | Select-Object TaskName, State, TaskPath
