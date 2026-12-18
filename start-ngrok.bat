@echo off
cd /d "%~dp0"
rem Public link through ngrok (free account, token set once with: ngrok config add-authtoken ...).
rem The winget copy of ngrok is not always on PATH, so add its folder for this window.
set "PATH=%PATH%;%LOCALAPPDATA%\Microsoft\WinGet\Packages\Ngrok.Ngrok_Microsoft.Winget.Source_8wekyb3d8bbwe"
if not exist node_modules call npm install
call npm run ngrok
pause
