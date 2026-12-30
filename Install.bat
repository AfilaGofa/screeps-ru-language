@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
set "runner=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if exist "%~dp0.work\pwsh.local.txt" set /p "runner="<"%~dp0.work\pwsh.local.txt"
if not exist "%runner%" set "runner=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
for %%P in (pwsh.exe) do if not "%%~$PATH:P"=="" set "runner=%%~$PATH:P"
if exist "%ProgramFiles%\PowerShell\7\pwsh.exe" set "runner=%ProgramFiles%\PowerShell\7\pwsh.exe"
"%runner%" -NoLogo -NoProfile -File "%~dp0installer\install.ps1"
if errorlevel 1 (
  echo Ошибка запуска. Проверьте доступность PowerShell и разрешение локальных сценариев.
  pause
  exit /b 1
)
exit /b 0
