#!/bin/sh
# Share your AI-DLC progress with the team, live (macOS, Linux). Leave it running while you work.
# It pushes only your AI-DLC records to your own branch aidlc-progress/<your git name>; never your code.
# Usage: aidlc-dashboard/reporter.sh [--remote origin] [--interval 30]
here="$(cd "$(dirname "$0")" && pwd)"
# python3 where it runs, else a python that is Python 3 (some Windows and Linux setups only have "python";
# Windows' "python3" can be the Microsoft Store placeholder, which exists but doesn't run).
PY=python3
python3 -c "" >/dev/null 2>&1 || { python -c "import sys; sys.exit(sys.version_info[0] != 3)" >/dev/null 2>&1 && PY=python; } ||
  { echo "Python 3 is needed: install it from https://www.python.org/downloads/"; exit 1; }
command -v git >/dev/null || { echo "git is needed: install it from https://git-scm.com/downloads"; exit 1; }
exec "$PY" -I "$here/reporter.py" "$here/.." "$@"
