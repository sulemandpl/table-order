"""The dashboard's numbers, kept right without anyone asking: a Claude Code hook that runs the Delivery
self-check after every AI-DLC stage and every finished feature or bug fix, and hands any problem to the
AI to fix before the work goes on.

Two parts:
- install(ws): wires the hook into the project's shared Claude Code settings (.claude/settings.json),
  so everyone who works on the project gets it through git. The dashboard and the reporter call it when
  they start, so every project and team with the kit has it. The kit setting "autoCheckNumbers" (in
  aidlc-dashboard/settings.json, on unless false) turns it on or off; off takes the hook out again.
- main(): the hook itself (PostToolUse on Bash). It reads the tool call from stdin and acts only on the
  commands that finish something: a stage report (approved, completed or skipped) and a Unit checkpoint
  approval. It runs the self-check; when the numbers do not add up it exits 2 and writes the problems
  to stderr, which Claude Code hands to the AI with the instruction to fix them. Any other command, or
  a check that passes, exits 0 with nothing to say."""
import json
import os
import re
import subprocess
import sys

FINISHES = re.compile(r"orchestrate\s+report\b.*--result\s+['\"]?(approved|completed|skipped)\b"
                      r"|bolt\s+checkpoint\b.*--action\s+['\"]?approve\b", re.S)
MARK = "aidlc-dashboard/numbers_hook.py"


def _entry():
    # One command for a whole team, Mac, Linux and Windows alike (Claude Code runs hooks in a POSIX shell,
    # Git Bash on Windows): python3 where it runs, else python. It runs, not just exists: Windows' "python3"
    # can be the Microsoft Store placeholder, which only says Python is not installed.
    path = f'"$CLAUDE_PROJECT_DIR/{MARK}"'
    command = (f"if python3 -c '' >/dev/null 2>&1; then python3 -I {path}; "
               f"else python -I {path}; fi")
    return {"matcher": "Bash", "hooks": [{"type": "command", "timeout": 300, "command": command}]}


def _ours(entry):
    return any(MARK in (h.get("command") or "") for h in entry.get("hooks") or [])


def install(ws, on=True):
    """Put the hook into (or, when off, take it out of) <ws>/.claude/settings.json, keeping everything
    else in the file. Returns a line saying what changed, or None when nothing did."""
    path = os.path.join(ws, ".claude", "settings.json")
    try:
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
    except FileNotFoundError:
        data = {}
    except (OSError, ValueError) as exc:
        return f"number check hook not set: {path} could not be read ({exc})"
    post = data.setdefault("hooks", {}).setdefault("PostToolUse", [])
    current = [e for e in post if _ours(e)]
    # Already right: on with exactly this kit's entry, or off with none. An older entry is replaced.
    if (current == [_entry()]) if on else not current:
        if not post:
            data["hooks"].pop("PostToolUse")
        return None
    data["hooks"]["PostToolUse"] = [e for e in post if not _ours(e)] + ([_entry()] if on else [])
    if not data["hooks"]["PostToolUse"]:
        data["hooks"].pop("PostToolUse")
    if not data["hooks"]:
        data.pop("hooks")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    os.replace(tmp, path)
    return ((f"number check hook {'updated in' if current else 'added to'} .claude/settings.json (it runs after "
             "every stage and finished item; a new Claude Code session picks it up)")
            if on else "number check hook removed from .claude/settings.json")


def main():
    try:
        sys.stderr.reconfigure(errors="replace")
    except (AttributeError, ValueError):
        pass
    try:
        call = json.load(sys.stdin)
    except ValueError:
        return 0
    command = ((call.get("tool_input") or {}).get("command")) or ""
    if not FINISHES.search(command):
        return 0
    here = os.path.dirname(os.path.abspath(__file__))
    try:
        run = subprocess.run([sys.executable, "-I", os.path.join(here, "server.py"), os.path.dirname(here), "--check"],
                             capture_output=True, text=True, errors="replace", timeout=280)
    except (OSError, subprocess.SubprocessError) as exc:
        print(f"The dashboard's number check could not run: {exc}. Run aidlc-dashboard/dashboard.sh --check "
              "and fix what it reports.", file=sys.stderr)
        return 2
    if run.returncode == 0:
        return 0
    print("The dashboard's Delivery numbers do not add up after this step. Fix the dashboard (its code in "
          "aidlc-dashboard/, or its saved history) so every number is right, then run "
          "aidlc-dashboard/dashboard.sh --check until it passes, before going on.\n"
          + (run.stdout or run.stderr).strip(), file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
