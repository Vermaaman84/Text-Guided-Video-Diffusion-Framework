@echo off
REM ══════════════════════════════════════════════════════════════════
REM DiffusionVid — Quick Start Script (Windows)
REM ══════════════════════════════════════════════════════════════════

echo.
echo  ██████╗ ██╗███████╗███████╗██╗   ██╗███████╗██╗ ██████╗ ███╗   ██╗
echo  ██╔══██╗██║██╔════╝██╔════╝██║   ██║██╔════╝██║██╔═══██╗████╗  ██║
echo  ██║  ██║██║█████╗  █████╗  ██║   ██║███████╗██║██║   ██║██╔██╗ ██║
echo  ██║  ██║██║██╔══╝  ██╔══╝  ██║   ██║╚════██║██║██║   ██║██║╚██╗██║
echo  ██████╔╝██║██║     ██║     ╚██████╔╝███████║██║╚██████╔╝██║ ╚████║
echo  ╚═════╝ ╚═╝╚═╝     ╚═╝      ╚═════╝ ╚══════╝╚═╝ ╚═════╝ ╚═╝  ╚═══╝
echo.
echo  Text-Guided AI Video Manipulation Platform
echo  ════════════════════════════════════════════
echo.

REM ── Step 1: Backend ──────────────────────────────────────────────
echo [1/2] Starting FastAPI Backend on http://localhost:8000 ...
echo       (First run will download ~4 GB of AI models)
echo.

start "DiffusionVid Backend" cmd /k "cd /d %~dp0backend && python -m pip install -r requirements.txt && python -m uvicorn app:app --host 0.0.0.0 --port 8000 --reload"

timeout /t 8 /nobreak > nul

REM ── Step 2: Frontend ─────────────────────────────────────────────
echo [2/2] Starting React Frontend on http://localhost:5173 ...
echo.

start "DiffusionVid Frontend" cmd /k "cd /d %~dp0frontend && npm install && npm run dev"

echo.
echo  ✓ Both servers starting!
echo  ✓ Open your browser at: http://localhost:5173
echo.
pause
