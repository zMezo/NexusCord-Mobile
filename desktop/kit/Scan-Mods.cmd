@echo off
cd /d "%~dp0"
node scripts\build.mjs scan-mods
if errorlevel 1 echo Scan failed. See output above.
pause
