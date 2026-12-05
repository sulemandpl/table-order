#!/usr/bin/env python3
"""AI-DLC progress reporter: shares this developer's AI-DLC progress with the team, live.

Usage: python3 reporter.py [workspace] [--remote <name or url>] [--interval 30] [--once]

Whenever this machine's AI-DLC records change, it pushes them, with a short progress summary
(progress.json: who, which piece of work, stage, Unit, Bolt, status, timer), to this developer's
own branch on the team's git remote: aidlc-progress/<git user name>. Every teammate's dashboard
reads those branches, so the team view is about a minute behind at most.

It never touches your code, your working branch, your staged changes or your working tree: the
commit is built from the records alone (git plumbing, with its own index file) and pushed only to
your aidlc-progress/ branch. Your code is still pushed only when you push it yourself.

The remote is --remote (a remote name or URL), else the project's settings ("teamRemote" in
aidlc-dashboard/settings.json), else origin. Stop it with Ctrl+C.
"""
import getpass
import json
import os
import re
import socket
import subprocess
import sys
import time
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import server  # noqa: E402  (the dashboard's own reading of AI-DLC's records)
import numbers_hook  # noqa: E402  (the number check hook, wired at start-up)

PREFIX = "refs/heads/aidlc-progress/"
HEARTBEAT_SEC = 300  # push at least this often while running, so the team sees you are still there


def git(ws, *args, env=None, data=None, check=True):
    r = subprocess.run(["git", "-C", ws, *args], capture_output=True, text=True, encoding="utf-8", errors="replace", env=env, input=data)
    if check and r.returncode != 0:
        raise RuntimeError(f"git {' '.join(args[:2])}: {r.stderr.strip() or r.stdout.strip()}")
    return r.stdout.strip()


def person(ws):
    """This developer's display name and branch-safe name, from git's user.name."""
    name = git(ws, "config", "user.name", check=False) or getpass.getuser()
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "developer"
    return name, slug


def record_files(ws):
    """AI-DLC's records: every file under aidlc/ that git would track (per-user cursors and AI-DLC's
    machine-local runtime are left out by the project's .gitignore)."""
    out = git(ws, "ls-files", "-co", "--exclude-standard", "-z", "--", "aidlc")
    return sorted(p for p in out.split("\0") if p and os.path.isfile(os.path.join(ws, p)))


def summary(ws, name, slug):
    """What the team view shows for this developer, from this machine's live dashboard snapshot."""
    snap = server.safe_snapshot(ws, wait=None)  # the whole picture, however long it takes
    works = {w["name"]: w for w in server.list_works(ws)}
    w = works.get(snap.get("intent") or "", {})
    cur = next((s for s in snap.get("stages") or [] if s["slug"] == snap.get("current")), None)
    bolt = snap.get("bolt") or {}
    status = w.get("status") or "open"
    if snap.get("paused"):
        status = "paused"
    elif "Idle" in (snap.get("activity") or ""):
        status = "idle"
    return {
        "version": 1, "person": name, "slug": slug, "machine": socket.gethostname(),
        "work": snap.get("intent"), "title": w.get("title") or snap.get("intent"), "status": status,
        "stage": cur["name"] if cur else None, "stageNum": cur["num"] if cur else None,
        "stageActiveSec": (bolt.get("stageActiveSec") if bolt.get("stageStart") else None) or (cur or {}).get("activeSec"),
        "unit": snap.get("activeUnit"), "bolt": bolt.get("n"), "boltName": bolt.get("name"),
        "activity": snap.get("activity"), "stopped": bool(snap.get("stopped")),
    }


def build_commit(ws, files, progress, parent, git_dir):
    """A commit of the records plus progress.json, built with its own index file so the developer's
    own index and working tree are never touched."""
    env = {**os.environ, "GIT_INDEX_FILE": os.path.join(git_dir, "aidlc-progress-index")}
    git(ws, "read-tree", "--empty", env=env)
    shas = git(ws, "hash-object", "-w", "--stdin-paths", data="\n".join(files) + "\n").split("\n") if files else []
    blob = git(ws, "hash-object", "-w", "--stdin", data=json.dumps(progress, indent=2) + "\n")
    lines = [f"100644 {sha}\t{path}" for sha, path in zip(shas, files)] + [f"100644 {blob}\tprogress.json"]
    git(ws, "update-index", "--index-info", env=env, data="\n".join(lines) + "\n")
    tree = git(ws, "write-tree", env=env)
    args = ["commit-tree", tree, "-m", f"AI-DLC progress: {progress['person']}, {progress['updated']}"]
    if parent:
        args[2:2] = ["-p", parent]
    return git(ws, *args), tree


def team_remote(ws, given):
    return given or server.dashboard_setting(ws, "teamRemote", None) or "origin"


def main(argv):
    # Each line shows at once, also when the output goes to a file or a background task, and a character
    # the output's encoding lacks (Windows, writing to a file) prints as ? instead of stopping the reporter.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(line_buffering=True, errors="replace")
        except (AttributeError, ValueError):
            pass
    remote, interval, once = None, 30, "--once" in argv
    argv = [a for a in argv if a != "--once"]
    for flag in ("--remote", "--interval"):
        if flag in argv:
            i = argv.index(flag)
            if flag == "--remote":
                remote = argv[i + 1]
            else:
                interval = max(10, int(argv[i + 1]))
            argv = argv[:i] + argv[i + 2:]
    ws = os.path.abspath(argv[0]) if argv else server.find_workspace()
    if not ws or not os.path.isdir(os.path.join(ws, "aidlc")):
        sys.exit("No AI-DLC project here: run this from the project folder, or pass its path.")
    try:
        git_dir = os.path.abspath(os.path.join(ws, git(ws, "rev-parse", "--git-dir")))
    except RuntimeError:
        sys.exit("This project is not a git repository, so there is nothing to share progress through.")
    name, slug = person(ws)
    remote = team_remote(ws, remote)
    # Teammates who only run the reporter get the dashboard's number check too.
    try:
        note = numbers_hook.install(ws, server.dashboard_setting(ws, "autoCheckNumbers", True) is not False)
        if note:
            print(note)
    except OSError as exc:
        print(f"number check hook not set: {exc}")
    local_ref = f"refs/aidlc-progress/{slug}"
    parent = git(ws, "rev-parse", "--verify", "-q", local_ref, check=False) or None
    last_key, last_push = None, 0.0
    print(f"Sharing AI-DLC progress for {name} to {remote} (branch aidlc-progress/{slug}). Ctrl+C to stop.")
    while True:
        try:
            progress = summary(ws, name, slug)
            files = record_files(ws)
            key = json.dumps({k: v for k, v in progress.items() if k != "stageActiveSec"}, sort_keys=True) + \
                git(ws, "hash-object", "--stdin-paths", data="\n".join(files) + "\n") if files else ""
            due = time.time() - last_push >= HEARTBEAT_SEC
            if key != last_key or due:
                progress["updated"] = datetime.now(timezone.utc).isoformat()
                commit, _ = build_commit(ws, files, progress, parent, git_dir)
                git(ws, "push", "--quiet", "--force", remote, f"{commit}:{PREFIX}{slug}")
                git(ws, "update-ref", local_ref, commit)
                parent, last_key, last_push = commit, key, time.time()
                print(f"{datetime.now():%H:%M:%S} shared: {progress['title']} · {progress['stage'] or '-'}"
                      f"{' · ' + progress['unit'] if progress['unit'] else ''} · {progress['status']}")
        except Exception as exc:  # a network blip or a record mid-write: try again next round
            print(f"{datetime.now():%H:%M:%S} not shared this time: {exc}")
        if once:
            return
        time.sleep(interval)


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except KeyboardInterrupt:
        pass
