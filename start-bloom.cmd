@echo off
rem Double-click to start Bloom on http://localhost:3000 (and on your Wi-Fi network for your iPhone).
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
if not exist ".next\BUILD_ID" call npm.cmd run build
echo.
echo Bloom is starting. Open http://localhost:3000 on this PC.
echo On your iPhone (same Wi-Fi) open http://YOUR-PC-IP:3000 in Safari, then Share ^> Add to Home Screen.
echo Close this window to stop Bloom.
echo.
call npx.cmd next start -H 0.0.0.0 -p 3000
pause
