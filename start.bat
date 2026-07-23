@echo off
setlocal
cd /d "%~dp0"
title ERP - Панель управления сетью

where py >nul 2>nul
if %errorlevel%==0 (
    set "PYTHON_CMD=py"
) else (
    where python >nul 2>nul
    if %errorlevel% neq 0 (
        echo.
        echo Python не найден.
        echo Установите Python 3.10 или новее с сайта python.org
        echo и обязательно отметьте пункт Add Python to PATH.
        echo.
        pause
        exit /b 1
    )
    set "PYTHON_CMD=python"
)

if not exist ".venv\Scripts\python.exe" (
    echo Создание виртуального окружения...
    %PYTHON_CMD% -m venv .venv
    if %errorlevel% neq 0 goto :error
)

echo Проверка зависимостей...
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r requirements.txt
if %errorlevel% neq 0 goto :error

echo.
echo Приложение запускается: http://127.0.0.1:5000
echo Для остановки закройте это окно или нажмите Ctrl+C.
echo.
set "FLASK_OPEN_BROWSER=1"
".venv\Scripts\python.exe" app.py
exit /b 0

:error
echo.
echo Не удалось запустить приложение.
pause
exit /b 1
