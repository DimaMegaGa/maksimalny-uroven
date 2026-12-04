@echo off
setlocal
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" scripts\jury_demo.py
) else (
    py -3 scripts\jury_demo.py
)
if errorlevel 1 pause
