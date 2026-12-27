@echo off
rem Double-click to upload Planora to https://github.com/Ranjini-works/Planora
rem A GitHub sign-in window opens the first time: choose "Sign in with your browser" and approve.
cd /d "%~dp0"
set "GIT=%LOCALAPPDATA%\MinGit\cmd\git.exe"
if exist "C:\Program Files\Git\cmd\git.exe" set "GIT=C:\Program Files\Git\cmd\git.exe"
"%GIT%" config --global credential.helper manager
"%GIT%" add -A
"%GIT%" commit -q -m "Update Planora" 2>nul
"%GIT%" push -u origin main
echo.
pause
