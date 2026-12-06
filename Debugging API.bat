@echo off
setlocal EnableDelayedExpansion

rem ============================================================
rem Windows Simulator Tester - Debugging API launcher
rem Build 26330.3265 — original 61 parameters kept, 12 new 3265 commands added.
rem Usage:
rem   "Debugging API.bat" changeUI clickON newFile
rem   "Debugging API.bat" netstat pingLocal connectionReport perfStart benchmark
rem   "Debugging API.bat" apiHelp themeDark windowTile apiExport
rem   "Debugging API.bat" bridgeLab aiCompanion privacyShield gameVault api3265
rem   73 parameters in 7 groups; run "Debugging API.bat" apiList for the full list.
rem ============================================================

set "ARGS="
:join
if "%~1"=="" goto run
if defined ARGS set "ARGS=!ARGS!,"
set "ARGS=!ARGS!%~1"
shift
goto join

:run
if not defined ARGS set "ARGS=ver"

set "PORT=8765"
if defined LOCALHOST_PORT set "PORT=%LOCALHOST_PORT%"

rem 3265 addition: keep a local launch log, never leave this machine.
set "LOGDIR=%TEMP%\windows-simulator-tester"
if not exist "%LOGDIR%" mkdir "%LOGDIR%" 2>nul
set "LOGFILE=%LOGDIR%\debug-3265.log"
echo [%DATE% %TIME%] build=26330.3265 args=!ARGS! >> "%LOGFILE%" 2>nul

echo Starting Windows Simulator Tester 26330.3265 debugging session...
echo URL: http://localhost:!PORT!/index.html?devtools=1^&debug=!ARGS!
echo Debug API: 73 parameters in 7 groups (61 original + 12 new 3265).
echo New 3265: bridgeLab, runQueue, searchLab, aiCompanion, privacyShield,
echo           syncCenter, gameVault, superHub, api3265, linkProbe,
echo           secAuditNow, cloudSyncNow
echo.
echo Log: %LOGFILE%
echo If the server is not running, execute: python serve.py
echo.

if /I "%DEBUG_NO_OPEN%"=="1" goto done
start "" "http://localhost:!PORT!/index.html?devtools=1&debug=!ARGS!"

:done
endlocal
