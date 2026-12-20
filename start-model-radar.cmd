@echo off
title Model Radar
cd /d "%~dp0"
set "HOST=127.0.0.1"
set "PORT=8792"
node server.mjs
pause
