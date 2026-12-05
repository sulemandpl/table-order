@echo off
rem Start the AI-DLC dashboard for this project and open it in a browser window (Windows).
rem It lives in the project's aidlc-dashboard\ folder; the project is the folder above it.
rem Usage: aidlc-dashboard\dashboard.cmd [--port 8787]
rem        aidlc-dashboard\dashboard.cmd --check   (the Delivery self-check: prints it and exits 0 or 1)
rem        aidlc-dashboard\dashboard.cmd --profile (why the dashboard is slow: prints the slowest steps)
rem        aidlc-dashboard\dashboard.cmd --find-master (workshop: can this laptop reach the master dashboard?)
setlocal
set "HERE=%~dp0"
set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY (
  echo Python 3 is needed: install it from https://www.python.org/downloads/
  exit /b 1
)
echo %* | findstr /c:"--check" /c:"--profile" /c:"--find-master" >nul && (
  %PY% -I "%HERE%server.py" "%HERE%.." %*
  exit /b %errorlevel%
)
where git >nul 2>nul || echo git is needed for the team view: install it from https://git-scm.com/downloads
echo Leave this window open while the dashboard is in use. Press Ctrl+C here to stop it.
%PY% -I "%HERE%server.py" "%HERE%.." %* --open
