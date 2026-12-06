@echo off
setlocal EnableDelayedExpansion

rem ============================================================
rem Windows Simulator Tester - Debugging API launcher
rem Build 26330.7001 — original 61 + 3265 (12) + 5032 (8) + 6012 (8) kept,
rem 8 new 7001 commands added (97 total).
rem Usage:
rem   "Debugging API.bat" changeUI clickON newFile
rem   "Debugging API.bat" netstat pingLocal connectionReport perfStart benchmark
rem   "Debugging API.bat" bridgeLab aiCompanion privacyShield gameVault api3265
rem   "Debugging API.bat" sandboxLab focusLab iconStudio api5032 sandboxProbe
rem   "Debugging API.bat" wallpaperLab widgetLab superHub6012 api6012
rem   "Debugging API.bat" biosLab biosSetup layoutLab keyMap
rem   "Debugging API.bat" awardCenter run2 settings2 procProbe
rem   97 parameters in 10 groups; run "Debugging API.bat" apiList for the full list.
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

rem 7001 addition: keep a local launch log, never leave this machine.
set "LOGDIR=%TEMP%\windows-simulator-tester"
if not exist "%LOGDIR%" mkdir "%LOGDIR%" 2>nul
set "LOGFILE=%LOGDIR%\debug-7001.log"
echo [%DATE% %TIME%] build=26330.7001 args=!ARGS! >> "%LOGFILE%" 2>nul

echo Starting Windows Simulator Tester 26330.7001 debugging session...
echo URL: http://localhost:!PORT!/index.html?devtools=1^&debug=!ARGS!
echo Debug API: 97 parameters in 10 groups (61 original + 12 x 3265 + 8 x 5032 + 8 x 6012 + 8 x 7001).
echo New 7001: biosLab, biosSetup, layoutLab, keyMap,
echo             awardCenter, run2, settings2, procProbe
echo.
echo Log: %LOGFILE%
echo If the server is not running, execute: python serve.py
echo.

if /I "%DEBUG_NO_OPEN%"=="1" goto done
start "" "http://localhost:!PORT!/index.html?devtools=1&debug=!ARGS!"

:done
endlocal
