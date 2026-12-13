@echo off
setlocal
python -B -X utf8 "%~dp0scripts\start.py" --stop
if errorlevel 1 pause
endlocal
