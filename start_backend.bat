@echo off
REM RSNA Pneumonia Detection System - Quick Start Script
REM This script starts the backend server with proper configuration

echo ========================================================================
echo RSNA Pneumonia Detection System - Backend Server
echo ========================================================================
echo.

REM Check if Python is available
python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python is not installed or not in PATH
    echo Please install Python 3.8+ from https://www.python.org/
    pause
    exit /b 1
)

echo [1/3] Checking Python environment...
echo.

REM Check if required packages are installed
python -c "import fastapi" >nul 2>&1
if errorlevel 1 (
    echo Installing required packages...
    pip install fastapi uvicorn python-multipart ultralytics opencv-python-headless pydicom pillow numpy httpx python-dotenv
)

echo [2/3] Verifying model files...
echo.

if not exist "best (1).pt" (
    echo WARNING: Model file 'best (1).pt' not found
    echo Please ensure your model files are in the current directory
)

if not exist "best.pt" (
    echo WARNING: Model file 'best.pt' not found
    echo Please ensure your model files are in the current directory
)

echo [3/3] Starting backend server...
echo.
echo ========================================================================
echo Server Information:
echo ========================================================================
echo API URL: http://localhost:8000
echo API Docs: http://localhost:8000/docs
echo Health Check: http://localhost:8000/health
echo.
echo Press Ctrl+C to stop the server
echo ========================================================================
echo.

REM Start the server
python pneumonia_backend.py

pause
