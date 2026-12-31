rem /* Screeps RU - Windows launcher
@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
title Screeps - Russian Language
set "game=%~1"
if defined game goto start
set "steam="
for /f "tokens=2,*" %%A in ('%SystemRoot%\System32\reg.exe query "HKCU\Software\Valve\Steam" /v SteamPath 2^>nul') do if /i "%%A"=="REG_SZ" set "steam=%%B"
if not defined steam set "steam=%ProgramFiles(x86)%\Steam"
set "steam=%steam:/=\%"
if exist "%steam%\steamapps\common\Screeps\package.nw" set "game=%steam%\steamapps\common\Screeps"
if defined game goto start
if not exist "%steam%\steamapps\libraryfolders.vdf" goto manual
for /f "usebackq tokens=1,*" %%A in ("%steam%\steamapps\libraryfolders.vdf") do if /i "%%~A"=="path" if exist "%%~B\steamapps\common\Screeps\package.nw" set "game=%%~B\steamapps\common\Screeps"
if defined game goto start
:manual
echo.
echo Укажите папку Screeps из Steam. Для отмены нажмите Enter.
set "game="
set /p "game=Папка игры: "
if not defined game goto cancel
set "game=%game:"=%"
if not defined game goto cancel
:start
set "runtime=%game%\server\resources\node.exe"
if not exist "%runtime%" goto missing
"%SystemRoot%\System32\certutil.exe" -hashfile "%runtime%" SHA256 | "%SystemRoot%\System32\findstr.exe" /i /x "63c259c81e5d472b5f11c8d506070130cb04a1ecf84b80377a34ed6ec9048088" >nul
if errorlevel 1 goto unsupported
"%runtime%" "%~f0"
if errorlevel 1 goto failed
exit /b 0
:missing
echo Компонент Node.js из поставки Screeps не найден.
goto manual
:unsupported
echo Не удалось подтвердить версию Node.js из поставки игры.
echo Проверьте файлы Screeps в Steam и совместимость установщика.
goto stop
:failed
echo Установщик завершился с ошибкой. Проверьте состояние игры перед повтором.
pause
exit /b 1
:cancel
echo Установка отменена.
:stop
echo Изменения не внесены.
pause
exit /b 0
*/
var rem; // The first line is a CMD comment and a harmless JS variable reference.
require('./installer/engine.cjs')(require('./installer/build.cjs').assets(),require('./installer/archive.cjs'));
