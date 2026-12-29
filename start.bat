@echo off
rem Serves this folder to devices on the same Wi-Fi. Close the window to stop.
cd /d "%~dp0"
echo Open one of these on the iPad (same Wi-Fi):
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do for /f %%b in ("%%a") do echo   http://%%b:8123
python -m http.server 8123
pause
