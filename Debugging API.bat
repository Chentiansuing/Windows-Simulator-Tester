@echo off
setlocal EnableDelayedExpansion

rem ============================================================
rem Windows Simulator Tester - Debugging API launcher
rem Usage:
rem   "Debugging API.bat" changeUI clickON newFile
rem   "Debugging API.bat" netstat pingLocal connectionReport perfStart benchmark
rem   "Debugging API.bat" apiHelp themeDark windowTile apiExport
rem   61 parameters in 6 groups; run "Debugging API.bat" apiList for the full list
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

echo Starting Windows Simulator Tester 26330.2139a debugging session...
echo URL: http://localhost:!PORT!/index.html?devtools=1^&debug=!ARGS!
echo Debug API: 61 parameters in 6 groups (connectivity / ui / performance / debug / file / build)
echo.
echo If the server is not running, execute: python serve.py
echo.

start "" "http://localhost:!PORT!/index.html?devtools=1&debug=!ARGS!"
endlocal
