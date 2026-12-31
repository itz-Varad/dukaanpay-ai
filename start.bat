@echo off
cd /d "%~dp0backend"
if not exist .venv python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt || goto fail
start "DukaanPay backend" cmd /k .venv\Scripts\python -m uvicorn app.main:app --port 8000
cd /d "%~dp0frontend"
call npm install || goto fail
start "" http://localhost:3000
call npm run dev
:fail
pause
