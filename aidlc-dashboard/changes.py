"""Which code files each piece of work added, changed or deleted, and what changed in one file.

A piece of work owns the commits made from its start until the next piece of work starts (the last
one: until now), plus, while it is the one under way, the uncommitted changes made since it started.
AI-DLC's build records (source-manifest.json, the files each Code Generation build wrote) add files
a build wrote that git has no change for yet. Works with any stack: only git and the file names.
"""
import glob
import json
import os
import re
import subprocess
import threading
import time
from datetime import datetime, timezone

from delivery import _load_json, history_file, is_browser_test, is_code, is_test_path, save_json

# Never a change of the work: build output, caches, test output, the dashboard's own files, and AI-DLC's
# bookkeeping (audit shards, engine state, sessions). The work's documents in aidlc/ do count.
NOISE_DIRS = {"node_modules", ".git", "dist", "build", "coverage", "test-results", "data", "__pycache__",
              ".history", ".aidlc", ".aidlc-engine", ".aidlc-sessions", "audit", "aidlc-dashboard", ".claude",
              ".kiro", ".codex", ".cursor", ".vscode", ".idea", ".next", ".cache"}
NOISE_FILES = {"aidlc-state.md", "intents.json", "active-intent", "active-space", ".aidlc-clone-id",
               ".DS_Store", "package-lock.json"}


def is_work_file(path):
    """A file a piece of work can be said to have changed: code, tests, configuration or documents."""
    p = path.replace("\\", "/")
    parts = p.split("/")
    return not any(seg in NOISE_DIRS for seg in parts[:-1]) and parts[-1] not in NOISE_FILES

EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904"  # git's empty tree: the base before the first commit
LOG_CACHE = {}  # ws -> (HEAD, [commits])
WORK_CACHE = {}  # ws -> (time, signature, result) for the uncommitted changes
LOCK = threading.Lock()
WORK_SECONDS = 5


def _git(ws, *args, timeout=30):
    r = subprocess.run(["git", "-C", ws, *args], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip() or f"git {args[0]} failed")
    return r.stdout


_HEADS = {}  # ws -> (time, HEAD): one page's many questions share one answer (each git call is slow on Windows)


def _head(ws):
    hit = _HEADS.get(ws)
    if hit and time.time() - hit[0] < 2:
        return hit[1]
    try:
        head = _git(ws, "rev-parse", "HEAD").strip()
    except (RuntimeError, OSError, subprocess.SubprocessError):
        head = None
    _HEADS[ws] = (time.time(), head)
    return head


def commits(ws):
    """Every commit, oldest first: hash, time and its work files {path: [status, plus, minus]}."""
    head = _head(ws)
    if not head:
        return []
    with LOCK:
        hit = LOG_CACHE.get(ws)
        if hit and hit[0] == head:
            return hit[1]
    out, by_hash = [], {}
    for block in _git(ws, "log", "--reverse", "--no-renames", "--format=%x01%H %ct", "--name-status").split("\x01")[1:]:
        lines = block.strip("\n").split("\n")
        h, ct = lines[0].split()
        c = {"hash": h, "time": datetime.fromtimestamp(int(ct), timezone.utc), "files": {}}
        for ln in lines[1:]:
            parts = ln.split("\t")
            if len(parts) >= 2 and is_work_file(parts[-1]):
                c["files"][parts[-1]] = [parts[0][:1], 0, 0]
        out.append(c)
        by_hash[h] = c
    for block in _git(ws, "log", "--no-renames", "--format=%x01%H", "--numstat").split("\x01")[1:]:
        lines = block.strip("\n").split("\n")
        c = by_hash.get(lines[0].strip())
        for ln in lines[1:]:
            parts = ln.split("\t")
            if c and len(parts) == 3 and parts[2] in c["files"]:
                c["files"][parts[2]][1] = int(parts[0]) if parts[0].isdigit() else 0
                c["files"][parts[2]][2] = int(parts[1]) if parts[1].isdigit() else 0
    with LOCK:
        LOG_CACHE[ws] = (head, out)
    return out


def windows(intents):
    """{record name: (start, end)}: each piece of work from its start to the next one's (the last: open)."""
    out = {}
    for i, x in enumerate(intents):
        out[x["name"]] = (x["start"], intents[i + 1]["start"] if i + 1 < len(intents) else None)
    return out


def _count_lines(path):
    try:
        with open(path, "rb") as fh:
            return sum(1 for _ in fh)
    except OSError:
        return 0


def uncommitted(ws, since):
    """Work files changed and not yet committed, last written at or after `since`: {path: [status, plus, minus]}."""
    try:
        sig = _git(ws, "status", "--porcelain=v1", "-z", "--untracked-files=all")
    except (RuntimeError, OSError, subprocess.SubprocessError):
        return {}
    with LOCK:
        hit = WORK_CACHE.get(ws)
        if hit and hit[1] == (sig, since) and time.time() - hit[0] < WORK_SECONDS:
            return hit[2]
    out = {}
    entries = sig.split("\0")
    i = 0
    while i < len(entries):
        e = entries[i]
        i += 1
        if len(e) < 4:
            continue
        code, path = e[:2], e[3:]
        if code[0] == "R":
            i += 1  # the old name follows
        full = os.path.join(ws, path)
        if not is_work_file(path):
            continue
        try:
            if os.path.getmtime(full) < since.timestamp():
                continue
        except OSError:
            pass  # deleted: keep it
        status = "A" if code == "??" or "A" in code else "D" if "D" in code else "M"
        out[path] = [status, _count_lines(full) if status == "A" else 0, 0]
    if any(v[0] != "A" for v in out.values()):
        try:
            for ln in _git(ws, "diff", "--numstat", "--no-renames", "HEAD").splitlines():
                parts = ln.split("\t")
                if len(parts) == 3 and parts[2] in out:
                    out[parts[2]][1] = int(parts[0]) if parts[0].isdigit() else 0
                    out[parts[2]][2] = int(parts[1]) if parts[1].isdigit() else 0
        except (RuntimeError, OSError, subprocess.SubprocessError):
            pass
    with LOCK:
        WORK_CACHE[ws] = (time.time(), (sig, since), out)
    return out


def manifest_files(intent_dir):
    """Every file AI-DLC's Code Generation builds in this record say they wrote."""
    out = set()
    for p in glob.glob(os.path.join(glob.escape(intent_dir), "construction", "**", "source-manifest.json"), recursive=True):
        try:
            with open(p, encoding="utf-8") as fh:
                data = json.load(fh)
        except (OSError, ValueError):
            continue
        for w in data.get("writes") or []:
            if isinstance(w, dict) and isinstance(w.get("path"), str) and is_code(w["path"]):
                out.add(w["path"].replace("\\", "/"))
    return out


def piece_changes(ws, intents, x, live):
    """The code files one piece of work added, changed or deleted, newest first:
    [{path, status: A|M|D, plus, minus, committed}], plus the commits that bound it."""
    start, end = windows(intents)[x["name"]]
    mine = [c for c in commits(ws) if c["time"] >= start and (end is None or c["time"] < end)]
    files = {}
    for c in mine:
        for path, (st, plus, minus) in c["files"].items():
            f = files.setdefault(path, {"path": path, "status": st, "plus": 0, "minus": 0, "committed": True, "when": c["time"]})
            f["plus"] += plus
            f["minus"] += minus
            f["when"] = c["time"]
            if st == "D":
                f["status"] = "D"
            elif f["status"] == "D":
                f["status"] = "M"  # deleted, then added again
    if live:
        for path, (st, plus, minus) in uncommitted(ws, start).items():
            f = files.get(path)
            if f:
                f["plus"] += plus
                f["minus"] += minus
                f["committed"] = False
                f["when"] = datetime.now(timezone.utc)
                if st == "D":
                    f["status"] = "D"
            else:
                files[path] = {"path": path, "status": st, "plus": plus, "minus": minus, "committed": False,
                               "when": datetime.now(timezone.utc)}
    # Files a build of this piece wrote that git shows no change for in its time (written, then reverted,
    # or committed outside its window) are still listed, without line counts.
    for path in manifest_files(x["dir"]) - set(files):
        if os.path.isfile(os.path.join(ws, path)):
            files[path] = {"path": path, "status": "M", "plus": None, "minus": None, "committed": True, "when": None}
    before = [c for c in commits(ws) if c["time"] < start]
    out = sorted(files.values(), key=lambda f: (f["when"] is None, -(f["when"].timestamp() if f["when"] else 0), f["path"]))
    for f in out:
        f["when"] = f["when"].isoformat() if f["when"] else None
    return {"files": out, "base": before[-1]["hash"] if before else EMPTY_TREE,
            "end": mine[-1]["hash"] if mine else None, "live": live}


def diff(ws, intents, x, live, path):
    """What one piece of work changed in one file, as a unified diff."""
    ch = piece_changes(ws, intents, x, live)
    if not any(f["path"] == path for f in ch["files"]):
        return None
    full = os.path.join(ws, path)
    try:
        if live:
            tracked = _git(ws, "ls-files", "--", path).strip()
            if not tracked:  # new and not committed: the whole file is new
                return _new_file(path, full)
            return _git(ws, "diff", "--no-renames", ch["base"], "--", path)
        if not ch["end"]:
            return ""
        return _git(ws, "diff", "--no-renames", ch["base"], ch["end"], "--", path)
    except (RuntimeError, OSError, subprocess.SubprocessError) as exc:
        return f"Could not show the change: {exc}"


def _new_file(path, full):
    try:
        with open(full, encoding="utf-8", errors="replace") as fh:
            lines = fh.read().splitlines()
    except OSError:
        return ""
    return f"--- /dev/null\n+++ b/{path}\n@@ -0,0 +1,{len(lines)} @@\n" + "".join("+" + ln + "\n" for ln in lines)


TEST_TITLE = re.compile(r"""\b(?:it|test)(?:\.(?:only|concurrent|fails))?\s*\(\s*(['"`])((?:\\.|(?!\1).)+)\1""")


ESCAPED = re.compile(r"\\(.)")


def _titles(text):
    # A title as the test runner reports it: an escaped quote ('phone\'s') is just the quote.
    return {ESCAPED.sub(r"\1", m.group(2)) for m in TEST_TITLE.finditer(text or "")}


_TITLES_AT = {"path": None, "data": {}}  # "<commit>:<file>" -> its test titles; a commit never changes
_TITLES_LOCK = threading.Lock()


def _files_at(ws, specs):
    """The text of each "<commit>:<file>" ("" when there is none), read by one git process for all of
    them: one git call per file is slow on Windows (a quarter second each on a large project)."""
    try:
        r = subprocess.run(["git", "-C", ws, "cat-file", "--batch"], input=("\n".join(specs) + "\n").encode("utf-8"),
                           capture_output=True, timeout=600)
    except (OSError, subprocess.SubprocessError):
        return [""] * len(specs)
    out, i, texts = r.stdout, 0, []
    for _ in specs:
        nl = out.find(b"\n", i)
        if nl < 0:
            texts.append("")
            continue
        head, i = out[i:nl].decode("utf-8", "replace").split(), nl + 1
        if len(head) == 3 and head[2].isdigit():  # <object> <type> <size>, then the content
            size = int(head[2])
            texts.append(out[i:i + size].decode("utf-8", "replace") if head[1] == "blob" else "")
            i += size + 1
        else:
            texts.append("")  # "<spec> missing": no such file at that commit
    return texts


def _titles_at(ws, pairs):
    """{(commit, file): the test titles in that file at that commit}. What is not known yet is read in one
    go (_files_at); every answer is saved in this machine's dashboard history, so it is read only once."""
    path = history_file(ws, "titles-at.json")
    with _TITLES_LOCK:
        if _TITLES_AT["path"] != path:
            data, _ = _load_json(path)
            _TITLES_AT.update(path=path, data=data if isinstance(data, dict) else {})
        store = _TITLES_AT["data"]
        missing = sorted({f"{rev}:{p}" for rev, p in pairs} - set(store))
        if missing:
            for spec, text in zip(missing, _files_at(ws, missing)):
                store[spec] = sorted(_titles(text))
            save_json(path, store)
        return {(rev, p): set(store[f"{rev}:{p}"]) for rev, p in pairs}


def piece_tests(ws, intents, x, live, hist):
    """The tests one piece of work added (a test title in a file it changed that was not there before
    it started), with their latest results from the dashboard's test history: {"unit": {...},
    "e2e": {...}, "ids": the history ids of those tests, "issues": {...}}. Any stack whose tests are
    declared with it(...) / test(...) titles; other stacks get no per-work test numbers."""
    ch = piece_changes(ws, intents, x, live)
    end = None if live else ch["end"]
    added_titles = {}
    test_files = [f for f in ch["files"] if f["status"] != "D" and is_test_path(f["path"])]
    known = _titles_at(ws, [(ch["base"], f["path"]) for f in test_files if f["status"] != "A"]
                       + ([(end, f["path"]) for f in test_files] if end is not None else []))
    for f in test_files:
        p = f["path"]
        now = _titles(_read_file(os.path.join(ws, p))) if end is None else known[(end, p)]
        before = set() if f["status"] == "A" else known[(ch["base"], p)]
        new = now - before
        if new:
            added_titles[p] = new
    out = {"unit": {"added": 0, "ran": 0, "passed": 0, "firstTime": 0},
           "e2e": {"added": 0, "ran": 0, "passed": 0, "firstTime": 0}, "ids": set(),
           "issues": {"found": 0, "fixed": 0, "unit": 0, "e2e": 0, "review": 0, "reviewMajor": 0}}
    for p, titles in added_titles.items():
        kind = "e2e" if is_browser_test(p) else "unit"
        out[kind]["added"] += len(titles)
        for tid, v in hist.get("tests", {}).items():
            file, _, name = tid.partition(" > ")
            if file == p and any(name == t or name.endswith(" " + t) or name.endswith(" › " + t) for t in titles):
                out["ids"].add(tid)
    failed_ever = {i["id"] for i in hist.get("issues", []) if i["id"] in out["ids"]}
    for tid in out["ids"]:
        v = hist["tests"][tid]
        o = out[v["kind"]]
        o["ran"] += 1
        o["passed"] += v["status"] == "passed"
        o["firstTime"] += v["status"] == "passed" and tid not in failed_ever
    for kind in ("unit", "e2e"):
        out[kind]["added"] = max(out[kind]["added"], out[kind]["ran"])
    mine = [i for i in hist.get("issues", []) if i["id"] in out["ids"]]
    out["issues"].update(found=len(mine), fixed=sum(1 for i in mine if i["fixed"]),
                         unit=sum(1 for i in mine if i["kind"] == "unit"), e2e=sum(1 for i in mine if i["kind"] == "e2e"))
    return out


def _read_file(path):
    try:
        with open(path, encoding="utf-8", errors="replace") as fh:
            return fh.read()
    except OSError:
        return ""


def last_touch(ws, intents, live_name):
    """{path: label of the last piece of work that changed it}, and the paths the latest piece added."""
    out, added = {}, set()
    for x in intents:
        ch = piece_changes(ws, intents, x, x["name"] == live_name)
        for f in ch["files"]:
            out[f["path"]] = x["label"]
            if x is intents[-1] and f["status"] == "A":
                added.add(f["path"])
    return out, added
