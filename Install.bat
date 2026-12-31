@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
set "entry=%~dp0installer\install.ps1"
if not exist "%entry%" goto incomplete
set "runner=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
set "PSModulePath="
set "options="
if not exist "%runner%" goto modern
rem Respect every explicit Windows PowerShell policy, including Group Policy.
"%runner%" -NoLogo -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $p=Get-ExecutionPolicy -List; if ($p.Count -eq 5 -and !($p | Where-Object { $_.ExecutionPolicy -ne 'Undefined' })) { exit 10 }; exit 0"
if "%errorlevel%"=="10" goto defaults
if errorlevel 1 goto failed
goto run

:defaults
rem Only on an unconfigured client. Applies to this child process alone.
set "options=-ExecutionPolicy RemoteSigned"
:modern
set "modern="
for %%P in (pwsh.exe) do if not "%%~$PATH:P"=="" set "modern=%%~$PATH:P"
if exist "%ProgramFiles%\PowerShell\7\pwsh.exe" set "modern=%ProgramFiles%\PowerShell\7\pwsh.exe"
if not defined modern goto run
set "runner=%modern%"
set "options="

:run
if not exist "%runner%" goto failed
"%runner%" -NoLogo -NoProfile %options% -File "%entry%"
if errorlevel 1 goto failed
exit /b 0

:incomplete
echo Не найден установщик. Распакуйте весь ZIP в отдельную папку.
goto stop

:failed
echo Не удалось запустить установщик. Проверьте сообщение выше и раздел установки в README.md.
echo Если Windows пометила ZIP как скачанный из интернета, сначала проверьте его источник.
echo Только для проверенного ZIP откройте Свойства — Разблокировать — Применить и распакуйте заново.
echo Если запуск запрещён администратором, обратитесь к нему. Не отключайте защиту.
:stop
pause
exit /b 1
