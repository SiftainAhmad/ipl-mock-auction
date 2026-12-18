@echo off
cd /d "%~dp0"
rem Backup public link through localhost.run, for when start.bat (Cloudflare) does not work.
if not exist node_modules call npm install
call npm run backup
pause
