@echo off
rem SPDX-License-Identifier: MIT
setlocal
title OpenLF2 Web
pushd "%~dp0" || exit /b 1
node.exe serve.cjs --open
if errorlevel 1 pause
popd
