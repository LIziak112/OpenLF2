@echo off
rem SPDX-License-Identifier: MIT
setlocal
title OpenLF2 Web - source
pushd "%~dp0..\.." || exit /b 1
if not defined OPENLF2_LOCAL_DIR if not exist "local\LF2_v2.0a.exe" if exist "..\LF2_v2.0a.exe" set "OPENLF2_LOCAL_DIR=%CD%\.."
if not exist "build\web-win\native\openlf2.wasm" (
    node.exe tools\local-web\build-windows.cjs
    if errorlevel 1 goto failed
)
node.exe tools\local-web\serve.cjs --source --open
if errorlevel 1 goto failed
popd
exit /b 0
:failed
popd
pause
exit /b 1
