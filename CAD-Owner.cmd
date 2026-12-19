@echo off
setlocal
cd /d "%~dp0"
if exist "node-v22.16.0-win-x64\node.exe" set "PATH=%CD%\node-v22.16.0-win-x64;%PATH%"
node tools\set-password.mjs
if errorlevel 1 pause
