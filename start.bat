@echo off
title AgriPulse Pro - Startup
color 0A

echo.
echo  ==========================================
echo    AgriPulse Pro - Starting All Services
echo  ==========================================
echo.

:: ── Start FastAPI Backend in a new window ──
echo  [1/2] Starting Backend API (port 8000)...
start "AgriPulse Backend" cmd /k "cd /d %~dp0 && uvicorn server:app --host 0.0.0.0 --port 8000"

:: Wait a moment for the backend to initialise
timeout /t 3 /nobreak >nul

:: ── Start Vite Frontend in a new window ──
echo  [2/2] Starting Frontend UI  (port 5173)...
start "AgriPulse Frontend" cmd /k "cd /d %~dp0\frontend && npm run dev"

:: Wait for Vite to compile
timeout /t 4 /nobreak >nul

:: ── Open the browser ──
echo.
echo  Opening http://localhost:5173 in your browser...
start "" http://localhost:5173

echo.
echo  ==========================================
echo    Both servers are running!
echo    Backend : http://localhost:8000
echo    Frontend: http://localhost:5173
echo    API Docs: http://localhost:8000/docs
echo  ==========================================
echo.
echo  Close the two black terminal windows to STOP the servers.
echo  Press any key to close this launcher window...
pause >nul
