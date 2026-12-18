@echo off
cd /d "%~dp0"
title ReelPilot local scheduler
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" 2>nul
if errorlevel 1 (
  echo Install Node.js 24 or newer from https://nodejs.org/ first.
  pause
  exit /b 1
)
start "" "http://127.0.0.1:4317/"
node server.js
if errorlevel 1 pause
