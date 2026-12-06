@echo off
setlocal EnableDelayedExpansion

rem ============================================================
rem Windows Simulator Tester - Debugging API launcher
rem Build 26330.5032 — original 61 + 3265 (12) parameters kept,
rem 8 new 5032 commands added (81 total).
rem Usage:
rem   "Debugging API.bat" changeUI clickON newFile
rem   "Debugging API.bat" netstat pingLocal connectionReport perfStart benchmark
rem   "Debugging API.bat" bridgeLab aiCompanion privacyShield gameVault api3265
rem   "Debugging API.bat" sandboxLab focusLab iconStudio api5032 sandboxProbe
rem   81 parameters in 8 groups; run "Debugging API.bat" apiList for the full list.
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

rem 5032 addition: keep a local launch log, never leave this machine.
set "LOGDIR=%TEMP%\windows-simulator-tester"
if not exist "%LOGDIR%" mkdir "%LOGDIR%" 2>nul
set "LOGFILE=%LOGDIR%\debug-5032.log"
echo [%DATE% %TIME%] build=26330.5032 args=!ARGS! >> "%LOGFILE%" 2>nul

echo Starting Windows Simulator Tester 26330.5032 debugging session...
echo URL: http://localhost:!PORT!/index.html?devtools=1^&debug=!ARGS!
echo Debug API: 81 parameters in 8 groups (61 original + 12 x 3265 + 8 x 5032).
echo New 5032: sandboxLab, focusLab, iconStudio, superHub5032,
echo             api5032, sandboxProbe, focusProbe, iconAudit
echo.
echo Log: %LOGFILE%
echo If the server is not running, execute: python serve.py
echo.

if /I "%DEBUG_NO_OPEN%"=="1" goto done
start "" "http://localhost:!PORT!/index.html?devtools=1&debug=!ARGS!"

:done
endlocal
