@echo off
cd /d "%~dp0"
if not exist "backend\.venv\Scripts\python.exe" goto setup
if not exist "frontend\dist\index.html" goto setup
cd backend
.venv\Scripts\python.exe launch.py
pause
exit /b
:setup
echo Please follow the first-run instructions in README.md.
pause
