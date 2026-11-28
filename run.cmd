@echo off
rem Starts Kitten Snacks on this PC. Open the address that starts with http://192.168. in Chrome on the phone
rem (phone and PC on the same network). Close this window to stop it.
cd /d "%~dp0"
if not exist node_modules (
  echo node_modules is missing: run "npm install" once in this folder first.
  pause
  exit /b 1
)
echo.
echo   Kitten Snacks: open the http://192.168... address below on the phone.
echo   The asset lab is the same address with /lab.html at the end.
echo.
rem the finished build (fast on the phone); for work on the code use "npm run dev" instead
call npm run serve
pause
