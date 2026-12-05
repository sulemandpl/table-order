#!/bin/sh
# Start the AI-DLC dashboard for this project and open it in a browser window (macOS, Linux).
# It lives in the project's aidlc-dashboard/ folder; the project is the folder above it.
# Usage: aidlc-dashboard/dashboard.sh [--port 8787]
#        aidlc-dashboard/dashboard.sh --check   (the Delivery self-check: prints it and exits 0 or 1)
#        aidlc-dashboard/dashboard.sh --profile (why the dashboard is slow: prints the slowest steps)
#        aidlc-dashboard/dashboard.sh --find-master (workshop: can this laptop reach the master dashboard?)
here="$(cd "$(dirname "$0")" && pwd)"
# python3 where it runs, else a python that is Python 3 (some Windows and Linux setups only have "python";
# Windows' "python3" can be the Microsoft Store placeholder, which exists but doesn't run).
PY=python3
python3 -c "" >/dev/null 2>&1 || { python -c "import sys; sys.exit(sys.version_info[0] != 3)" >/dev/null 2>&1 && PY=python; } ||
  { echo "Python 3 is needed: install it from https://www.python.org/downloads/"; exit 1; }
case " $* " in
  *" --check "*|*" --profile "*|*" --find-master "*) exec "$PY" -I "$here/server.py" "$here/.." "$@" ;;
esac
command -v git >/dev/null || { echo "git is needed for the team view: install it from https://git-scm.com/downloads"; }
echo "Leave this window open while the dashboard is in use. Press Ctrl+C here to stop it."
exec "$PY" -I "$here/server.py" "$here/.." "$@" --open
