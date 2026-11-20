@echo off
setlocal

echo Installing the ENG programming language...

where python >nul 2>nul
if errorlevel 1 (
    echo Error: Python 3.11+ is required. Please install Python from https://python.org
    exit /b 1
)

python -m pip install -e "%~dp0"
if errorlevel 1 (
    echo Failed to install ENG. Try running this script as Administrator or inside a virtual environment.
    exit /b 1
)

REM Associate .eng files with the eng command (user-level registry, no admin needed)
reg add "HKCU\Software\Classes\.eng" /ve /d "ENG.Script" /f >nul 2>nul
reg add "HKCU\Software\Classes\ENG.Script" /ve /d "ENG Program" /f >nul 2>nul
reg add "HKCU\Software\Classes\ENG.Script\shell\open\command" /ve /d "cmd /k eng \"%%1\"" /f >nul 2>nul

echo.
echo ENG installed successfully!
echo Try running:
echo   eng examples\hello.eng
echo   eng repl
endlocal
