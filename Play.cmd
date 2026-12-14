@echo off
setlocal
cd /d "%~dp0"
set COMPOSE_DISABLE_ENV_FILE=1
set "ARCHIVE_URL=http://localhost:8000/"
echo Building and starting Field Archives...
docker compose up --build --wait
if errorlevel 1 goto failed

echo Opening %ARCHIVE_URL%
start "" "%ARCHIVE_URL%"
if errorlevel 1 (
    echo Open %ARCHIVE_URL% in your browser.
    pause
)
exit /b 0

:failed
echo Docker Compose did not start the site. See the error above.
pause
exit /b 1
