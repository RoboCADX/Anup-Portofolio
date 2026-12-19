@echo off
setlocal
cd /d "%~dp0"
if exist "node-v22.16.0-win-x64\node.exe" set "PATH=%CD%\node-v22.16.0-win-x64;%PATH%"
node node_modules\vite\bin\vite.js --host 127.0.0.1
if errorlevel 1 pause
