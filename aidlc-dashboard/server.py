#!/usr/bin/env python3
"""Live workshop dashboard for an AI-DLC run.

Usage: python3 tools/dashboard/server.py [workspace] [--port 8787] [--intent <name>] [--remote <name>] [--open]
       python3 tools/dashboard/server.py [workspace] --check   (the Delivery self-check: exit 0 when the numbers add up)
       python3 tools/dashboard/server.py [workspace] --profile (works the page's figures out once and prints
                                                               what took the time, for a dashboard that is slow)

Runs on macOS and Windows; launch it with tools/dashboard.sh, or tools/dashboard.cmd on Windows.
With no workspace it uses the current folder, the folder holding tools/, or a
workspace folder beside tools/. --open opens it in a new browser window.

Serves the dashboard page on http://127.0.0.1:<port>/ and a JSON snapshot on
/api/state, built from the workspace's AI-DLC files (state, audit trail) and
Claude Code session logs (token use and its API price). Read-only: it never writes to the workspace; the
test and line-count history behind the Delivery strip is kept in tools/dashboard/.history/.
"""
import glob
import json
import os
import re
import socket
import sys
import threading
import time
import traceback
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from session_tokens import run_sessions, run_tokens  # noqa: E402
import reports  # noqa: E402
import changes  # noqa: E402
import master_link  # noqa: E402
import numbers_hook  # noqa: E402
from delivery import (NUMBERED_UNIT, Tracker, bolt_plan, covered_sec, delivery, expand_swarm,  # noqa: E402
                      _manifest_paths, bolt_tracks, current_tests, git_line_owners, history_file, is_code, loc_snapshot, merge_commits, outside_bolt_lines, save_json,
                      paused_sec, stage_windows, unit_code_windows, unit_deps, unit_levels)

HERE = os.path.dirname(os.path.abspath(__file__))
TRACKER = None  # test and line-count history, started in main()

# All 33 stages: slug, number, name, phase index, timebox (min), workshop note, spotlight.
STAGES = [
    ("workspace-scaffold", "0.1", "Workspace Scaffold", 0, None, "Automatic", False),
    ("workspace-detection", "0.2", "Workspace Detection", 0, None, "Automatic", False),
    ("state-init", "0.3", "State Initialization", 0, 5, "Automatic, then plan gate", False),
    ("intent-capture", "1.1", "Intent Capture & Framing", 1, 15, "", False),
    ("market-research", "1.2", "Market Research", 1, None, "The brief already settles what to build", False),
    ("feasibility", "1.3", "Feasibility & Constraints", 1, None, "Known stack, runs locally", False),
    ("scope-definition", "1.4", "Scope Definition", 1, 10, "", False),
    ("team-formation", "1.5", "Team Formation", 1, None, "Teams formed before today", False),
    ("rough-mockups", "1.6", "Rough Mockups", 1, None, "Straight to high-fidelity in 2.5", False),
    ("approval-handoff", "1.7", "Approval & Handoff", 1, None, "PO approves live at every gate", False),
    ("reverse-engineering", "2.1", "Reverse Engineering", 2, None, "Reads the existing code (v2 onwards)", False),
    ("practices-discovery", "2.2", "Practices Discovery", 2, None, "Framework defaults today", False),
    ("requirements-analysis", "2.3", "Requirements Analysis", 2, 15, "", False),
    ("user-stories", "2.4", "User Stories", 2, 10, "", False),
    ("refined-mockups", "2.5", "Refined Mockups", 2, 25, "Required: hi-fi design", True),
    ("domain-design", "2.6", "Domain Design", 2, 12, "Design decisions (ADRs)", True),
    ("units-generation", "2.7", "Units Generation", 2, 10, "Architecture: units", True),
    ("contract-design", "2.8", "Contract Design", 2, 10, "Architecture: contracts", True),
    ("delivery-planning", "2.9", "Delivery Planning", 2, 8, "", False),
    ("functional-design", "3.1", "Functional Design", 3, 30, "Business rules", True),
    ("nfr-requirements", "3.2", "NFR Requirements", 3, None, "No targets for a local demo", False),
    ("nfr-design", "3.3", "NFR Design", 3, None, "Follows 3.2", False),
    ("infrastructure-design", "3.4", "Infrastructure Design", 3, None, "Runs locally", False),
    ("code-generation", "3.5", "Code Generation", 3, 105, "Skeleton first, then Bolts in parallel", False),
    ("build-and-test", "3.6", "Build and Test", 3, 15, "", False),
    ("ci-pipeline", "3.7", "CI Pipeline", 3, None, "No git or CI today", False),
    ("deployment-pipeline", "4.1", "Deployment Pipeline", 4, None, "", False),
    ("environment-provisioning", "4.2", "Environment Provisioning", 4, None, "", False),
    ("deployment-execution", "4.3", "Deployment Execution", 4, None, "", False),
    ("observability-setup", "4.4", "Observability Setup", 4, None, "", False),
    ("incident-response", "4.5", "Incident Response", 4, None, "", False),
    ("performance-validation", "4.6", "Performance Validation", 4, None, "", False),
    ("feedback-optimization", "4.7", "Feedback & Optimization", 4, None, "", False),
]
PHASES = ["Initialization", "Ideation", "Inception", "Construction", "Operation"]
STAGE_BOX = {s[0]: s[4] for s in STAGES}
PER_UNIT = {"functional-design", "code-generation"}  # stages that run once per Unit, Bolt by Bolt
# Workshop plan used before AI-DLC has written its own plan.
WORKSHOP_RUN = {"workspace-scaffold", "workspace-detection", "state-init", "intent-capture",
                "scope-definition", "requirements-analysis", "user-stories", "refined-mockups",
                "domain-design", "units-generation", "contract-design", "delivery-planning",
                "functional-design", "code-generation", "build-and-test"}
# The run day, in minutes of run time from the start command: 5 hours in all. The theory
# presentation before it and the break (a pause) are not run time.
KICKOFF_MIN = 0
DAY_MIN = 300

BOX = {"x": "done", "-": "running", "?": "gate", "R": "revising", "S": "skipped", " ": "pending"}
STAGE_LINE = re.compile(r"^- \[(.)\] ([a-z0-9-]+)\s*[—–-]+\s*(EXECUTE|SKIP)", re.M)
STATUS_FIELD = re.compile(r"^- \*\*(?P<k>[^*]+)\*\*:\s*(?P<v>.*)$", re.M)
FIELD = re.compile(r"^\*\*(?P<k>[^*]+)\*\*:\s*(?P<v>.*)$")

SKIP_DIRS = {"node_modules", ".git", ".claude", ".aidlc-engine", ".aidlc-sessions", "audit",
             "dist", "build", ".next", "coverage", "checkpoints", "__pycache__", "aidlc-dashboard"}
OUTPUT_EXT = {".md", ".html", ".htm", ".ts", ".tsx", ".js", ".jsx", ".css", ".json", ".sql"}
SKIP_FILES = {"aidlc-state.md", "package-lock.json", "project-description.json", "CLAUDE.md",
              "intents.json", "runtime-graph.json"}


def rel(p, ws):
    """Workspace-relative path with forward slashes, as the page expects (also on Windows)."""
    return os.path.relpath(p, ws).replace(os.sep, "/")


def find_intent(ws, want=None):
    """(mtime, record dir, space, name) of the named record, else of the live one: the piece of work
    AI-DLC's own cursor names (aidlc/active-space, then that space's intents/active-intent), else the
    record AI-DLC changed last. The cursor comes first because a fresh clone or pull gives every
    record's files the same arbitrary times."""
    base = os.path.join(ws, "aidlc", "spaces")
    best = None
    if not os.path.isdir(base):
        return None
    if want is None:
        try:
            with open(os.path.join(ws, "aidlc", "active-space"), encoding="utf-8") as fh:
                space = fh.read().strip() or "default"
        except OSError:
            space = "default"
        try:
            with open(os.path.join(base, space, "intents", "active-intent"), encoding="utf-8") as fh:
                name = fh.read().strip()
        except OSError:
            name = ""
        st = os.path.join(base, space, "intents", name, "aidlc-state.md") if name and "/" not in name and "\\" not in name else ""
        if st and os.path.isfile(st):
            return (os.path.getmtime(st), os.path.dirname(st), space, name)
    # No cursor (a teammate's fresh clone, where it is not in git): the record with the latest AI-DLC
    # activity in its audit trail. File times are no guide there: a clone gives every file the same one.
    fallback, best_at, fallback_at = None, None, None  # fallback: used only when every record is archived
    for space in os.listdir(base):
        idir = os.path.join(base, space, "intents")
        if not os.path.isdir(idir):
            continue
        archived = archived_intents(idir)
        for name in os.listdir(idir):
            st = os.path.join(idir, name, "aidlc-state.md")
            if os.path.isfile(st):
                m = os.path.getmtime(st)
                rec = (m, os.path.join(idir, name), space, name)
                if want is not None:
                    if name == want:
                        return rec
                    continue
                at = (last_activity(rec[1]), m)
                if name in archived:
                    if fallback is None or at > fallback_at:
                        fallback, fallback_at = rec, at
                elif best is None or at > best_at:
                    best, best_at = rec, at
    return best or fallback


AUDIT_STAMP = re.compile(r"^\*\*Timestamp\*\*:\s*(\S+)", re.M)
ACTIVITY = {}  # audit shard path -> ((mtime, size), its latest timestamp)


def last_activity(intent_dir):
    """The latest audit event time in a record (ISO text, so it sorts), or "" when it has none."""
    latest = ""
    for p in glob.glob(os.path.join(glob.escape(intent_dir), "audit", "*.md")):
        try:
            sig = (os.path.getmtime(p), os.path.getsize(p))
            if ACTIVITY.get(p, (None,))[0] != sig:
                with open(p, encoding="utf-8", errors="replace") as fh:
                    ACTIVITY[p] = (sig, max(AUDIT_STAMP.findall(fh.read()), default=""))
        except OSError:
            continue
        latest = max(latest, ACTIVITY[p][1])
    return latest


def archived_intents(idir):
    """Record folders AI-DLC has archived (closed): status "archived" in intents/intents.json."""
    try:
        with open(os.path.join(idir, "intents.json"), encoding="utf-8") as fh:
            rows = json.load(fh)
    except (OSError, ValueError):
        return set()
    return {r.get("dirName") for r in rows if isinstance(r, dict) and r.get("status") == "archived"}


START_DATE = re.compile(r"^- \*\*Start Date\*\*:\s*(\S+)", re.M)


def list_intents(ws):
    """Every record, in the order the work started, labelled v1, v2, … The live one is find_intent's."""
    live = find_intent(ws)
    out = []
    base = os.path.join(ws, "aidlc", "spaces")
    for space in (os.listdir(base) if os.path.isdir(base) else []):
        idir = os.path.join(base, space, "intents")
        for name in (os.listdir(idir) if os.path.isdir(idir) else []):
            st = os.path.join(idir, name, "aidlc-state.md")
            if not os.path.isfile(st):
                continue
            m = START_DATE.search(read_state(st))
            try:
                start = datetime.fromisoformat(m.group(1).replace("Z", "+00:00")) if m else None
            except ValueError:
                start = None
            start = start or datetime.fromtimestamp(os.path.getmtime(st), timezone.utc)
            out.append({"name": name, "dir": os.path.join(idir, name), "start": start,
                        "live": bool(live) and live[3] == name})
    out.sort(key=lambda x: x["start"])
    for i, x in enumerate(out):
        x["label"] = f"v{i + 1}"
    return out


def remember_results(ws):
    """The test files hold only the newest run: file each run under the piece of work under way when
    it ran (the latest one started before it), so an earlier piece keeps its last results."""
    tests = read_tests(ws)
    if not tests["updated"] or not TRACKER:
        return
    at = datetime.fromisoformat(tests["updated"])
    owner = None
    for x in list_intents(ws):
        if x["start"] <= at:
            owner = x["name"]
    if owner:
        TRACKER.keep_results(owner, tests)


EARLIER = {}  # record dir -> (its audit files' mtimes, its Delivery figures as it ended)


def ended_delivery(ws, intent_dir, claimed=frozenset(), git_lines=None):
    """An earlier piece of work's Delivery figures as it ended, worked out again only when its
    audit trail, the test history, the tests later work claimed or the lines from git change: its
    Bolts stay in the live view's table."""
    seen = json.dumps(TRACKER.view().get("seen"), sort_keys=True) if TRACKER else ""
    sig = (tuple(sorted((p, os.path.getmtime(p)) for p in glob.glob(os.path.join(glob.escape(intent_dir), "audit", "*.md")))),
           seen, hash(claimed), json.dumps(git_lines, sort_keys=True))
    hit = EARLIER.get(intent_dir)
    if hit and hit[0] == sig:
        return hit[1]
    events = expand_swarm(parse_events(intent_dir))
    if not events:
        return None
    clock = events[-1][0]
    pauses, _ = pause_windows(events, clock)
    tracks = bolt_tracks(events, unit_levels(unit_deps(intent_dir)), clock)
    dl = delivery(ws, intent_dir, events, TRACKER, pauses, clock, tracks, until=clock, claimed=claimed,
                  git_lines=git_lines)
    EARLIER[intent_dir] = (sig, dl)
    return dl


GIT_LINES = {"at": 0.0, "key": None, "value": None, "busy": False, "progress": (0, 0)}
GIT_LINES_LOCK = threading.Lock()
GIT_LINES_WAIT = False  # the self-check waits for the count; the dashboard's page never does
GIT_LINES_BUDGET = 60  # seconds of git blame per round; a big codebase catches up over several rounds


def git_lines(ws, intents):
    """{record name: {unit slug or "": lines}} from git when some finished Bolt was built before the
    dashboard was there to measure it (installed mid-project, or its history lost), else None. Then
    every Bolt's and bug fix's lines come from git (delivery.git_line_owners), one way for all, so they
    add up to Lines of code; otherwise they come from the dashboard's own snapshots, as before.
    Worked out again at most every 10 seconds, or when the pieces of work or the snapshots change.
    The count runs in the background, so the page never waits for it: until the first one is done
    the rows' lines are empty ({}), and later the last count stands until the next is ready. In a big
    codebase it catches up over several rounds of GIT_LINES_BUDGET seconds (GIT_LINES["progress"]:
    files counted, files to count), its results saved, so a restart picks up where it stopped."""
    if TRACKER is None:
        return None
    accept = TRACKER.view().get("accept", {})
    key = (tuple(x["name"] for x in intents), tuple(sorted(accept)))
    with GIT_LINES_LOCK:
        if GIT_LINES["key"] == key and time.time() - GIT_LINES["at"] < 10:
            return GIT_LINES["value"]
    pieces, unmeasured = [], False
    for x in intents:
        events = expand_swarm(parse_events(x["dir"]))
        if bolt_map(x["dir"]):
            merges = merge_commits(events)
            for unit, (start, done) in unit_code_windows(events).items():
                unmeasured |= bool(done) and unit not in accept
            starts = {}
            for ts, ev in events:
                if ev.get("Stage") == "code-generation" and ev.get("Unit") and ev.get("Event") == "UNIT_STARTED":
                    starts.setdefault(ev["Unit"], ts)
            # Its own files, when the Unit lists them (source-manifest.json): others' changes elsewhere are not its.
            pieces += [{"key": f"{x['name']}/{u}", "start": ts.timestamp(), "merge": merges.get(u),
                        "files": sorted(_manifest_paths(x["dir"], ws, u)) or None} for u, ts in starts.items()]
        else:
            # Work with no Bolts (a bug fix) writes its code from its own Code Generation on.
            start = next((ts for ts, ev in events if ev.get("Stage") == "code-generation"), None)
            if start:
                pieces.append({"key": f"{x['name']}/", "start": start.timestamp(), "merge": None})
    if not unmeasured:
        with GIT_LINES_LOCK:
            GIT_LINES.update(at=time.time(), key=key, value=None)
        return None

    def count():
        started, value = time.time(), None
        try:
            owned, progress = git_line_owners(ws, pieces, budget=GIT_LINES_BUDGET)
        except Exception as exc:  # git failed: the snapshots' figures stay
            log(f"lines from git not read: {exc}")
            owned, progress = None, (0, 0)
        if owned is not None:
            value = {}
            for k, n in owned.items():
                name, unit = k.split("/", 1)
                value.setdefault(name, {})[unit] = n
        elif progress[1]:
            value = {}  # still catching up: the rows show "-" until every file is counted
            log(f"lines from git: {progress[0]:,} of {progress[1]:,} files counted so far")
        if owned is not None and time.time() - started > 5:
            log(f"lines from git counted in {time.time() - started:.0f} s")
        with GIT_LINES_LOCK:
            GIT_LINES.update(at=time.time(), key=key, value=value, busy=False, progress=progress)
        return value

    if GIT_LINES_WAIT:
        return count()
    with GIT_LINES_LOCK:
        if not GIT_LINES["busy"]:
            GIT_LINES["busy"] = True
            threading.Thread(target=count, daemon=True).start()
        return GIT_LINES["value"] if GIT_LINES["key"] is not None and GIT_LINES["value"] is not None else {}


def parse_events(intent_dir):
    """Every audit event of the record, sorted. A shard may be mid-write: its last block counts only
    once the separator after it is written, or the file has been still for a second."""
    events = []
    adir = os.path.join(intent_dir, "audit")
    if not os.path.isdir(adir):
        return events
    for fn in os.listdir(adir):
        if not fn.endswith(".md"):
            continue
        path = os.path.join(adir, fn)
        try:
            with open(path, encoding="utf-8", errors="replace") as fh:
                text = fh.read()
            settled = time.time() - os.path.getmtime(path) > 1.0
        except OSError as exc:
            log(f"audit shard {fn} unreadable: {exc}")
            continue
        blocks = text.split("\n---")
        if blocks and blocks[-1].strip() and not settled:
            blocks = blocks[:-1]  # a half-written last block: wait for the rest
        for block in blocks:
            fields, title = {}, ""
            for line in block.splitlines():
                s = line.strip()
                if s.startswith("## ") and not title:
                    title = s[3:]
                m = FIELD.match(s)
                if m:
                    fields.setdefault(m["k"].strip(), m["v"].strip())
            if "Timestamp" in fields and "Event" in fields:
                try:
                    ts = datetime.fromisoformat(fields["Timestamp"].replace("Z", "+00:00"))
                except ValueError:
                    continue
                fields["_title"] = title
                events.append((ts, fields))
    events.sort(key=lambda e: e[0])
    return events


LAST_STATE = {}  # state file path -> its last complete text


def log(msg):
    """One line on the server console; the page keeps showing the last good figures."""
    print(f"{datetime.now():%H:%M:%S} dashboard: {msg}", file=sys.stderr, flush=True)


def read_state(path):
    """aidlc-state.md, or its last complete copy while AI-DLC is rewriting it (no Current Status yet)."""
    try:
        with open(path, encoding="utf-8", errors="replace") as fh:
            text = fh.read()
    except OSError as exc:
        text = ""
        log(f"state unreadable: {exc}")
    if "## Current Status" in text and STAGE_LINE.search(text):
        LAST_STATE[path] = text
        return text
    if path in LAST_STATE:
        log("state file mid-write: using its last complete copy")
        return LAST_STATE[path]
    return text


def checkpoint_pending(events):
    """The Units whose Code Generation is complete but not yet signed off, latest last.
    One Unit at a time there is at most one; a parallel batch waits for one sign-off together."""
    last = {}
    for _, ev in events:
        unit, e = ev.get("Unit"), ev.get("Event")
        if not unit:
            continue
        if e == "UNIT_COMPLETED" and ev.get("Stage") == "code-generation":
            last[unit] = "built"
        elif e == "UNIT_STARTED":
            last[unit] = "building"
        elif e == "GATE_APPROVED":
            last[unit] = "approved"
    return [u for u, s in last.items() if s == "built"]


def parallel_running(events):
    """(batch start, stage, [unit slugs]) of a parallel batch still building, else None.
    A Unit leaves the batch when it lands (SWARM_SOURCE_MERGED) or fails."""
    batch = None
    for ts, ev in events:
        e = ev.get("Event")
        if e == "SWARM_STARTED":
            batch = (ts, ev.get("Stage") or "code-generation",
                     [u.strip() for u in (ev.get("Unit names") or "").split(",") if u.strip()])
        elif batch and e in ("SWARM_SOURCE_MERGED", "SWARM_UNIT_FAILED") and ev.get("Unit name") in batch[2]:
            batch[2].remove(ev["Unit name"])
        elif e == "SWARM_COMPLETED":
            batch = None
    return batch if batch and batch[2] else None


def latest_output(ws, intent_dir, record_only=False):
    """The newest document or code file; for an earlier piece of work, the newest in its own record."""
    newest = None
    roots = [intent_dir] if record_only and intent_dir else [ws]
    for root in roots:
        for dirpath, dirnames, filenames in os.walk(root):
            dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS and not d.startswith(".")]
            top = rel(dirpath, ws).split("/")[0]
            if top in ("ideas", "tools"):
                continue
            for fn in filenames:
                ext = os.path.splitext(fn)[1].lower()
                if ext not in OUTPUT_EXT or fn in SKIP_FILES or fn.endswith("-questions.md"):
                    continue
                p = os.path.join(dirpath, fn)
                try:
                    m = os.path.getmtime(p)
                except OSError:
                    continue
                if newest is None or m > newest[0]:
                    newest = (m, p)
    if not newest:
        return None
    path = rel(newest[1], ws)
    ext = os.path.splitext(path)[1].lower()
    kind = "html" if ext in (".html", ".htm") else ("md" if ext == ".md" else "code")
    return {"path": path, "kind": kind,
            "updated": datetime.fromtimestamp(newest[0], timezone.utc).isoformat()}


CODE_EXT = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".css", ".html", ".json", ".sql", ".md"}
STAGE_BY_SLUG = {s[0]: s for s in STAGES}


BRIEF_PATH = re.compile(r"ideas/[\w./-]+?\.md")


def brief_files(ws, intent_dir):
    """The brief a piece of work was started from (named in its description), with the other notes
    beside it; the fixed question script stays out. The workshop brief when none is named."""
    desc = ""
    try:
        with open(os.path.join(intent_dir, "project-description.json"), encoding="utf-8") as fh:
            desc = json.dumps(json.load(fh))
    except (OSError, ValueError, TypeError):
        pass
    found = [os.path.join(ws, *p.split("/")) for p in BRIEF_PATH.findall(desc)]
    workshop = os.path.join(ws, "ideas", "table-order", "IDEA.md")
    found = [p for p in found if os.path.isfile(p)] or ([workshop] if os.path.isfile(workshop) else [])
    out = []
    for p in found:
        folder = os.path.dirname(p)
        for fn in [os.path.basename(p)] + sorted(f for f in os.listdir(folder) if f.endswith(".md")):
            q = os.path.join(folder, fn)
            if fn != "QUESTIONS.md" and os.path.isfile(q) and q not in out:
                out.append(q)
    return out


def list_files(ws, want=None):
    """Browse files: the current work's changes in every folder, then the project's documents by stage (all
    its work together, newest first, as in a project that runs /aidlc once), then the app's code."""
    found = find_intent(ws, want) if want else find_intent(ws)
    live_rec = find_intent(ws)
    live_name = live_rec[3] if live_rec else None
    intents = list_intents(ws)
    mine = next((x for x in intents if found and x["name"] == found[3]), None)
    out, added = [], set()

    # Current changes: every file this piece of work added, changed or deleted, in any folder, while it
    # is under way. Once it is finished its files are simply part of the stage folders and App code below,
    # and the next bug fix or feature gets its own Current changes. The project's first piece of work
    # builds it from nothing: every file is new, so the stage folders below already show them all.
    done = mine and STATE_FIELD("Status").search(read_state(os.path.join(mine["dir"], "aidlc-state.md")))
    if done and done.group(1).strip().lower().startswith("completed"):
        mine = None
    if mine and mine["name"] == intents[0]["name"]:
        mine = None
    if mine:
        try:
            ch = changes.piece_changes(ws, intents, mine, mine["name"] == live_name)
            files = ch["files"]
        except Exception as exc:  # no git, or git failed: the rest of the list still shows
            log(f"changes not read for {mine['name']}: {exc}")
            files = None
        if files is not None:
            added = {f["path"] for f in files if f["status"] == "A"}
            new = len(added)
            title = work_title(mine["name"], read_state(os.path.join(mine["dir"], "aidlc-state.md")))
            short = title if len(title) <= 48 else title[:47].rstrip(" .,:;") + "…"
            rec = rel(mine["dir"], ws) + "/"
            kb = "/".join(rec.split("/")[:3]) + "/codekb/"  # aidlc/spaces/<space>/codekb/

            # The same folders as the overall list: code and tests, then each stage's documents in run
            # order, then the code knowledge base. A record file is named from inside its stage folder.
            folders = {}
            for f in sorted(files, key=lambda f: f["path"]):
                p = f["path"]
                if p.startswith(rec):
                    parts = p[len(rec):].split("/")
                    i = next((k for k in range(len(parts) - 1, -1, -1) if parts[k] in STAGE_BY_SLUG), None)
                    stage = STAGE_BY_SLUG[parts[i]] if i is not None else None
                    key, ftitle, order = (stage[0], f"{stage[1]} {stage[2]}", 1 + STAGES.index(stage)) if stage \
                        else ("other", "Other documents", 900)
                    name = "/".join(parts[i + 1:]) if i is not None else "/".join(parts)
                elif p.startswith(kb):
                    key, ftitle, order, name = "codekb", "Code knowledge base", 950, p[len(kb):].split("/", 1)[-1]
                else:
                    key, ftitle, order, name = "code", "Code and tests", 0, p
                g = folders.setdefault(key, {"slug": "changes-" + key, "title": ftitle, "order": order, "star": False,
                                             "changes": True, "piece": mine["name"], "files": []})
                g["files"].append({"path": p, "name": name,
                                   "change": {k: f[k] for k in ("status", "plus", "minus", "committed")},
                                   "mtime": os.path.getmtime(os.path.join(ws, p)) if os.path.isfile(os.path.join(ws, p)) else 0})
            out.append({"slug": "changes", "title": f"Current changes · {short}", "tip": title, "star": False,
                        "changes": True, "open": True, "piece": mine["name"],
                        "count": f"{len(files)} files: {new} new, {len(files) - new} changed" if files else "0",
                        "note": None if files else "No files changed yet", "files": [],
                        "children": sorted(folders.values(), key=lambda g: g["order"])})

    # Documents by stage, every piece of work's together, newest first; each dated by its last change.
    stages = {}
    for x in intents:
        for key, g in doc_groups(ws, x["dir"]).items():
            s = stages.setdefault(key, {**g, "files": []})
            s["files"].extend(g["files"])
    for g in sorted(stages.values(), key=lambda g: g["order"]):
        g["files"].sort(key=lambda f: -f["mtime"])
        for f in g["files"]:
            f["tag"] = datetime.fromtimestamp(f["mtime"]).strftime("%d %b")
        out.append(g)

    code = []
    skip = SKIP_DIRS | {"aidlc", "ideas", "tools"}
    for dirpath, dirnames, filenames in os.walk(ws):
        dirnames[:] = sorted(d for d in dirnames if d not in skip and not d.startswith("."))
        for fn in sorted(filenames):
            if os.path.splitext(fn)[1].lower() in CODE_EXT and fn not in SKIP_FILES:
                p = os.path.join(dirpath, fn)
                r = rel(p, ws)
                code.append({"path": r, "name": r, "mtime": os.path.getmtime(p), "new": r in added})
                if len(code) >= 500:
                    break
    briefs = [p for p in brief_files(ws, found[1] if found else ws) if os.path.isfile(p)]
    if briefs:
        out.insert(0, {"slug": "brief", "title": "The brief", "order": -1, "star": False,
                       "files": [{"path": rel(p, ws), "name": os.path.basename(p), "mtime": os.path.getmtime(p)} for p in briefs]})
    if code:
        out.append({"slug": "app-code", "title": "App code", "order": 99, "star": False, "code": True, "files": code})
    return out


def doc_groups(ws, intent_dir):
    """One record's stage documents, grouped by stage: {stage slug: group}."""
    groups = {}
    if intent_dir:
        for dirpath, dirnames, filenames in os.walk(intent_dir):
            dirnames[:] = [d for d in dirnames if d not in ("audit", "archive") and not d.startswith(".")]
            parts = os.path.relpath(dirpath, intent_dir).split(os.sep)
            stage = next((STAGE_BY_SLUG[p] for p in reversed(parts) if p in STAGE_BY_SLUG), None)
            unit = next((p for p in parts if p not in STAGE_BY_SLUG and p not in
                         ("ideation", "inception", "construction", "operation", "reviews", ".")), None)
            for fn in sorted(filenames):
                if os.path.splitext(fn)[1].lower() not in (".md", ".html", ".htm") or fn == "aidlc-state.md":
                    continue
                p = os.path.join(dirpath, fn)
                key = stage[0] if stage else "other"
                g = groups.setdefault(key, {"slug": key, "title": f"{stage[1]} {stage[2]}" if stage else "Other documents",
                                            "order": STAGES.index(stage) if stage else 98, "star": bool(stage and stage[6]),
                                            "files": []})
                label = fn
                if "reviews" in parts:
                    label = "review: " + fn
                if unit and stage and stage[3] == 3:
                    label = f"{unit}: {label}"
                g["files"].append({"path": rel(p, ws), "name": label, "mtime": os.path.getmtime(p)})
    return groups


def describe(ev):
    e = ev.get("Event", "")
    d = ev.get("Details") or ev.get("Person Reply") or ""
    names = {
        "STAGE_STARTED": "Stage started",
        "STAGE_AWAITING_APPROVAL": "Gate open: waiting for the team's decision",
        "STAGE_REVISING": "Revising after a change request",
        "STAGE_COMPLETED": "Stage completed",
        "STAGE_SKIPPED": "Stage skipped",
        "GATE_APPROVED": "Gate approved",
        "GATE_REJECTED": "Changes requested",
        "QUESTION_ASKED": "AI asked a question",
        "QUESTION_SHOWN": "AI asked a question",
        "DECISION_RECORDED": "AI asked the team",
        "QUESTION_ANSWERED": "Team answered",
        "QUESTION_REPLIED": "Team replied",
        "REVIEW_REQUESTED": "Review started",
        "REVIEW_COMPLETED": "Review finished",
        "ARTIFACT_CREATED": "File written",
        "ARTIFACT_UPDATED": "File updated",
        "SUBAGENT_DISPATCHED": "Specialist agent started",
        "SUBAGENT_COMPLETED": "Specialist agent finished",
        "UNIT_STARTED": "Unit started",
        "UNIT_COMPLETED": "Unit completed",
        "PLAN_APPROVAL_RECORDED": "Code plan approved",
        "WORKFLOW_COMPLETED": "Workflow completed",
        "SUMMARY_CONFIRMATION_RECORDED": "Summary confirmed",
        "DECISION_RECORDED": "Decision recorded",
    }
    if e in ("HUMAN_TURN", "NOTE") or e.startswith(("SENSOR", "GUARD", "HOOK", "STATE_")):
        return None
    text = names.get(e) or e.replace("_", " ").capitalize()
    extra = ev.get("Artifact") or ev.get("Path") or ev.get("File") or ev.get("Reviewer") \
        or ev.get("Agent") if e.startswith(("ARTIFACT", "REVIEW", "SUBAGENT")) else d
    return text, (extra or "")[:140]


QUESTION_HEAD = re.compile(r"^## Q(\d+)\.", re.M)
ANSWER_TAG = re.compile(r"^\[Answer\]:[ \t]*(\S.*)?$", re.M)
PHASE_DIRS = ["initialization", "ideation", "inception", "construction", "operation"]


def stage_questions(intent_dir, slug, phase):
    """(asked, answered) from the stage's questions file: one per '## Q<n>.' heading,
    answered when its [Answer]: tag is filled. A per-Unit stage keeps one file per Unit
    (<phase>/<unit>/<stage>/), and those are added up. None when no file exists."""
    if not intent_dir:
        return None
    name = f"{slug}-questions.md"
    paths = glob.glob(os.path.join(glob.escape(os.path.join(intent_dir, PHASE_DIRS[phase])), slug, name)) + \
        glob.glob(os.path.join(glob.escape(os.path.join(intent_dir, PHASE_DIRS[phase])), "*", slug, name))
    if not paths:
        return None
    asked = answered = 0
    for path in paths:
        try:
            with open(path, encoding="utf-8", errors="replace") as fh:
                text = fh.read()
        except OSError:
            continue
        heads = list(QUESTION_HEAD.finditer(text))
        asked += len(heads)
        for i, h in enumerate(heads):
            body = text[h.end():heads[i + 1].start() if i + 1 < len(heads) else len(text)]
            tag = ANSWER_TAG.search(body)
            if tag and tag.group(1):
                answered += 1
    return asked, answered


def _load_json(path):
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh), os.path.getmtime(path)
    except (OSError, ValueError):
        return None, None


def read_tests(ws, intent_dir=None):
    """Latest test run and coverage, from any stack (see reports.py): JUnit XML, then the Jest/Vitest
    and Playwright JSON files, then what AI-DLC recorded; Cobertura, JaCoCo, lcov or Istanbul coverage;
    the coverage floor from settings or the Testing Posture. Missing reports mean "not run yet"."""
    return reports.read_tests(ws, intent_dir, {"testReports": dashboard_setting(ws, "testReports", None),
                                               "coverageFloor": dashboard_setting(ws, "coverageFloor", None)})


def is_work_event(e):
    """An event that only happens while the workflow runs: stages, gates, answers and files.
    Chat (HUMAN_TURN), sensors, subagent notices and compaction can happen while paused, so they don't count."""
    return bool(e) and (e.startswith(("STAGE_", "GATE_", "ARTIFACT_", "PHASE_", "UNIT_", "BOLT_"))
                        or e in ("QUESTION_ANSWERED", "DECISION_RECORDED"))


PARK_EVENTS = ("WORKFLOW_PARKED", "RUN_PARKED")
UNPARK_EVENTS = ("WORKFLOW_UNPARKED", "RUN_UNPARKED")


def pause_windows(events, now):
    """(start, end) of each run pause: a park (WORKFLOW_PARKED) to the next unpark, or now if still
    paused. A resume that wrote no unpark still ends the pause at the first work event after it. Every
    clock (run, stages, Bolt timers, cycle times) leaves these out, so a pause freezes all running ones
    at once and the resume restarts exactly those; a Bolt's own pause (UNIT_PAUSED) is separate."""
    wins, start = [], None
    for ts, ev in events:
        e = ev.get("Event")
        if e in PARK_EVENTS and start is None:
            start = ts
        elif start is not None and (e in UNPARK_EVENTS or is_work_event(e)):
            wins.append((start, ts))
            start = None
    if start is not None:
        wins.append((start, now))
    return wins, start is not None


# A follow-up piece of work (v2 onwards) has no workshop day, so its clocks count the hours worked
# only: a stretch of more than IDLE_MIN minutes with no AI-DLC activity (a night, a long break) is
# left out like a pause. The first piece of work (v1, the workshop day) keeps its clocks as they were.
IDLE_MIN = 60


def idle_windows(events, now=None):
    """(start, end) of each gap of more than IDLE_MIN minutes between AI-DLC events, and, for live
    work, from the last event to `now` once that is longer than IDLE_MIN."""
    limit = IDLE_MIN * 60
    times = [ts for ts, _ in events]
    wins = [(a, b) for a, b in zip(times, times[1:]) if (b - a).total_seconds() > limit]
    if now is not None and times and (now - times[-1]).total_seconds() > limit:
        wins.append((times[-1], now))
    return wins


def merge_windows(wins):
    """Overlapping or touching windows joined, so no second is left out twice."""
    out = []
    for s, e in sorted(wins):
        if out and s <= out[-1][1]:
            out[-1] = (out[-1][0], max(out[-1][1], e))
        else:
            out.append((s, e))
    return out


# A pass through a stage: from the stage starting (or being jumped to, or reopened after Request
# Changes) to how it ended. Its time is elapsed time with manual pauses and idle gaps left out.
PASS_END = {"GATE_APPROVED": "approved", "STAGE_COMPLETED": "approved", "GATE_REJECTED": "sent back",
            "STAGE_SKIPPED": "skipped"}


def stage_passes(slug, events, clock, pauses, status):
    """Every pass of one stage, oldest first: start, end (None while running), outcome, activeSec."""
    out, start = [], None
    for ts, ev in events:
        e, st = ev.get("Event"), ev.get("Stage")
        if start is None:
            if (st == slug and e in ("STAGE_STARTED", "STAGE_REVISING")) or \
                    (e == "STAGE_JUMPED" and ev.get("Target") == slug):
                start = ts
            continue
        outcome = None
        if st == slug and e in PASS_END:
            outcome = PASS_END[e]
        elif e == "STAGE_JUMPED" and ev.get("Source") == slug and ev.get("Target") != slug:
            outcome = "jumped away"
        if outcome:
            out.append((start, ts, outcome))
            start = None
    if start is None and not out and status not in ("pending", "skipped"):
        # A stage with no start row (an older record): from its first event.
        first = next((ts for ts, ev in events if ev.get("Stage") == slug), None)
        start = first
    if start is not None:
        if status in ("done", "skipped"):
            # Finished with no closing row: ends at the stage's last event.
            last = max((ts for ts, ev in events if ev.get("Stage") == slug and ts >= start), default=start)
            out.append((start, last, "approved" if status == "done" else "skipped"))
        else:
            out.append((start, None, "running"))
    passes = []
    for i, (s, e, outcome) in enumerate(out, 1):
        end = e or clock
        sec = max(0.0, (end - s).total_seconds() - paused_sec(pauses, s, end))
        passes.append({"n": i, "start": s.isoformat(), "end": e.isoformat() if e else None,
                       "outcome": outcome, "activeSec": round(sec)})
    return passes


SETTINGS_FILE = os.path.join("aidlc-dashboard", "settings.json")


def project_skipped(ws):
    """Stages the team skips for the whole project, from aidlc-dashboard/settings.json
    ("skippedForProject": stage slugs or names, any case). Missing or unreadable: none."""
    path = os.path.join(ws, SETTINGS_FILE)
    if not os.path.exists(path):
        # First run in a project: create the settings file with nothing skipped, for the team to fill in.
        try:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as fh:
                json.dump({"about": "Dashboard settings for this project, shared through git. "
                                    "skippedForProject: AI-DLC stages the team has decided to skip for the whole "
                                    "project (stage slugs or names). They show with a lock as \"skipped for this "
                                    "project\" in every piece of work. Every other stage is enabled by default.",
                           "skippedForProject": []}, fh, indent=2)
                fh.write("\n")
        except OSError:
            pass
        return set()
    try:
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
    except (OSError, ValueError):
        return set()
    return {str(x).strip().lower() for x in data.get("skippedForProject") or [] if str(x).strip()}


def dashboard_setting(ws, key, default):
    """One value from aidlc-dashboard/settings.json, or the default."""
    try:
        with open(os.path.join(ws, SETTINGS_FILE), encoding="utf-8") as fh:
            return json.load(fh).get(key, default)
    except (OSError, ValueError, AttributeError):
        return default


MASTER_HERE = {"at": 0.0, "url": None}


def master_here(ws):
    """The master dashboard's address when one runs on this laptop (the facilitator's), for the page's
    My dashboard | All teams switch; looked for every 20 seconds."""
    if time.time() - MASTER_HERE["at"] > 20:
        m = dashboard_setting(ws, "master", None)
        port = int((m or {}).get("port") or 8800) if isinstance(m, dict) else 8800
        with socket.socket() as s:
            s.settimeout(0.3)
            up = s.connect_ex(("127.0.0.1", port)) == 0
        MASTER_HERE.update(at=time.time(), url=f"http://127.0.0.1:{port}/" if up else None)
    return MASTER_HERE["url"]


def workshop_targets(ws):
    """The workshop's target times in minutes, from "workshopTargets" in aidlc-dashboard/settings.json:
    one fixed plan, the same on every team's machine, never read from what the AI wrote (bolt-plan.md
    or the audit), so every team sees the same target for the same stage. None: elapsed time only."""
    t = dashboard_setting(ws, "workshopTargets", None)
    return t if isinstance(t, dict) else None


def stage_target(targets, slug):
    """A stage's workshop target; none for the per-Unit stages, whose targets are per Bolt."""
    box = ((targets or {}).get("stages") or {}).get(slug) if slug not in PER_UNIT else None
    return box if isinstance(box, (int, float)) else None


def bolt_target(targets, units, stage, bolts):
    """The target of the Bolt(s) building `units` in a per-Unit stage: Functional Design has one
    target per Bolt; Code Generation the Bolt's own, by Bolt number, taken from the Unit (u1-… is
    Bolt 1), else from the plan's row. Bolts built in parallel share the longest."""
    if not targets:
        return None
    if stage == "functional-design":
        box = targets.get("functionalDesignPerBolt")
        return box if isinstance(box, (int, float)) else None
    per_bolt = targets.get("bolts") or {}
    boxes = []
    for u in units:
        m = NUMBERED_UNIT.match(u or "")
        n = int(m.group(1)) if m else next((x["n"] for x in bolts if x["unit"] == u), None)
        box = per_bolt.get(str(n))
        if isinstance(box, (int, float)):
            boxes.append(box)
    return max(boxes) if boxes else None


# Logged times: one file per person, aidlc-dashboard/stage-times/<git name>.json, each written only by
# that person's dashboard, so committing them never clashes in git. The first, single file
# (aidlc-dashboard/stage-times.json) is still read, never written again.
TIMES_FILE = os.path.join("aidlc-dashboard", "stage-times.json")
TIMES_DIR = os.path.join("aidlc-dashboard", "stage-times")
TIMES_LOCK = threading.Lock()
_ME = {}


def my_times_file(ws):
    """This machine's own log file, named after git's user.name (else the login name)."""
    if ws not in _ME:
        import getpass
        import subprocess
        r = subprocess.run(["git", "-C", ws, "config", "user.name"], capture_output=True, text=True, encoding="utf-8", errors="replace")
        name = (r.stdout.strip() if r.returncode == 0 else "") or getpass.getuser()
        slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "me"
        _ME[ws] = os.path.join(ws, TIMES_DIR, slug + ".json")
    return _ME[ws]


def time_key(x):
    return (x.get("work"), x.get("stage"), x.get("unit"), x.get("start"))


def all_time_entries(ws):
    """Every logged entry from every person's file and the old single file, each once."""
    paths = [os.path.join(ws, TIMES_FILE)] + sorted(glob.glob(os.path.join(glob.escape(os.path.join(ws, TIMES_DIR)), "*.json")))
    out, seen = [], set()
    for p in paths:
        try:
            with open(p, encoding="utf-8") as fh:
                entries = json.load(fh).get("entries", [])
        except (OSError, ValueError, AttributeError):
            continue
        for x in entries:
            k = time_key(x)
            if k not in seen:
                seen.add(k)
                out.append(x)
    return out


def log_stage_times(ws, intent_name, stages):
    """Log each finished stage pass once (see append_times)."""
    if not intent_name:
        return
    append_times(ws, [{"work": intent_name, "stage": s["slug"], "stageName": s["name"], "unit": None,
                       "bolt": None, "pass": p["n"], "start": p["start"], "end": p["end"],
                       "minutes": round(p["activeSec"] / 60, 1), "outcome": p["outcome"]}
                      for s in stages for p in s.get("passes") or [] if p["end"]])


STATE_PROJECT = re.compile(r"^- \*\*Project\*\*:\s*(.*)$", re.M)
STATE_FIELD = lambda k: re.compile(r"^- \*\*" + re.escape(k) + r"\*\*:\s*(.*)$", re.M)


def work_title(name, state):
    """A piece of work's readable title: its project line, else its record name without the date."""
    m = STATE_PROJECT.search(state)
    title = (m.group(1).strip() if m else "") or re.sub(r"^\d{6}-", "", name).replace("-", " ")
    return title[:1].upper() + title[1:] if title else name


def logged_minutes(ws):
    """Minutes logged per piece of work, from everyone's log files (finished stage passes)."""
    out = {}
    for x in all_time_entries(ws):
        if x.get("unit") is None:  # stage passes only: Unit runs are inside them
            out[x.get("work")] = out.get(x.get("work"), 0) + (x.get("minutes") or 0)
    return out


def list_works(ws):
    """Every piece of work for the board: title, status (open, waiting, paused, done), current stage,
    when it started, its last activity and its logged time."""
    mins = logged_minutes(ws)
    names = {s[0]: s[2] for s in STAGES}
    out = []
    for x in list_intents(ws):
        state = read_state(os.path.join(x["dir"], "aidlc-state.md"))
        get = lambda k: (STATE_FIELD(k).search(state) or [None, ""])[1].strip()
        stage = get("Current Stage")
        box = next((b for b, slug, _ in STAGE_LINE.findall(state) if slug == stage), " ")
        if get("Status").lower().startswith("completed"):
            status = "done"
        elif get("Parked"):
            status = "paused"
        elif BOX.get(box) == "gate":
            status = "waiting"
        else:
            status = "open"
        shards = glob.glob(os.path.join(glob.escape(x["dir"]), "audit", "*.md"))
        last = max((os.path.getmtime(p) for p in shards), default=None)
        out.append({"name": x["name"], "title": work_title(x["name"], state), "live": x["live"],
                    "status": status, "stage": names.get(stage, stage), "scope": get("Scope"),
                    "started": x["start"].isoformat() if x["start"] else None,
                    "lastActivity": datetime.fromtimestamp(last, timezone.utc).isoformat() if last else None,
                    "loggedMin": round(mins.get(x["name"], 0), 1)})
    return out


def project_totals(parts):
    """The Delivery boxes for the whole project: each piece of work's figures, [(label, delivery)] in
    order, added up. Lines of code are the project's now (the last piece's count). Averages are worked
    out again over every finished Bolt and story."""
    tally = lambda k: {f: sum(d[k][f] for _, d in parts) for f in ("total", "done", "running", "todo")}
    rows = [r for _, d in parts for r in d["rows"]]
    done_bolts = [r["cycleMin"] for r in rows if r["cycleDone"]]
    done_rows = [r for r in rows if r["cycleDone"] and r["stories"]]
    stories = [{**c, "id": f"{label} {c['id']}"} for label, d in parts for c in d["storyCycle"]["stories"]]
    kept = sum(d["aiAcceptance"]["kept"] for _, d in parts)
    written = sum(d["aiAcceptance"]["written"] for _, d in parts)
    return {
        "labels": [label for label, _ in parts],
        "stories": tally("stories"), "units": tally("units"), "bolts": tally("bolts"),
        "lines": {**parts[-1][1]["lines"], "fromBolts": sum(d["lines"].get("fromBolts", 0) for _, d in parts)},
        "issues": {f: sum(d["issues"][f] for _, d in parts) for f in ("found", "fixed")},
        "review": {f: sum(d["review"][f] for _, d in parts) for f in ("found", "major")},
        "boltCycle": {"avg": round(sum(done_bolts) / len(done_bolts), 1) if done_bolts else None, "done": len(done_bolts),
                      "running": next((r["cycleMin"] for r in rows if r["status"] == "running" and r["cycleMin"] is not None), None)},
        "storyCycle": {"avg": round(sum(c["min"] for c in stories) / len(stories), 1) if stories else None,
                       "done": len(stories), "stories": stories},
        "perStory": {"avg": round(sum(r["cycleMin"] for r in done_rows) / sum(r["stories"] for r in done_rows), 1)
                     if done_rows else None, "bolts": len(done_rows)},
        "aiAcceptance": {"pct": round(100 * kept / written, 1) if written else None, "kept": kept, "written": written,
                         "bolts": sum(d["aiAcceptance"]["bolts"] for _, d in parts),
                         "unmeasured": [f"{label} {u}" for label, d in parts for u in d["aiAcceptance"]["unmeasured"]]},
        "rows": rows,
    }


def verify_delivery(ws, dl):
    """The Delivery self-check: every Bolt, Unit and bug row added up must give the boxes, and the test
    counts must match the test history and, after a full run, the latest test reports. Returns
    {"ok", "problems": [plain sentences], "checked": how many checks ran, "at"}. The setting
    verifyDelivery: false turns it off."""
    problems, checked = [], 0

    def expect(name, got, want):
        nonlocal checked
        checked += 1
        if got != want:
            problems.append(f"{name}: the dashboard shows {got}, but it should be {want}")

    rows = [r for e in dl.get("earlier", []) for r in e["rows"]] + dl.get("rows", [])
    work = dl.get("work", [])
    p = dl.get("project") or dl
    hist = TRACKER.view() if TRACKER else {"tests": {}, "issues": []}
    live = current_tests(hist)
    _, claimed = WORK_TESTS["value"]
    prefixes = {r["label"].lower() for r in rows}
    for kind, key in (("unit", "unitTests"), ("e2e", "e2eTests")):
        # Tests whose file is in the project now (not one left in a parallel Bolt's old worktree).
        mine = {k: v for k, v in live.items() if v["kind"] == kind and (v.get("unit") in prefixes or k in claimed)
                and os.path.exists(os.path.join(ws, k.split(" > ", 1)[0]))}
        ran = sum(r[key]["ran"] for r in rows) + sum((w.get(key) or {}).get("ran", 0) for w in work)
        passed = sum(r[key]["passed"] for r in rows) + sum((w.get(key) or {}).get("passed", 0) for w in work)
        word = "Unit tests" if kind == "unit" else "Browser tests"
        expect(f"{word} run, all Bolts and bugs added up", ran, len(mine))
        expect(f"{word} passing, all Bolts and bugs added up", passed, sum(1 for v in mine.values() if v["status"] == "passed"))
        for r in rows:
            t = r[key]
            checked += 1
            if not t["passed"] <= t["ran"] <= t["added"]:
                problems.append(f"{word} on Bolt {r['n']}: passing {t['passed']}, run {t['ran']}, added {t['added']} (each should be at most the next)")
        # After a full run (no test skipped, every test file in it), the report itself must agree.
        report, _ = (None, None)
        try:
            with open(os.path.join(ws, "test-results", "unit.json" if kind == "unit" else "e2e.json"), encoding="utf-8") as fh:
                report = json.load(fh)
        except (OSError, ValueError):
            pass
        files = {k.split(" > ", 1)[0] for k in mine}
        if kind == "unit" and report and not report.get("numPendingTests") and not report.get("numTodoTests") \
                and len(report.get("testResults") or []) >= len(files):
            expect("Unit tests run, against the latest full report (test-results/unit.json)", ran, report.get("numTotalTests"))
        if kind == "e2e" and report and not (report.get("stats") or {}).get("skipped"):
            s = report.get("stats") or {}
            total = s.get("expected", 0) + s.get("unexpected", 0) + s.get("flaky", 0)
            if total >= len(mine):
                expect("Browser tests run, against the latest full report (test-results/e2e.json)", ran, total)
    if "bolts" not in p:
        # No piece of work has reached the Delivery boxes yet (a new project): only the tests can be checked.
        return {"ok": not problems, "problems": problems, "checked": checked, "at": datetime.now(timezone.utc).isoformat()}
    expect("Bolts box", p["bolts"]["total"], len(rows))
    expect("Bolts done", p["bolts"]["done"], sum(1 for r in rows if r["status"] == "done"))
    for box in ("stories", "units", "bolts"):
        t = p[box]
        expect(f"{box.capitalize()} box: done + in progress + to do", t["done"] + t["running"] + t["todo"], t["total"])
    expect("Issues found by tests in the boxes, all Bolts added up", p["issues"]["found"], sum(r["issues"]["found"] for r in rows))
    expect("Review findings in the boxes, all Bolts added up", p["review"]["found"], sum(r["issues"]["review"] for r in rows))
    expect("Bugs box, one per bug fix", sum(1 for w in work if w.get("bug")),
           sum(1 for x in list_works(ws) if x["scope"] in BUG_PLANS))
    # Lines: the Bolts' lines and the bug fixes' are each counted once, so together they are never more
    # than Lines of code (the rest is code no piece of work owns, such as hand edits).
    # Every row counts, measured or not, so the grid's lines never add up past the box.
    lines = p.get("lines") or {}
    if lines.get("total") is not None:
        owned = sum(r.get("lines") or 0 for r in rows) + sum(w.get("lines") or 0 for w in work)
        checked += 1
        if owned > lines["total"]:
            problems.append(f"Lines: the Bolts' lines and the bug fixes' add up to {owned}, more than Lines of code ({lines['total']})")
    # AI lines accepted: kept within written, and written never under the Bolts' lines still in the code.
    # Lines from git (some Bolts were built before the dashboard was there) are not the measured Bolts' own.
    acc = p.get("aiAcceptance") or {}
    if acc.get("written"):
        checked += 1
        bolt_lines = acc["kept"] if lines.get("fromGit") else lines.get("fromBolts", acc["kept"])
        if not acc["kept"] <= bolt_lines <= acc["written"]:
            problems.append(f"AI lines accepted: kept {acc['kept']}, Bolt lines in the code {lines.get('fromBolts')}, "
                            f"written {acc['written']} (each should be at most the next)")
    return {"ok": not problems, "problems": problems, "checked": checked, "at": datetime.now(timezone.utc).isoformat()}


def check_finished(dl, intent_name):
    """Keep a self-check for every Bolt and every bug fix or other work that has finished, made the first
    time the dashboard sees it finished, and return the latest one kept."""
    if TRACKER is None or "check" not in dl:
        return None
    finished = [(f"bolt:{e['name']}:{r['n']}", f"Bolt {r['n']}") for e in dl.get("earlier", []) for r in e["rows"] if r["status"] == "done"]
    finished += [(f"bolt:{intent_name}:{r['n']}", f"Bolt {r['n']}") for r in dl.get("rows", []) if r["status"] == "done"]
    finished += [(f"work:{w['name']}", w.get("bug") or w["label"]) for w in dl.get("work", []) if w["status"] == "done"]
    for item, label in finished:
        TRACKER.record_check(item, {**dl["check"], "item": label})
    kept = TRACKER.view().get("checks", {})
    # The work this dashboard follows, when it has finished (its last Bolt, or the bug fix itself);
    # else the latest kept, the later item winning a tie (checks made together after a reset).
    live = next((kept.get(f"work:{w['name']}") for w in dl.get("work", []) if w.get("live") and w["status"] == "done"), None)
    mine = [kept.get(f"bolt:{intent_name}:{r['n']}") for r in dl.get("rows", []) if r["status"] == "done"]
    order = {item: i for i, (item, _) in enumerate(finished)}
    latest = max(kept.items(), key=lambda kv: (kv[1]["at"], order.get(kv[0], -1)), default=(None, None))[1]
    return live or next((c for c in reversed(mine) if c), None) or latest


WORK_STATUS = {"done": "done", "paused": "paused", "waiting": "signoff", "open": "running"}


def work_rows(ws, intents, live_name, live_sec, wtests=None):
    """Pieces of work with no Bolts (a bugfix, express or refactor plan makes none), for their own rows in
    the Bolt table: label, title, plan, status, current stage and time. The live one's time is its run
    time so far (pauses and idle gaps left out); an earlier one's is its logged stage time."""
    plain = {x["name"]: x for x in intents if not bolt_map(x["dir"])}
    if not plain:
        return []
    archived = set()
    for x in plain.values():
        archived |= archived_intents(os.path.dirname(x["dir"]))
    out, seq = [], 0
    for w in list_works(ws):
        x = plain.get(w["name"])
        if not x:
            continue
        live = w["name"] == live_name
        status = "closed" if w["name"] in archived else WORK_STATUS.get(w["status"], "running")
        if not live and status == "running":
            status = "paused"  # open, but not the work this dashboard follows
        # A bug fix's number: the one its title starts with ("B1: ..."), else the next in start order.
        number, title = None, w["title"]
        if w["scope"] in BUG_PLANS:
            seq += 1
            m = BUG_NUMBER.match(title)
            number, title = (m.group(1).upper(), title[m.end():]) if m else (f"B{seq}", title)
            title = title[:1].upper() + title[1:]
        t = (wtests or {}).get(w["name"])
        out.append({"label": x["label"], "name": w["name"], "title": title, "scope": w["scope"], "bug": number,
                    "status": status, "stage": w["stage"], "live": live,
                    "activeSec": live_sec if live else round(w["loggedMin"] * 60),
                    # The tests this work added and how they ran, and the code lines it added (None: not read).
                    "unitTests": t["unit"] if t else None, "e2eTests": t["e2e"] if t else None,
                    "issues": t["issues"] if t else None, "lines": t["lines"] if t else None})
    return out


WORK_TESTS = {"at": 0.0, "key": None, "value": ({}, frozenset())}
WORK_TESTS_LOCK = threading.Lock()


def work_tests(ws, intents, live_name, from_git=None):
    """({record name: its tests, issues and lines}, the test ids they claim) for every piece of work with
    no Bolts: the tests it added (see changes.piece_tests) and the code lines it added. Worked out
    again at most every 10 seconds, or when the test history or the pieces of work change.
    from_git: git_lines' figures, when every piece's lines come from git."""
    if TRACKER is None:
        return {}, frozenset()
    hist = TRACKER.view()
    key = (tuple(x["name"] for x in intents), live_name, json.dumps(hist.get("seen"), sort_keys=True),
           json.dumps(from_git, sort_keys=True))
    with WORK_TESTS_LOCK:
        if WORK_TESTS["key"] == key and time.time() - WORK_TESTS["at"] < 10:
            return WORK_TESTS["value"]
    out, claimed, owner = {}, set(), {}
    for x in intents:
        if bolt_map(x["dir"]):
            continue
        try:
            live = x["name"] == live_name
            t = changes.piece_tests(ws, intents, x, live, hist)
            files = changes.piece_changes(ws, intents, x, live)["files"]
        except Exception as exc:  # no git, or git failed: the row shows without numbers
            log(f"tests not read for {x['name']}: {exc}")
            continue
        # A code file it changed is its own for the line count; a later bug fix to the same file takes it.
        for f in files:
            if f["status"] != "D" and is_code(f["path"]) and os.path.isfile(os.path.join(ws, f["path"])):
                owner[f["path"]] = x["name"]
        claimed |= t["ids"]
        out[x["name"]] = t
    # Its lines: the code in its files that no Bolt wrote, counted as the Bolts' lines are, so the
    # Bolts' lines and the bug fixes' add up to Lines of code.
    outside = outside_bolt_lines(ws, hist.get("accept", {}), owner) if owner and from_git is None else {}
    for name, t in out.items():
        t["lines"] = (from_git.get(name, {}).get("") if from_git is not None
                      else sum(n for f, n in outside.items() if owner.get(f) == name))
    value = (out, frozenset(claimed))
    with WORK_TESTS_LOCK:
        WORK_TESTS.update(at=time.time(), key=key, value=value)
    return value


BUG_PLANS = {"bugfix", "security-patch"}
BUG_NUMBER = re.compile(r"^\s*(B\d+)\s*[:.\-–—]\s*", re.I)
FEATURE_NUMBER = re.compile(r"^\s*(N\d+)\b\s*[:.\-–—]?\s*", re.I)
PIECE_TOKENS = {}  # record dir -> (its audit files' mtimes and end, its token totals)


def ended_tokens(ws, x, until):
    """A piece of work's own tokens: from its first event to its last, or to the next piece's start
    when that comes first, its own sessions only, pauses and idle gaps left out. Worked out again
    only when its audit trail changes."""
    shards = glob.glob(os.path.join(glob.escape(x["dir"]), "audit", "*.md"))
    sig = (tuple(sorted((p, os.path.getmtime(p)) for p in shards)), until)
    hit = PIECE_TOKENS.get(x["dir"])
    if hit and hit[0] == sig:
        return hit[1]
    events = parse_events(x["dir"])
    total = None
    if events:
        end = min(events[-1][0], until) if until else events[-1][0]
        pauses, _ = pause_windows(events, end)
        pauses = merge_windows(pauses + idle_windows(events, None))
        usage = run_tokens(ws, events[0][0], end, [], pauses, run_sessions(ev for _, ev in events))
        total = (usage or {}).get("total")
    PIECE_TOKENS[x["dir"]] = (sig, total)
    return total


def piece_tokens(ws, intents, shown, shown_total):
    """Each feature's and bug fix's own token count, newest first, for the list under the main counter:
    every new piece of work starts again from zero. The live piece on screen takes the main view's own
    figure; the others theirs as they ended. Returns (pieces, the project's total: their sum)."""
    works = {w["name"]: w for w in list_works(ws)}
    closed = set()  # a closed (archived) piece is finished too
    for x in intents:
        closed |= archived_intents(os.path.dirname(x["dir"]))
    out, seq, total = [], 0, {}
    for i, x in enumerate(intents):
        w = works.get(x["name"], {})
        title, bug = w.get("title") or x["name"], w.get("scope") in BUG_PLANS
        seq += bug
        m = (BUG_NUMBER if bug else FEATURE_NUMBER).match(title)
        tag = m.group(1).upper() if m else (f"B{seq}" if bug else x["label"])
        name = (title[m.end():] if m else title).split(": ")[0].strip()
        name = name[:1].upper() + name[1:]
        if x["live"] and x["name"] == shown:
            t = shown_total
        else:
            nxt = intents[i + 1]["start"] if i + 1 < len(intents) and not x["live"] else None
            t = ended_tokens(ws, x, nxt)
        if t:
            _add_tokens(total, t)
        out.append({"tag": tag, "title": name[:70], "kind": "bug" if bug else "feature", "first": i == 0,
                    "live": x["live"], "shown": x["name"] == shown, "done": w.get("status") == "done" or x["name"] in closed,
                    "tokens": t})
    return out[::-1], (total or None)


def _add_tokens(acc, part):
    for k, v in part.items():
        acc[k] = acc.get(k, 0) + v


def backfill_logs(ws):
    """Log the finished passes of every piece of work once at start-up, not only those opened."""
    for x in list_intents(ws):
        try:
            snapshot(ws, x["name"])
        except Exception as exc:  # one broken record never stops the others
            log(f"could not log {x['name']}: {exc}")


BOLT_PLAN_ROW = re.compile(r"^\|\s*(\d+)\s*\|\s*([^|]+?)\s*\|([^|]*)\|", re.M)
UNIT_SLUG = re.compile(r"`([a-z0-9][a-z0-9._-]*)`")


def bolt_map(intent_dir):
    """Bolts in build order from bolt-plan.md: n, name and every Unit its third column names
    (`slug`). A Bolt may build several Units, and a Unit may be built over several Bolts. With no
    Delivery Planning, each Unit is one Bolt of its own (delivery.bolt_plan)."""
    path = os.path.join(intent_dir, "inception", "delivery-planning", "bolt-plan.md") if intent_dir else ""
    try:
        with open(path, encoding="utf-8") as fh:
            text = fh.read()
    except OSError:
        return [{"n": b["n"], "name": b["name"], "units": [b["unit"]]} for b in bolt_plan(intent_dir)] if intent_dir else []
    out, seen = [], set()
    for n, name, col in BOLT_PLAN_ROW.findall(text):
        units = UNIT_SLUG.findall(col)
        if units and int(n) not in seen:
            seen.add(int(n))
            out.append({"n": int(n), "name": name.strip(), "units": units})
    return out


def unit_runs(events, clock, pauses):
    """Every run of a Unit through a stage, oldest first: UNIT_STARTED to UNIT_COMPLETED, with its
    own pauses (UNIT_PAUSED to UNIT_RESUMED), manual pauses and idle gaps left out."""
    open_, out = {}, []
    for ts, ev in events:
        e, unit, stage = ev.get("Event"), ev.get("Unit"), ev.get("Stage")
        if not unit or not stage or not e or not e.startswith("UNIT_"):
            continue
        key = (stage, unit)
        r = open_.get(key)
        if e in ("UNIT_STARTED", "UNIT_RESUMED") and r is None:
            open_[key] = {"stage": stage, "unit": unit, "start": ts, "own": [], "pausedAt": None}
        elif e == "UNIT_PAUSED" and r and r["pausedAt"] is None:
            r["pausedAt"] = ts
        elif e == "UNIT_RESUMED" and r and r["pausedAt"]:
            r["own"].append((r["pausedAt"], ts))
            r["pausedAt"] = None
        elif e == "UNIT_COMPLETED" and r:
            if r["pausedAt"]:
                r["own"].append((r["pausedAt"], ts))
            out.append({**r, "end": ts, "outcome": "completed"})
            del open_[key]
    for r in open_.values():
        own = r["own"] + ([(r["pausedAt"], clock)] if r["pausedAt"] else [])
        out.append({**r, "own": own, "end": None, "outcome": "paused" if r["pausedAt"] else "running"})
    out.sort(key=lambda r: r["start"])
    stage_starts = [(ts, ev.get("Stage")) for ts, ev in events if ev.get("Event") == "STAGE_STARTED"]
    for r in out:
        if r["end"] and (r["end"] - r["start"]).total_seconds() <= 5:
            # Marked started only as it completed (as N5's U8 was): the run began at its stage's start,
            # or at the previous Unit's completion there, the same rule as the Bolt's cycle time.
            r["start"] = max([ts for ts, s in stage_starts if s == r["stage"] and ts <= r["start"]]
                             + [x["end"] for x in out if x is not r and x["stage"] == r["stage"]
                                and x["end"] and x["end"] <= r["start"]], default=r["start"])
    for r in out:
        end = r["end"] or clock
        gaps = merge_windows(list(pauses) + r["own"])
        r["activeSec"] = round(max(0.0, (end - r["start"]).total_seconds() - paused_sec(gaps, r["start"], end)))
    return out


def units_and_bolts(intent_dir, events, clock, pauses):
    """Unit runs matched to Bolts: a Unit's Nth run of a stage belongs to the Nth Bolt that lists the
    Unit; a run no Bolt lists is Unplanned. A Bolt's time runs from its first Unit run's start to its
    last one's finish, in real time (overlapping work counted once), pauses and idle gaps left out."""
    bolts = bolt_map(intent_dir)
    runs = unit_runs(events, clock, pauses)
    names = {s[0]: s[2] for s in STAGES}
    count = {}
    for r in runs:
        k = (r["stage"], r["unit"])
        i = count.get(k, 0)
        count[k] = i + 1
        listing = [b["n"] for b in bolts if r["unit"] in b["units"]]
        r["bolt"] = listing[i] if i < len(listing) else None
    out = []
    for b in bolts:
        mine = [r for r in runs if r["bolt"] == b["n"]]
        built = {r["unit"] for r in mine if r["stage"] == "code-generation" and r["outcome"] == "completed"}
        if not mine:
            status = "not started"
        elif set(b["units"]) <= built and all(r["end"] for r in mine):
            status = "done"
        else:
            status = "running"
        start = min((r["start"] for r in mine), default=None)
        end = max((r["end"] for r in mine), default=None) if status == "done" else None
        sec = None
        if start:
            stop = end or clock
            sec = round(max(0.0, (stop - start).total_seconds() - paused_sec(pauses, start, stop)))
        out.append({"n": b["n"], "name": b["name"], "units": b["units"], "status": status,
                    "start": start.isoformat() if start else None, "end": end.isoformat() if end else None,
                    "activeSec": sec, "runs": [run_view(r, names) for r in mine]})
    unplanned = [run_view(r, names) for r in runs if r["bolt"] is None]
    return {"bolts": out, "unplanned": unplanned, "units": units_view(intent_dir, out, unplanned)}


UNIT_HEADING = re.compile(r"^#{2,4}\s+(.+?)\s*\(?`([a-z0-9][a-z0-9._-]*)`\)?\s*$", re.M)


def unit_titles(intent_dir):
    """Unit names from the headings of unit-of-work.md that carry the Unit's `slug`,
    e.g. "## U5 — v2 foundation (`u5-foundation`)" gives "U5 — v2 foundation"."""
    path = os.path.join(intent_dir, "inception", "units-generation", "unit-of-work.md") if intent_dir else ""
    try:
        with open(path, encoding="utf-8") as fh:
            text = fh.read()
    except OSError:
        return {}
    return {slug: title.strip(" -—:") for title, slug in UNIT_HEADING.findall(text)}


def units_view(intent_dir, bolts, unplanned):
    """The same Bolts and runs, grouped by Unit: each Unit in build order with every Bolt that lists
    it. A Bolt that builds several Units appears under each, with that Unit's own runs and time."""
    titles = unit_titles(intent_dir)
    order = []
    for slug in [u for b in bolts for u in b["units"]] + [r["unit"] for r in unplanned]:
        if slug not in order:
            order.append(slug)
    out = []
    for slug in order:
        rows = []
        for b in bolts:
            if slug not in b["units"]:
                continue
            mine = [r for r in b["runs"] if r["unit"] == slug]
            rows.append({"n": b["n"], "name": b["name"], "status": b["status"],
                         "also": [u for u in b["units"] if u != slug],
                         "activeSec": sum(r["activeSec"] for r in mine) if mine else None,
                         "running": any(r["outcome"] == "running" for r in mine), "runs": mine})
        loose = [r for r in unplanned if r["unit"] == slug]
        runs = [r for row in rows for r in row["runs"]] + loose
        if not runs:
            status = "not started"
        elif rows and all(row["status"] == "done" for row in rows) and all(r["end"] for r in loose):
            status = "done"
        else:
            status = "running"
        out.append({"unit": slug, "title": titles.get(slug, slug), "status": status, "bolts": rows,
                    "unplanned": loose, "activeSec": sum(r["activeSec"] for r in runs) if runs else None,
                    "running": any(r["outcome"] == "running" for r in runs)})
    return out


def run_view(r, names):
    return {"unit": r["unit"], "stage": r["stage"], "stageName": names.get(r["stage"], r["stage"]),
            "bolt": r.get("bolt"), "start": r["start"].isoformat(), "end": r["end"].isoformat() if r["end"] else None,
            "outcome": r["outcome"], "activeSec": r["activeSec"]}


def log_unit_times(ws, intent_name, ub):
    """Append finished Unit runs and finished Bolts to aidlc-dashboard/stage-times.json, once."""
    rows = []
    for b in ub["bolts"]:
        for r in b["runs"]:
            if r["end"]:
                rows.append({"work": intent_name, "stage": r["stage"], "stageName": r["stageName"], "unit": r["unit"],
                             "bolt": r["bolt"], "start": r["start"], "end": r["end"],
                             "minutes": round(r["activeSec"] / 60, 1), "outcome": r["outcome"]})
        if b["status"] == "done":
            rows.append({"work": intent_name, "stage": "bolt", "stageName": f"Bolt {b['n']}: {b['name']}",
                         "unit": ", ".join(b["units"]), "bolt": b["n"], "start": b["start"], "end": b["end"],
                         "minutes": round((b["activeSec"] or 0) / 60, 1), "outcome": "done"})
    for r in ub["unplanned"]:
        if r["end"]:
            rows.append({"work": intent_name, "stage": r["stage"], "stageName": r["stageName"], "unit": r["unit"],
                         "bolt": None, "start": r["start"], "end": r["end"],
                         "minutes": round(r["activeSec"] / 60, 1), "outcome": r["outcome"]})
    append_times(ws, rows)


def append_times(ws, rows):
    """Add the rows nobody has logged yet (same piece of work, stage, Unit and start, in anyone's file)
    to this machine's own log file. Entries are only ever added, never changed or removed."""
    if not rows:
        return
    with TIMES_LOCK:
        seen = {time_key(x) for x in all_time_entries(ws)}
        new = [x for x in rows if time_key(x) not in seen]
        if not new:
            return
        path = my_times_file(ws)
        try:
            with open(path, encoding="utf-8") as fh:
                data = json.load(fh)
        except (OSError, ValueError):
            data = {"version": 1, "about": "Finished AI-DLC stage passes, Unit runs and Bolts, logged by this "
                                           "person's dashboard. Append-only: entries are never changed or removed.",
                    "entries": []}
        data["entries"].extend(new)
        data["entries"].sort(key=lambda x: (x.get("start") or "", x.get("work") or "", x.get("stage") or ""))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(data, fh, indent=2)
            fh.write("\n")
        os.replace(tmp, path)


# The team view: every teammate's reporter pushes their AI-DLC progress to aidlc-progress/<name> on
# the team remote; the dashboard fetches those branches into its own refs (refs/aidlc-team/, never a
# branch or the working tree) and reads each one's progress.json.
TEAM = {"people": [], "fetched": None, "error": None, "remote": None, "me": None}
TEAM_LOCK = threading.Lock()


def _git(ws, *args):
    import subprocess
    r = subprocess.run(["git", "-C", ws, *args], capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip() or r.stdout.strip() or f"git {args[0]} failed")
    return r.stdout.strip()


def team_poll(ws, remote_arg=None):
    """Fetch the team's progress branches every fetchSeconds (setting, default 45) and keep the rows."""
    while True:
        remote = remote_arg or dashboard_setting(ws, "teamRemote", None) or "origin"
        every = max(15, int(dashboard_setting(ws, "fetchSeconds", 45) or 45))
        people, error = [], None
        try:
            me = re.sub(r"[^a-z0-9]+", "-", (_git(ws, "config", "user.name") or "").lower()).strip("-")
            _git(ws, "fetch", "--quiet", "--no-tags", "--prune", remote,
                 "+refs/heads/aidlc-progress/*:refs/aidlc-team/*")
            refs = _git(ws, "for-each-ref", "--format=%(refname)", "refs/aidlc-team/").split("\n")
            for ref in [r for r in refs if r]:
                try:
                    p = json.loads(_git(ws, "show", f"{ref}:progress.json"))
                except (RuntimeError, ValueError):
                    continue
                p["self"] = p.get("slug") == me
                people.append(p)
        except RuntimeError as exc:
            error = str(exc).splitlines()[0][:200]
            me = None
        people.sort(key=lambda p: (not p.get("self"), (p.get("person") or "").lower()))
        with TEAM_LOCK:
            TEAM.update(people=people, fetched=datetime.now(timezone.utc).isoformat(), error=error,
                        remote=remote, me=me)
        time.sleep(every)


def team_view():
    with TEAM_LOCK:
        return {**TEAM, "people": list(TEAM["people"])}


def first_intent(ws, name):
    """True for the first piece of work in the workspace (v1)."""
    lst = list_intents(ws)
    return not lst or lst[0]["name"] == name


def next_unit(bolts, events, approved, stage):
    """The Bolt a per-Unit stage is on when no Unit has an open span and the state names no Active
    Unit (between two Units): the first Bolt, in build order, not signed off that has not completed
    this stage yet, or whose Code Generation has run (a built Unit back for rework); else the first
    Bolt not signed off. Stage by stage, once U2's Functional Design completes that is U3, Not started."""
    done = {(ev.get("Stage"), ev.get("Unit")) for _, ev in events if ev.get("Event") == "UNIT_COMPLETED"}
    left = [x["unit"] for x in bolts if x["unit"] not in approved]
    return next((u for u in left if (stage, u) not in done or ("code-generation", u) in done),
                left[0] if left else None)


def snapshot(ws, want=None):
    now = datetime.now(timezone.utc)
    live_rec = find_intent(ws)
    found = (find_intent(ws, want) if want else None) or live_rec
    # An earlier piece of work is shown as it ended: its clocks stop at its last event.
    is_live = not found or not live_rec or found[3] == live_rec[3]
    plan, current, status_fields, events, intent_name, active_unit = {}, None, {}, [], None, None
    checkpoint_unit = completed_at = parallel_units = None
    if found:
        _, intent_dir, space, intent_name = found
        state = read_state(os.path.join(intent_dir, "aidlc-state.md"))
        for box, slug, action in STAGE_LINE.findall(state):
            plan[slug] = {"action": action, "box": BOX.get(box, "pending")}
        cs = state.split("## Current Status", 1)
        if len(cs) == 2:
            for m in STATUS_FIELD.finditer(cs[1].split("\n## ", 1)[0]):
                status_fields[m["k"].strip()] = m["v"].strip()
        current = status_fields.get("Current Stage")
        # One Unit at a time: Current Stage stays on the first per-Unit stage until every Unit
        # has passed it, and the Unit's own step is in Active Unit / Unit Stage / Unit State.
        unit_fields = {m["k"].strip(): m["v"].strip() for m in STATUS_FIELD.finditer(state)
                       if m["k"].strip() in ("Active Unit", "Unit Stage", "Unit State")}
        if unit_fields.get("Unit Stage") and unit_fields.get("Unit State", "").lower() in ("in-progress", "running", "paused"):
            current, active_unit = unit_fields["Unit Stage"], unit_fields.get("Active Unit")
            if plan.get(current, {}).get("box") == "pending":
                plan[current]["box"] = "running"
        events = expand_swarm(parse_events(intent_dir))
        if status_fields.get("Status", "").lower().startswith("completed"):
            completed_at = next((ts for ts, ev in reversed(events) if ev.get("Event") == "WORKFLOW_COMPLETED"), None)
        # A built Unit waiting for its checkpoint sign-off has no Active Unit in the state:
        # Code Generation completed it, and only a GATE_APPROVED naming the Unit signs it off.
        # A parallel batch building, or built and waiting for its one sign-off.
        running = parallel_running(events) if not active_unit else None
        if running:
            current, parallel_units = running[1], running[2]
            active_unit = parallel_units[0]
            if plan.get(current, {}).get("box") == "pending":
                plan[current]["box"] = "running"
        elif not active_unit:
            pending = checkpoint_pending(events)
            if pending:
                current, active_unit, checkpoint_unit = "code-generation", pending[-1], pending[-1]
                parallel_units = pending if len(pending) > 1 else None
                if plan.get(current, {}).get("box") == "pending":
                    plan[current]["box"] = "gate"
    else:
        intent_dir = None

    stage_events = {}
    for ts, ev in events:
        stage_events.setdefault(ev.get("Stage", ""), []).append((ts, ev))
    # Every clock (stages, Bolts, the day, tokens) runs to `clock`: now, or the completion,
    # or for an earlier piece of work its last event.
    clock = completed_at or (now if is_live or not events else events[-1][0])
    pauses, paused = pause_windows(events, clock)
    # v3: every piece of work counts elapsed time only, with manual pauses and idle gaps left out.
    followup = True
    idle = is_live and bool(events) and (clock - events[-1][0]).total_seconds() > IDLE_MIN * 60
    pauses = merge_windows(pauses + idle_windows(events, clock if is_live else None))

    # Construction, stage by stage: delivery.stage_windows shares its time between Functional Design
    # and Code Generation (their stage times and tokens), and delivery.bolt_tracks is each Bolt's own
    # time: its row, its Bolt timer and its cycle time. A Bolt is shown with the stage it is in.
    levels = unit_levels(unit_deps(intent_dir)) if intent_dir else {}
    unit_windows = stage_windows(events, clock, PER_UNIT, levels)
    tracks = bolt_tracks(events, levels, clock)
    if current in PER_UNIT and unit_windows and unit_windows[-1][2] >= clock and unit_windows[-1][0] != current:
        # Stage by stage, Current Stage can lag (U1 planning its build while it still says Functional
        # Design): the Now card shows the stage the time is going to, so its timer always runs.
        current = unit_windows[-1][0]
        if plan.get(current, {}).get("box") == "pending":
            plan[current]["box"] = "running"
    bolt, b, unit, unit_since, bolt_wins = None, None, None, None, []
    bolts = bolt_plan(intent_dir) if intent_dir else []
    targets = workshop_targets(ws)
    if bolts and current in PER_UNIT:
        approved = {u for u, t in tracks.items() if t["status"] == "done"}
        here = [x["unit"] for x in bolts if tracks.get(x["unit"], {}).get("status") == "running"
                and tracks[x["unit"]]["stage"] == current]
        if not parallel_units and not checkpoint_unit and len(here) > 1 and (not active_unit or active_unit in here):
            parallel_units = here  # a batch planning or building together
        if active_unit and not checkpoint_unit and here and tracks.get(active_unit, {}).get("status") != "running":
            # The state's Active Unit is paused on its own while other Bolts are In progress: show those.
            active_unit, parallel_units = here[0], (here if len(here) > 1 else None)
        if parallel_units and not checkpoint_unit:
            # A Bolt of the batch paused on its own (UNIT_PAUSED) drops out of the batch's timer.
            parallel_units = [u for u in parallel_units if u in here] or parallel_units
            if active_unit not in parallel_units:
                active_unit = parallel_units[0]
        unit = active_unit or (here[0] if here else next_unit(bolts, events, approved, current))
        b = next((x for x in bolts if x["unit"] == unit), None)
        group = [x for x in bolts if x["unit"] in (parallel_units or [])]
        if len(group) > 1:
            # Bolts built in parallel: one line for the whole batch.
            b = {**group[0], "n": ", ".join(str(x["n"]) for x in group),
                 "name": " · ".join(x["name"] for x in group), "label": ", ".join(x["label"] for x in group),
                 "timebox": max((x.get("timebox") or 0) for x in group) or None, "units": [x["unit"] for x in group]}
        if b:
            mine = b.get("units", [unit])
            if checkpoint_unit:
                marks = [t for t, ev in events if ev.get("Unit") == unit and ev.get("Event") == "UNIT_COMPLETED"
                         and ev.get("Stage") == "code-generation"]
                unit_since = max(marks) if marks else None
            else:
                # The Bolt timer: this pass of the Bolt(s) through the current stage, from its start
                # (bolt_tracks' since), its paused stretches left out; it runs while the Bolt is In progress.
                sinces = [tracks[u]["since"].get(current) for u in mine if u in tracks
                          and tracks[u]["status"] == "running" and tracks[u]["stage"] == current]
                sinces = [x for x in sinces if x]
                if sinces:
                    unit_since = min(sinces)
                    bolt_wins = [(max(ws_, unit_since), we) for u in mine if u in tracks
                                 for ws_, we in tracks[u]["windows"] if we > unit_since]
                elif targets:
                    # Workshop: the Now card always shows the Bolt's timer against the Bolt's target,
                    # never the whole stage's, even when the audit has no mark of this pass yet. It then
                    # began at the last step before it: the stage's start, a Unit finishing a stage (its
                    # own design included), or another Bolt's sign-off.
                    steps = [t for t, ev in events if t <= clock and (
                        (ev.get("Event") == "STAGE_STARTED" and ev.get("Stage") == current)
                        or (ev.get("Event") == "UNIT_COMPLETED" and ev.get("Unit")
                            and not (ev["Unit"] in mine and ev.get("Stage") == current))
                        or (ev.get("Event") == "GATE_APPROVED" and ev.get("Unit") and ev["Unit"] not in mine))]
                    if steps:
                        unit_since = max(steps)
                        bolt_wins = [(unit_since, clock)]

    windows = []
    stages = []
    project_skip = project_skipped(ws)
    # Testing (2026-11-17): every stage shows as enabled, even one this piece of work's plan skips.
    # "showPlanSkips": true in aidlc-dashboard/settings.json greys those out again.
    show_plan_skips = dashboard_setting(ws, "showPlanSkips", False)
    for slug, num, name, ph, box, note, star in STAGES:
        p = plan.get(slug)
        evs = stage_events.get(slug, [])
        # Every stage is enabled by default. A stage this piece of work's plan skips shows as skipped;
        # one the team listed in aidlc-dashboard/settings.json shows as skipped for the whole project.
        # A stage that actually ran always shows what happened.
        ran = any(e.get("Event") in ("STAGE_STARTED", "STAGE_COMPLETED", "GATE_APPROVED") for _, e in evs)
        skip_kind = None
        plan_skip = bool(p and p["action"] == "SKIP" and not ran)
        if (slug in project_skip or name.lower() in project_skip) and not ran:
            skip_kind = "project"
        elif plan_skip and show_plan_skips:
            skip_kind = "plan"
        run = skip_kind is None
        status = p["box"] if p else "pending"
        if not run:
            status = "skipped"
        elif status == "skipped":
            status = "done" if ran else "pending"
        starts = [t for t, e in evs if e.get("Event") == "STAGE_STARTED"]
        dones = [t for t, e in evs if e.get("Event") == "STAGE_COMPLETED"]
        start = starts[0] if starts else (evs[0][0] if evs else None)
        end = dones[-1] if dones and status == "done" else None
        passes = stage_passes(slug, events, clock, pauses, status) if run else []
        if passes:
            # Elapsed time of every pass, real time (overlaps counted once), pauses and idle gaps out.
            wins = [(datetime.fromisoformat(x["start"]), datetime.fromisoformat(x["end"]) if x["end"] else None)
                    for x in passes]
            start = wins[0][0]
            active = covered_sec([(s, e or clock) for s, e in wins], pauses, clock)
        else:
            active = ((end or clock) - start).total_seconds() - paused_sec(pauses, start, end or clock) \
                if start and status != "pending" else None
        own = [(s, e) for st, s, e in unit_windows if st == slug]
        if own:
            # A per-Unit stage's time is its share of Construction (stage_windows), whatever its box
            # says: stage by stage, AI-DLC puts Code Generation back to pending while Units are designed.
            start, active = min(s for s, _ in own), covered_sec(own, pauses, clock)
        elapsed = active / 60 if active is not None else None
        qa = stage_questions(intent_dir, slug, ph)
        if run and start and status != "pending":
            windows.append((slug, start, end))
        stages.append({
            "slug": slug, "num": num, "name": name, "phase": ph, "run": run, "status": status,
            # Workshop targets: a stage's own; Functional Design and Code Generation have none of their
            # own, only each Bolt's (the Now card), so no team sees a whole-stage target there.
            "timebox": stage_target(targets, slug), "note": "", "star": False, "skipKind": skip_kind, "planSkip": plan_skip,
            "passes": passes, "revisits": max(0, len(passes) - 1),
            "start": start.isoformat() if start else None,
            "elapsed": round(elapsed, 1) if elapsed is not None else None,
            "activeSec": round(active) if active is not None else None,
            "questions": qa[0] if qa else 0,
            "answered": qa[1] if qa else 0,
            "rounds": sum(1 for _, e in evs if e.get("Event") == "GATE_REJECTED"),
            "reviews": sum(1 for _, e in evs if e.get("Event") == "REVIEW_COMPLETED"),
            "tokens": None,
        })

    # A per-Unit stage's tokens are those spent in its share of Construction, the same windows as its
    # time; its stage-wide window spans every Bolt and would swallow the other stage's tokens.
    if unit_windows:
        windows = [w for w in windows if w[0] not in PER_UNIT] + list(unit_windows)
        windows.sort(key=lambda w: w[1])
    # Tokens of this AI-DLC run only (Claude Code session logs, run window, pauses left out).
    usage = run_tokens(ws, events[0][0] if events else None, clock, windows, pauses,
                       run_sessions(ev for _, ev in events))
    for s in stages:
        s["tokens"] = (usage or {}).get("byStage", {}).get(s["slug"])

    if bolts:
        for s in stages:
            if s["slug"] in PER_UNIT:
                s["units"] = {"done": len({ev.get("Unit") for _, ev in events if ev.get("Event") == "UNIT_COMPLETED"
                                           and ev.get("Stage") == s["slug"] and ev.get("Unit")}), "total": len(bolts)}
    if b:
        active = covered_sec(bolt_wins, pauses, clock) if unit_since and not checkpoint_unit else \
            ((clock - unit_since).total_seconds() - paused_sec(pauses, unit_since, clock)) if unit_since else None
        bolt = {**b, "total": len(bolts), "started": bool(unit_since), "signoff": bool(checkpoint_unit),
                "stageStart": unit_since.isoformat() if unit_since else None,
                "stageActiveSec": round(active) if active is not None else None,
                "stageTimebox": None if checkpoint_unit else bolt_target(targets, b.get("units", [unit]), current, bolts)}

    intents = list_intents(ws)
    live_rec = find_intent(ws)
    from_git = git_lines(ws, intents)
    wtests, claimed = work_tests(ws, intents, live_rec[3] if live_rec else None, from_git)
    dl = delivery(ws, intent_dir, events, TRACKER, pauses, clock, tracks, until=None if is_live else clock, claimed=claimed,
                  git_lines=(from_git or {}).get(intent_name, {}) if from_git is not None else None)
    row = next((r for r in (dl or {}).get("rows", []) if bolt and r["unit"] == bolt["unit"]), None)
    if dl is not None:
        # The Bolts of earlier pieces of work stay in the table, as they ended, above this one's.
        mine = next((x for x in intents if x["name"] == intent_name), None)
        ended = [(x, e) for x in intents if mine and x["start"] < mine["start"]
                 for e in [ended_delivery(ws, x["dir"], claimed,
                                          from_git.get(x["name"], {}) if from_git is not None else None)]
                 if e and e["rows"]]
        dl["earlier"] = [{"label": x["label"], "name": x["name"], "rows": e["rows"], "bolts": e["bolts"]} for x, e in ended]
        # The boxes show the whole project so far: every earlier piece of work's Bolts and this one's,
        # so the boxes always add up to every row in the table (and never show zeros for a bug fix).
        if ended:
            dl["project"] = project_totals([(x["label"], e) for x, e in ended] + [(mine["label"], dl)])

    # What is happening right now in the current stage.
    activity = "Waiting to start"
    cur = next((s for s in stages if s["slug"] == current), None)
    if cur is None:
        cur = next((s for s in stages if s["status"] in ("running", "gate", "revising")), None)
    if cur:
        evs = stage_events.get(cur["slug"], [])
        if bolt:  # only this Unit's pass through the stage
            evs = [e for e in evs if unit_since and e[0] >= unit_since]
        last_q = max((t for t, e in evs if e.get("Event") in ("QUESTION_ASKED", "QUESTION_SHOWN", "DECISION_RECORDED")), default=None)
        last_a = max((t for t, e in evs if e.get("Event") in ("QUESTION_ANSWERED", "QUESTION_REPLIED")), default=None)
        last_rr = max((t for t, e in evs if e.get("Event") == "REVIEW_REQUESTED"), default=None)
        last_rc = max((t for t, e in evs if e.get("Event") == "REVIEW_COMPLETED"), default=None)
        if cur["status"] == "gate":
            activity = "Gate open: team reviews the output and decides"
        elif cur["status"] == "revising":
            activity = "AI is revising after the team's change request"
        elif last_rr and (not last_rc or last_rc < last_rr):
            activity = "Specialist review in progress"
        elif last_q and (not last_a or last_a < last_q):
            activity = "Waiting for the team's answers"
        else:
            activity = "AI is working"
    if bolt and bolt["signoff"]:
        activity = (f"Bolts {bolt['n']} sign-off: the team tries {bolt['label']} in the browser and approves them together"
                    if bolt.get("units") else f"Bolt {bolt['n']} sign-off: the team tries {bolt['label']} in the browser and approves it")
    elif bolt and not bolt["started"] and row and row["status"] == "paused":
        activity = f"Bolt {bolt['n']} paused: {row['waiting']}"
    elif bolt and not bolt["started"]:
        activity = f"Starting Bolt {bolt['n']}: {bolt['name']} ({bolt['label']})"
    if paused:
        activity = "Paused: clocks stopped until the workflow resumes"
    elif idle and not completed_at:
        activity = f"Idle: no AI-DLC activity for over {IDLE_MIN} minutes, so the clocks are stopped until work resumes"
    if not is_live and events:
        activity = f"Earlier piece of work: shown as it stood at its last step ({clock:%d %b %H:%M} UTC)"
    if status_fields.get("Status", "").lower().startswith("completed"):
        activity = "Workflow complete"

    feed = []
    for ts, ev in reversed(events):
        d = describe(ev)
        if not d:
            continue
        st = next((s for s in STAGES if s[0] == ev.get("Stage")), None)
        feed.append({"time": ts.isoformat(), "text": d[0], "detail": d[1],
                     "stage": f"{st[1]} {st[2]}" if st else ""})
        if len(feed) >= 14:
            break

    run_start = events[0][0] if events else None
    run_min = ((clock - run_start).total_seconds() - paused_sec(pauses, run_start, clock)) / 60 if run_start else 0
    # Run time no stage covers: real gaps between stages (a gate approved before the next stage starts).
    # Its own row, so the stage times and it add up to the run time.
    # Shown as the run time less the stage times as shown, so the figures on the page add up exactly.
    outside = max(0, round(run_min * 60) - sum(s["activeSec"] or 0 for s in stages)) if run_start else None

    if dl is not None:
        dl["work"] = work_rows(ws, intents, intent_name, round(run_min * 60) if run_start and is_live else None, wtests)
        # The Delivery self-check, on by default: kept for each Bolt and bug fix as it finishes.
        if dashboard_setting(ws, "verifyDelivery", True) is not False and is_live:
            dl["check"] = verify_delivery(ws, dl)
            dl["checkFinished"] = check_finished(dl, intent_name)
    try:
        pieces, project_tokens = piece_tokens(ws, intents, intent_name, (usage or {}).get("total"))
    except Exception as exc:  # the main counter still shows when one record can't be read
        log(f"piece tokens not read: {exc}")
        pieces, project_tokens = [], None
    ub = units_and_bolts(intent_dir, events, clock, pauses) if intent_dir else {"bolts": [], "unplanned": [], "units": []}
    try:
        log_stage_times(ws, intent_name, stages)
        log_unit_times(ws, intent_name, ub)
    except OSError as exc:
        log(f"stage-times log not written: {exc}")

    return {
        "now": now.isoformat(),
        "unitsBolts": ub,
        "team": team_view(),
        "workspace": os.path.basename(ws),
        "intent": intent_name,
        "title": work_title(intent_name, state) if found else None,
        "live": is_live,
        "intents": [{"name": x["name"], "label": x["label"], "live": x["live"]} for x in intents],
        "started": bool(found),
        "phases": PHASES,
        "phaseState": status_fields.get("Lifecycle Phase"),
        "workflowStatus": status_fields.get("Status"),
        "current": cur["slug"] if cur else None,
        "activeUnit": active_unit if cur and cur["slug"] == current else None,
        "bolt": bolt,
        "activity": activity,
        "paused": paused,
        "stopped": paused or idle or bool(completed_at) or not is_live,  # the page stops advancing its clocks
        "stages": stages,
        "outside": {"activeSec": outside, "elapsed": round(outside / 60, 1)} if outside is not None else None,
        "lastEvent": events[-1][0].isoformat() if events else None,
        "feed": feed,
        "tokens": (usage or {}).get("total"),
        "tokensByModel": (usage or {}).get("byModel"),
        # The main counter: the whole project. Under it, each feature and bug fix with its own count.
        "projectTokens": project_tokens,
        "pieceTokens": pieces,
        # An earlier piece of work: its own last run, kept by remember_results (later runs overwrite the files).
        "tests": read_tests(ws, intent_dir) if is_live else (TRACKER.results_for(intent_name) if TRACKER else None),
        "delivery": dl,
        # v2 onwards: hours worked only, with no workshop-day length.
        "day": {"elapsed": round(run_min + KICKOFF_MIN if run_start else 0, 1), "length": None,
                "activeSec": round((run_min + KICKOFF_MIN) * 60) if run_start else 0,
                "runStart": run_start.isoformat() if run_start else None},
        "output": latest_output(ws, intent_dir, record_only=not is_live),
        "masterHere": master_here(ws),
    }


LAST_GOOD = {}  # piece of work asked for (None: the live one) -> its last good snapshot
SNAP_LOCK = threading.Lock()


# --intent <name>: this dashboard shows only that piece of work (its own copy, its own port),
# whatever the page asks for, and its switcher lists only it.
LOCKED = None


SNAP_JOBS = {}  # piece of work asked for -> its snapshot being worked out: {"done": Event, "result"}
SAVED_PAGE = {"at": 0.0}  # the live page's last figures, saved so the next start shows them at once


def load_saved_page(ws):
    """The live page's figures as the last run left them, shown at the next start while fresh ones are
    worked out, so nobody waits for a big project's first count each time the dashboard starts."""
    data, _ = _load_json(history_file(ws, "last-page.json"))
    if isinstance(data, dict) and data.get("stages") and data.get("workspace") == os.path.basename(ws):
        LAST_GOOD[None] = {**data, "updating": True}


def _save_page(ws, snap):
    if time.time() - SAVED_PAGE["at"] > 30:
        SAVED_PAGE["at"] = time.time()
        save_json(history_file(ws, "last-page.json"), snap)
SNAP_JOBS_LOCK = threading.Lock()
SNAP_WAIT_SEC = 5  # the page gives up on an answer after 8 s


def _snapshot_or_last(ws, want):
    with SNAP_LOCK:  # one at a time: polls never interleave their reads of the record
        try:
            snap = snapshot(ws, want)
            LAST_GOOD[want] = snap
            if want is None and snap.get("stages"):
                _save_page(ws, snap)
            return snap
        except Exception as exc:
            log("snapshot failed, serving the last good one:\n" + traceback.format_exc().rstrip())
            if LAST_GOOD.get(want):
                return {**LAST_GOOD[want], "stale": True, "error": f"{type(exc).__name__}: {exc}"}
            return {"error": f"{type(exc).__name__}: {exc}", "started": False}


def safe_snapshot(ws, want=None, wait=SNAP_WAIT_SEC):
    """snapshot(), never empty or partial: on any error the last good snapshot, marked stale with the
    error (the page keeps its figures and shows a small mark), and the traceback on the console.
    One is worked out at a time, and every request asking meanwhile shares it. A request waits at most
    `wait` seconds (None: until it is done): then it gets the last good snapshot, or, before the first
    is ready, a note that the figures are being got ready. So a slow project (a big codebase, a slow
    disk) never piles the page's polls up behind each other until none is answered."""
    with SNAP_JOBS_LOCK:
        job = SNAP_JOBS.get(want)
        if job is None or job["done"].is_set():
            job = {"done": threading.Event(), "result": None}

            def run(job=job):
                try:
                    job["result"] = _snapshot_or_last(ws, want)
                finally:
                    job["done"].set()
            SNAP_JOBS[want] = job
            threading.Thread(target=run, daemon=True).start()
    # With figures to show already (the last ones, or the last run's), answer quickly with them.
    if job["done"].wait(1 if wait is not None and LAST_GOOD.get(want) else wait):
        return job["result"]
    if LAST_GOOD.get(want):
        return LAST_GOOD[want]
    return {"error": "getting the figures ready: the first start in a large project can take a few minutes",
            "started": False, "warming": True}


class Handler(SimpleHTTPRequestHandler):
    ws = "."

    def log_message(self, *args):
        pass

    def send_body(self, code, body, ctype):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlparse(self.path)
        path = unquote(url.path)
        # The piece of work on screen: ?intent=<record name>, or none for the live one.
        want = (parse_qs(url.query).get("intent") or [None])[0]
        if LOCKED:
            want = LOCKED
        if path in ("/", "/index.html"):
            with open(os.path.join(HERE, "index.html"), "rb") as fh:
                return self.send_body(200, fh.read(), "text/html; charset=utf-8")
        if path == "/api/state":
            started = time.time()
            snap = safe_snapshot(self.ws, want)
            if time.time() - started > 10:
                log(f"the page's data took {time.time() - started:.0f} s to work out")
            if LOCKED and isinstance(snap.get("intents"), list):
                snap = {**snap, "intents": [x for x in snap["intents"] if x.get("name") == LOCKED]}
            return self.send_body(200, json.dumps(snap).encode(), "application/json")
        if path == "/api/works":
            works = list_works(self.ws)
            if LOCKED:
                works = [x for x in works if x["name"] == LOCKED]
            return self.send_body(200, json.dumps({"works": works}).encode(), "application/json")
        if path == "/api/diff":
            q = parse_qs(urlparse(self.path).query)
            fpath, piece = (q.get("path") or [""])[0], (q.get("piece") or [""])[0]
            try:
                intents = list_intents(self.ws)
                x = next((i for i in intents if i["name"] == piece), None)
                live = find_intent(self.ws)
                text = changes.diff(self.ws, intents, x, bool(live) and live[3] == piece, fpath) if x and fpath else None
            except Exception as exc:
                return self.send_body(500, json.dumps({"error": str(exc)}).encode(), "application/json")
            if text is None:
                return self.send_body(404, json.dumps({"error": "not a change of this piece of work"}).encode(), "application/json")
            return self.send_body(200, json.dumps({"diff": text}).encode(), "application/json")
        if path == "/api/files":
            try:
                return self.send_body(200, json.dumps(list_files(self.ws, want)).encode(), "application/json")
            except Exception as exc:
                return self.send_body(500, json.dumps({"error": str(exc)}).encode(), "application/json")
        if path.startswith("/ws/"):
            target = os.path.realpath(os.path.join(self.ws, path[4:]))
            if not target.startswith(os.path.realpath(self.ws) + os.sep) or not os.path.isfile(target):
                return self.send_body(404, b"not found", "text/plain")
            ext = os.path.splitext(target)[1].lower()
            ctype = {".html": "text/html", ".htm": "text/html", ".css": "text/css",
                     ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png",
                     ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".json": "application/json"
                     }.get(ext, "text/plain")
            with open(target, "rb") as fh:
                return self.send_body(200, fh.read(), ctype + ("; charset=utf-8" if ctype.startswith("text") else ""))
        return self.send_body(404, b"not found", "text/plain")


def find_workspace():
    """The AI-DLC workspace when none is given: the current folder, the folder holding
    tools/, or a workspace folder beside tools/ (table-order-dryrun first)."""
    up = os.path.abspath(os.path.join(HERE, "..", ".."))
    beside = sorted(os.path.join(up, d) for d in os.listdir(up) if d != "table-order-dryrun")
    for cand in [os.getcwd(), up, os.path.join(up, "table-order-dryrun")] + beside:
        if os.path.isdir(os.path.join(cand, "aidlc")) or os.path.isdir(os.path.join(cand, ".claude")):
            return os.path.abspath(cand)
    return None


def is_aidlc_project(folder):
    """A folder AI-DLC is set up in: its workspace (aidlc/spaces/) or its Claude Code shell."""
    return (os.path.isdir(os.path.join(folder, "aidlc", "spaces"))
            or os.path.isdir(os.path.join(folder, ".claude", "skills", "aidlc")))


def projects_below(folder, depth=3):
    """AI-DLC projects in the folders under this one, nearest first: what to run the dashboard from
    when it was started one folder too high (a workshop kit holding the team's project)."""
    found, level = [], [folder]
    for _ in range(depth):
        nxt = []
        for d in level:
            try:
                subs = sorted(e.path for e in os.scandir(d) if e.is_dir(follow_symlinks=False)
                              and not e.name.startswith(".") and e.name != "node_modules")
            except OSError:
                continue
            found += [s for s in subs if is_aidlc_project(s)]
            nxt += [s for s in subs if not is_aidlc_project(s)]
        level = nxt
    return found


def open_browser(url):
    """Open the dashboard in its own Chrome (or Edge) window, else the default browser."""
    import subprocess
    import webbrowser
    try:
        if sys.platform == "darwin":
            for app in ("Google Chrome", "Microsoft Edge"):
                if subprocess.run(["open", "-na", app, "--args", "--new-window", url],
                                  stderr=subprocess.DEVNULL).returncode == 0:
                    return
        elif sys.platform == "win32":
            import winreg
            for exe in ("chrome.exe", "msedge.exe"):
                for hive in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
                    try:
                        key = rf"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\{exe}"
                        path = winreg.QueryValue(hive, key)
                    except OSError:
                        continue
                    if path and os.path.isfile(path.strip('"')):
                        subprocess.Popen([path.strip('"'), "--new-window", url])
                        return
    except OSError:
        pass
    webbrowser.open_new(url)


def main(argv):
    # Each line shows at once, also when the output goes to a file or a background task, and a character
    # the output's encoding lacks (Windows, writing to a file) prints as ? instead of stopping the dashboard.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(line_buffering=True, errors="replace")
        except (AttributeError, ValueError):
            pass
    port = 8787
    if "--port" in argv:
        i = argv.index("--port")
        port = int(argv[i + 1])
        argv = argv[:i] + argv[i + 2:]
    if "--intent" in argv:
        i = argv.index("--intent")
        global LOCKED
        LOCKED = argv[i + 1]
        argv = argv[:i] + argv[i + 2:]
    team_remote_arg = None
    for flag in ("--team-remote", "--remote"):  # --remote matches the reporter's option
        if flag in argv:
            i = argv.index(flag)
            team_remote_arg = argv[i + 1]
            argv = argv[:i] + argv[i + 2:]
    want_open = "--open" in argv
    argv = [a for a in argv if a != "--open"]
    find_master = "--find-master" in argv
    argv = [a for a in argv if a != "--find-master"]
    check_only = "--check" in argv
    profile_only = "--profile" in argv
    argv = [a for a in argv if a not in ("--check", "--profile")]
    ws = os.path.abspath(argv[0]) if argv else find_workspace()
    if not ws or not os.path.isdir(ws):
        sys.exit(f"Workspace not found: {ws or 'none found'}. "
                 "Run this from the workspace folder, or pass its path.")
    if not is_aidlc_project(ws):
        # Started from a folder AI-DLC isn't set up in (often the folder above the project): stop before
        # the number-check hook is written there, and name the folder to start it from.
        below = projects_below(ws)
        start = "aidlc-dashboard\\dashboard.cmd" if os.name == "nt" else "aidlc-dashboard/dashboard.sh"
        where = f"Start it from the project folder instead:\n  cd \"{below[0]}\"\n  {start}" if below else \
            "Start it from your project folder: the one that holds aidlc/ and .claude/."
        sys.exit(f"No AI-DLC project in {ws}, so the dashboard would have nothing to show.\n{where}")
    Handler.ws = ws
    global TRACKER, GIT_LINES_WAIT
    if profile_only:
        # What makes the page slow in this project: the figures worked out once, the slowest steps printed.
        import cProfile
        import pstats
        GIT_LINES_WAIT = True
        TRACKER = Tracker(ws, find_intent, lambda d: expand_swarm(parse_events(d)))
        started = time.time()
        TRACKER.poll()
        print(f"Test and line history read in {time.time() - started:.1f} s")
        prof, started = cProfile.Profile(), time.time()
        prof.enable()
        snapshot(ws)
        prof.disable()
        print(f"The page's figures took {time.time() - started:.1f} s. The slowest steps (time including what they call):")
        steps = [(v[3], v[0], f"{os.path.basename(k[0])}:{k[2]}") for k, v in pstats.Stats(prof).stats.items()
                 if os.path.dirname(os.path.abspath(k[0])) == HERE]
        for cum, calls, name in sorted(steps, reverse=True)[:25]:
            print(f"{cum:8.1f} s {calls:8d} x  {name}")
        print(f"Code files: {len(loc_snapshot(ws))}. Send this output to the kit's owner.")
        sys.exit(0)
    if find_master:
        # Can this team's dashboard reach the workshop's master? One try, in words.
        TRACKER = Tracker(ws, find_intent, lambda d: expand_swarm(parse_events(d)))
        TRACKER.poll()
        sys.exit(master_link.check(sys.modules[__name__], ws))
    if check_only:
        GIT_LINES_WAIT = True  # the check adds up the lines from git too, however long that takes
        # The Delivery self-check on its own, for a person or an AI agent once an item is finished:
        # prints each problem, or that the numbers add up, and exits 1 or 0.
        TRACKER = Tracker(ws, find_intent, lambda d: expand_swarm(parse_events(d)))
        TRACKER.poll()
        snap = snapshot(ws) or {}
        dl = snap.get("delivery") or {}
        result = dict(dl.get("check") or verify_delivery(ws, dl))
        result["problems"] = list(result["problems"])
        # Tokens: each feature's and bug fix's own count adds up to the whole project's.
        pieces, project = snap.get("pieceTokens") or [], snap.get("projectTokens")
        if project:
            result["checked"] += 1
            parts = sum((x.get("tokens") or {}).get("total", 0) for x in pieces)
            if round(parts) != round(project["total"]):
                result["problems"].append(f"Tokens: the pieces of work add up to {round(parts):,}, the project shows {round(project['total']):,}")
        result["ok"] = not result["problems"]
        if result["ok"]:
            print(f"Delivery numbers add up: {result['checked']} checks across every Bolt, Unit and bug.")
        else:
            print(f"Delivery numbers do not add up ({len(result['problems'])} of {result['checked']} checks):")
            for p in result["problems"]:
                print(f"  - {p}")
        done, total = GIT_LINES.get("progress") or (0, 0)
        if total and done < total:
            print(f"Lines per Bolt are still being counted from git ({done:,} of {total:,} files so far), so they "
                  "were not checked this time; the count carries on in the next checks and in the dashboard.")
        sys.exit(0 if result["ok"] else 1)
    # Accurate numbers without anyone asking: the self-check runs after every stage and finished item
    # (kit setting autoCheckNumbers, on unless false).
    try:
        note = numbers_hook.install(ws, dashboard_setting(ws, "autoCheckNumbers", True) is not False)
        if note:
            print(note)
    except OSError as exc:
        print(f"number check hook not set: {exc}")
    TRACKER = Tracker(ws, find_intent, lambda d: expand_swarm(parse_events(d)),
                      on_poll=lambda: remember_results(ws)).start()
    load_saved_page(ws)
    try:
        srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    except OSError:
        sys.exit(f"Port {port} is in use: the dashboard may already be running at "
                 f"http://127.0.0.1:{port}/ (or pass --port <other>).")
    threading.Thread(target=backfill_logs, args=(ws,), daemon=True).start()
    threading.Thread(target=team_poll, args=(ws, team_remote_arg), daemon=True).start()
    master_link.start(sys.modules[__name__], ws)  # the workshop's master, when the settings turn it on
    url = f"http://127.0.0.1:{port}/"
    print(f"Dashboard for {ws}" + (f" (only {LOCKED})" if LOCKED else "") + f"\nOpen {url}   (Ctrl+C to stop)")
    if want_open:
        open_browser(url)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main(sys.argv[1:])
