@echo off
cd /d "%~dp0"
if not exist "backend\.venv\Scripts\python.exe" goto setup
if not exist "frontend\dist\index.html" goto setup
cd backend
echo Open http://127.0.0.1:8020 in your browser. Press Ctrl+C to stop.
.venv\Scripts\python.exe -m uvicorn local:site --host 127.0.0.1 --port 8020
pause
exit /b
:setup
echo Please follow the first-run instructions in README.md.
pause
