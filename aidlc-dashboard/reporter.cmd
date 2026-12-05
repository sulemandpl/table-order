@echo off
rem Share your AI-DLC progress with the team, live (Windows). Leave it running while you work.
rem It pushes only your AI-DLC records to your own branch aidlc-progress/<your git name>; never your code.
rem Usage: aidlc-dashboard\reporter.cmd [--remote origin] [--interval 30]
setlocal
set "HERE=%~dp0"
set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY (
  echo Python 3 is needed: install it from https://www.python.org/downloads/
  exit /b 1
)
where git >nul 2>nul || (
  echo git is needed: install it from https://git-scm.com/downloads
  exit /b 1
)
%PY% -I "%HERE%reporter.py" "%HERE%.." %*
