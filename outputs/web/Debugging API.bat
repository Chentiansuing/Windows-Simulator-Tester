@echo off
setlocal EnableDelayedExpansion

rem ============================================================
rem Windows Simulator Tester - Debugging API launcher
rem Build 26330.8130 — original 61 + 3265 (12) + 5032 (8) + 6012 (8) + 7001 (8) + 8001 (8) kept,
rem 8 new 8130 commands added (113 total).
rem Usage:
rem   "Debugging API.bat" changeUI clickON newFile
rem   "Debugging API.bat" netstat pingLocal connectionReport perfStart benchmark
rem   "Debugging API.bat" bridgeLab aiCompanion privacyShield gameVault api3265
rem   "Debugging API.bat" sandboxLab focusLab iconStudio api5032 sandboxProbe
rem   "Debugging API.bat" wallpaperLab widgetLab superHub6012 api6012
rem   "Debugging API.bat" biosLab biosSetup layoutLab keyMap
rem   "Debugging API.bat" awardCenter run2 settings2 procProbe
rem   "Debugging API.bat" fontLab fontApply fontPreset fontProbe
rem   "Debugging API.bat" arcade deviceProbe wifiScan wifiStatus
rem   "Debugging API.bat" wifiConnect wifiDrop netMode netProbe
rem   "Debugging API.bat" settingsHub hubLaunch hubProbe mergeAudit
rem   113 parameters in 12 groups; run "Debugging API.bat" apiList for the full list.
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

rem 8130 addition: keep a local launch log, never leave this machine.
set "LOGDIR=%TEMP%\windows-simulator-tester"
if not exist "%LOGDIR%" mkdir "%LOGDIR%" 2>nul
set "LOGFILE=%LOGDIR%\debug-8130.log"
echo [%DATE% %TIME%] build=26330.8130 args=!ARGS! >> "%LOGFILE%" 2>nul

echo Starting Windows Simulator Tester 26330.8130 debugging session...
echo URL: http://localhost:!PORT!/index.html?devtools=1^&debug=!ARGS!
echo Debug API: 113 parameters in 12 groups (61 original + 12 x 3265 + 8 x 5032 + 8 x 6012 + 8 x 7001 + 8 x 8001 + 8 x 8130).
echo New 8130: arcade, deviceProbe, wifiScan, wifiStatus,
echo             wifiConnect, wifiDrop, netMode, netProbe
echo.
echo Log: %LOGFILE%
echo If the server is not running, execute: python serve.py
echo.

if /I "%DEBUG_NO_OPEN%"=="1" goto done
start "" "http://localhost:!PORT!/index.html?devtools=1&debug=!ARGS!"

:done
endlocal
