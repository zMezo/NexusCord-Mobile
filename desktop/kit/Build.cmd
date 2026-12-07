@echo off
cd /d "%~dp0"
node scripts\build.mjs build
if errorlevel 1 echo Operation failed. See output above.
pause
