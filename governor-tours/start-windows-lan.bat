@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Governor Tours - Anbar (LAN)
where node >nul 2>nul || (echo Node.js is not installed. Download it from https://nodejs.org then run this file again. & pause & exit /b 1)
if not exist node_modules (
  echo First run: installing libraries, please wait...
  call npm install --omit=dev
)
start "" http://localhost:3000
set HOST=0.0.0.0
node server.js
pause
