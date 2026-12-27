@echo off
setlocal enabledelayedexpansion
title KOMS Karate Student & Admin Panel
color 0C

echo =======================================================
echo     KOMS KARATE STUDENT & ADMIN PANEL LAUNCHER
echo =======================================================
echo.

cd /d "%~dp0"

:: Step 1: Check Node.js
echo [1/4] Checking Node.js runtime...
where node >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo.
    echo =======================================================
    echo  [ERROR] Node.js is not installed or not in your PATH!
    echo  Please install Node.js (v18 or higher recommended) from:
    echo  https://nodejs.org/
    echo =======================================================
    echo.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VERSION=%%v
echo       Found Node.js %NODE_VERSION%

:: Step 2: Check npm
echo [2/4] Checking npm package manager...
where npm >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo.
    echo =======================================================
    echo  [ERROR] npm is not found in your PATH!
    echo =======================================================
    echo.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('npm -v') do set NPM_VERSION=%%v
echo       Found npm v%NPM_VERSION%

:: Step 3: Check and install dependencies
echo [3/4] Checking project dependencies...
if not exist "node_modules\" (
    echo       Dependencies not found. Running npm install...
    echo       (This may take 30-60 seconds on first run...)
    call npm install
    if %ERRORLEVEL% neq 0 (
        echo.
        echo [ERROR] npm install encountered an error.
        pause
        exit /b %ERRORLEVEL%
    )
    echo       Dependencies installed successfully!
) else if not exist "node_modules\vite\" (
    echo       Missing key packages in node_modules. Re-running npm install...
    call npm install
    if %ERRORLEVEL% neq 0 (
        echo.
        echo [ERROR] npm install encountered an error.
        pause
        exit /b %ERRORLEVEL%
    )
    echo       Dependencies verified!
) else (
    echo       All dependencies verified in node_modules.
)

:: Step 4: Start localhost server & open browser
echo [4/4] Starting KOMS Localhost Development Server...
echo.
echo =======================================================
echo   * Local URL:       http://localhost:8443
echo   * Admin Password:  sensei  (or koms2026)
echo   * Student Login:   Name as User ID, DOB as Password
echo.
echo   Opening browser in 2 seconds...
echo   Press Ctrl+C in this window anytime to stop the server.
echo =======================================================
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:8443"

call npm run dev

if %ERRORLEVEL% neq 0 (
    echo.
    echo Server process stopped with code %ERRORLEVEL%.
    pause
)
