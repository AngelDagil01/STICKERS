@echo off
cd /d "%~dp0"
node motor-windows\worker.mjs --config
pause
