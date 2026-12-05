"""Test results and coverage from any stack, read from the standard report files test tools write.

Tests, in this order:
  1. JUnit XML (pytest, Maven/Gradle, Go via go-junit-report, .NET via JunitXml.TestLogger, Jest/Vitest/
     Playwright/Cypress junit reporters, PHPUnit, RSpec ...);
  2. Jest/Vitest JSON (test-results/unit.json) and Playwright JSON (test-results/e2e.json);
  3. the counts AI-DLC recorded in the newest Build and Test or code summary, marked as such.
Browser tests are told apart from the others by path or suite name (e2e, playwright, cypress, selenium ...).

Coverage: the newest of Cobertura XML, JaCoCo XML, lcov or Istanbul's coverage-summary.json.
The floor comes from settings (coverageFloor), else the project's or team's Testing Posture, else 80.
"""
import fnmatch
import glob
import json
import os
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

SKIP = {"node_modules", ".git", "aidlc", "aidlc-dashboard", ".claude", ".kiro", ".codex", ".cursor",
        ".aidlc", "vendor", ".venv", "venv", "env", "__pycache__", ".tox", ".idea", ".vscode", "Pods",
        "bower_components", ".next", ".nuxt", ".cache"}
MAX_DEPTH = 7
REPORT_DIRS = {"test-results", "test-reports", "surefire-reports", "failsafe-reports", "reports", "junit",
               "testresults", "test-output", "coverage", "build", "target", "out", "results"}
JUNIT_NAME = re.compile(r"(^TEST-.*\.xml$|junit.*\.xml$|.*[-_.]junit\.xml$|^test-?results?\.xml$|^results\.xml$|^report\.xml$)", re.I)
COBERTURA_NAME = re.compile(r"^(coverage|cobertura.*|.*cobertura)\.xml$", re.I)
JACOCO_NAME = re.compile(r"^jacoco.*\.xml$", re.I)
LCOV_NAME = re.compile(r"^(lcov\.info|.*\.lcov)$", re.I)
BROWSER = re.compile(r"(^|[/\\._ (,:-])(e2e|playwright|cypress|selenium|browser|webdriver|ui-?tests?|end-to-end)([/\\._ ),:-]|$)", re.I)
RUN_WINDOW = 6 * 3600   # report files written within 6 h of the newest belong to the same run
LIST_SECONDS = 30       # the project is walked for report files at most this often
_CACHE = {}
_LISTS = {}


def _mtime(p):
    try:
        return os.path.getmtime(p)
    except OSError:
        return None


def _candidates(ws, patterns=None):
    """Report files: the settings' globs when given, else a shallow walk of the project that skips
    sources, dependencies and records (reports live under build/, target/, test-results/ ...)."""
    if patterns:
        out = []
        for pat in patterns:
            out += glob.glob(os.path.join(glob.escape(ws), pat), recursive=True)
        return sorted({p for p in out if os.path.isfile(p)})
    import time
    hit = _LISTS.get(ws)
    if hit and time.time() - hit[0] < LIST_SECONDS:
        return hit[1]
    out = []
    base = ws.rstrip(os.sep).count(os.sep)
    for dirpath, dirs, files in os.walk(ws):
        depth = dirpath.count(os.sep) - base
        dirs[:] = [d for d in dirs if d not in SKIP and not d.startswith(".") and depth < MAX_DEPTH]
        in_reports = depth == 0 or any(seg.lower() in REPORT_DIRS for seg in os.path.relpath(dirpath, ws).split(os.sep))
        for fn in files:
            if fn.endswith((".xml", ".info", ".lcov", ".json")) and (in_reports or JUNIT_NAME.match(fn) or LCOV_NAME.match(fn)):
                out.append(os.path.join(dirpath, fn))
    _LISTS[ws] = (time.time(), out)
    return out


def _root_tag(p):
    try:
        with open(p, "rb") as fh:
            head = fh.read(4096).decode("utf-8", "replace")
    except OSError:
        return None
    m = re.search(r"<(?!\?|!)([A-Za-z_][\w.-]*)", head)
    return m.group(1) if m else None


def _cached(p, fn):
    mt = _mtime(p)
    key = (p, mt, fn.__name__)
    if key not in _CACHE:
        try:
            _CACHE[key] = fn(p)
        except (OSError, ValueError, ET.ParseError):
            _CACHE[key] = None
    return _CACHE[key]


# ---------- JUnit XML ----------

def _parse_junit(p):
    """{passed, failed, skipped, failing: [names], browser: bool-or-None per case}."""
    root = ET.parse(p).getroot()
    cases = []
    for tc in root.iter("testcase"):
        tags = {c.tag for c in tc}
        state = "failed" if tags & {"failure", "error"} else "skipped" if "skipped" in tags else "passed"
        name = " › ".join(x for x in (tc.get("classname"), tc.get("name")) if x)
        cases.append((state, name, tc.get("file") or ""))
    suite = " ".join(s.get("name") or "" for s in root.iter("testsuite"))
    return {"cases": cases, "suite": suite}


def junit_results(ws, patterns=None):
    """JUnit totals per class ('unit' and 'e2e'), each from the newest run of that class."""
    found = {"unit": [], "e2e": []}
    for p in _candidates(ws, patterns):
        if not p.endswith(".xml") or _root_tag(p) not in ("testsuite", "testsuites"):
            continue
        r = _cached(p, _parse_junit)
        if not r or not r["cases"]:
            continue
        rel_path = os.path.relpath(p, ws)
        whole_file_browser = bool(BROWSER.search(rel_path) or BROWSER.search(r["suite"]))
        for kind in ("unit", "e2e"):
            cases = [c for c in r["cases"] if (whole_file_browser or bool(BROWSER.search(c[1] + " " + c[2]))) == (kind == "e2e")]
            if cases:
                found[kind].append((_mtime(p) or 0, rel_path, cases))
    out = {}
    for kind, files in found.items():
        if not files:
            continue
        newest = max(f[0] for f in files)
        files = [f for f in files if newest - f[0] <= RUN_WINDOW]
        cases = [c for f in files for c in f[2]]
        passed = sum(c[0] == "passed" for c in cases)
        failed = sum(c[0] == "failed" for c in cases)
        out[kind] = {"passed": passed, "failed": failed, "total": len(cases), "mtime": newest,
                     "failing": [c[1] for c in cases if c[0] == "failed"],
                     "source": "JUnit XML (" + (files[0][1] if len(files) == 1 else f"{len(files)} files") + ")"}
    return out


# ---------- Jest/Vitest and Playwright JSON (the workshop formats) ----------

def _load(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def json_results(ws):
    out = {}
    p = os.path.join(ws, "test-results", "unit.json")
    unit = _cached(p, _load) if os.path.isfile(p) else None
    if isinstance(unit, dict) and "numTotalTests" in unit:
        failing = [a.get("fullName") or a.get("title") or "?"
                   for f in unit.get("testResults") or [] for a in f.get("assertionResults") or []
                   if a.get("status") == "failed"]
        out["unit"] = {"passed": unit.get("numPassedTests", 0), "failed": unit.get("numFailedTests", 0),
                       "total": unit.get("numTotalTests", 0), "mtime": _mtime(p), "failing": failing,
                       "source": "Jest/Vitest JSON (test-results/unit.json)"}
    p = os.path.join(ws, "test-results", "e2e.json")
    e2e = _cached(p, _load) if os.path.isfile(p) else None
    if isinstance(e2e, dict) and "stats" in e2e:
        st = e2e.get("stats") or {}
        passed, failed = st.get("expected", 0) + st.get("flaky", 0), st.get("unexpected", 0)
        failing = []

        def walk(suites, prefix):
            for s in suites or []:
                title = " › ".join(t for t in (prefix, s.get("title")) if t)
                for spec in s.get("specs") or []:
                    if not spec.get("ok", True):
                        failing.append(" › ".join(t for t in (title, spec.get("title")) if t))
                walk(s.get("suites"), title)
        walk(e2e.get("suites"), "")
        out["e2e"] = {"passed": passed, "failed": failed, "total": passed + failed + st.get("skipped", 0),
                      "mtime": _mtime(p), "failing": failing, "source": "Playwright JSON (test-results/e2e.json)"}
    return out


# ---------- What AI-DLC recorded ----------

# The number right before "passed"/"failed" ("386 passed", "**386** passed", "12 unit tests passing"), never one
# further back on the line ("52 files, 386 passed" is 386).
COUNT_LINE = re.compile(r"(\d[\d,]*)\**\s+(?:\**\s*)?(?:(?:unit|browser|e2e|end-to-end)\s+)?(?:tests?|specs?|cases?)?\s*"
                        r"(passed|passing|failed|failing)\b", re.I)


def recorded_results(intent_dir):
    """Counts written in the newest Build and Test summary, else the newest Unit code summary:
    the biggest "N ... passed" figure per class (the whole-suite line), any "N failed" beside it."""
    if not intent_dir:
        return {}
    files = glob.glob(os.path.join(glob.escape(intent_dir), "construction", "**", "build-and-test", "*.md"), recursive=True)
    files = files or glob.glob(os.path.join(glob.escape(intent_dir), "construction", "**", "code-summary.md"), recursive=True)
    if not files:
        return {}
    newest = max(files, key=lambda p: _mtime(p) or 0)
    try:
        text = open(newest, encoding="utf-8").read()
    except OSError:
        return {}
    best = {}
    for line in text.splitlines():
        kind = "e2e" if BROWSER.search(line) else "unit"
        nums = {}
        for n, word in COUNT_LINE.findall(line):
            k = "failed" if word.lower().startswith("fail") else "passed"
            nums[k] = max(nums.get(k, 0), int(n.replace(",", "")))
        if nums.get("passed", 0) + nums.get("failed", 0) > sum(best.get(kind, {}).get(k, 0) for k in ("passed", "failed")):
            best[kind] = nums
    rel_path = os.path.relpath(newest, os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(intent_dir)))))
    return {kind: {"passed": v.get("passed", 0), "failed": v.get("failed", 0),
                   "total": v.get("passed", 0) + v.get("failed", 0), "mtime": _mtime(newest), "failing": [],
                   "source": "AI-DLC records (" + rel_path.replace(os.sep, "/") + ")"}
            for kind, v in best.items()}


# ---------- Coverage ----------

def _cobertura(p):
    root = ET.parse(p).getroot()
    if root.tag != "coverage":
        return None
    out = {}
    if root.get("line-rate") is not None:
        out["lines"] = round(float(root.get("line-rate")) * 100, 1)
    if root.get("branch-rate") is not None and root.get("branches-valid") not in (None, "0"):
        out["branches"] = round(float(root.get("branch-rate")) * 100, 1)
    return out or None


def _jacoco(p):
    root = ET.parse(p).getroot()
    if root.tag != "report":
        return None
    names = {"LINE": "lines", "BRANCH": "branches", "METHOD": "functions", "INSTRUCTION": "statements"}
    out = {}
    for c in root.findall("counter"):
        if c.get("type") in names:
            covered, missed = int(c.get("covered", 0)), int(c.get("missed", 0))
            if covered + missed:
                out[names[c.get("type")]] = round(100 * covered / (covered + missed), 1)
    return out or None


def _lcov(p):
    tot = {"lines": [0, 0], "functions": [0, 0], "branches": [0, 0]}
    keys = {"LH": ("lines", 0), "LF": ("lines", 1), "FNH": ("functions", 0), "FNF": ("functions", 1),
            "BRH": ("branches", 0), "BRF": ("branches", 1)}
    with open(p, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            k, _, v = line.strip().partition(":")
            if k in keys and v.isdigit():
                tot[keys[k][0]][keys[k][1]] += int(v)
    return {k: round(100 * hit / found, 1) for k, (hit, found) in tot.items() if found} or None


def _istanbul(p):
    tot = (_load(p) or {}).get("total") or {}
    return {k: round(v["pct"], 1) for k, v in ((k, tot.get(k) or {}) for k in ("lines", "statements", "functions", "branches"))
            if isinstance(v.get("pct"), (int, float))} or None


def coverage(ws, patterns=None):
    """The newest coverage report of any kind: {detail, source, mtime}."""
    found = []
    for p in _candidates(ws, patterns):
        fn = os.path.basename(p)
        if fn == "coverage-summary.json":
            r, kind = _cached(p, _istanbul), "Istanbul"
        elif LCOV_NAME.match(fn):
            r, kind = _cached(p, _lcov), "lcov"
        elif JACOCO_NAME.match(fn) or (fn.endswith(".xml") and _root_tag(p) == "report"):
            r, kind = _cached(p, _jacoco), "JaCoCo"
        elif COBERTURA_NAME.match(fn) or (fn.endswith(".xml") and _root_tag(p) == "coverage"):
            r, kind = _cached(p, _cobertura), "Cobertura"
        else:
            continue
        if r and "lines" in r:
            found.append((_mtime(p) or 0, kind, os.path.relpath(p, ws).replace(os.sep, "/"), r))
    if not found:
        return None
    mt, kind, rel_path, detail = max(found, key=lambda f: f[0])
    return {"detail": detail, "source": f"{kind} ({rel_path})", "mtime": mt}


def _memory_dir(ws):
    try:
        space = open(os.path.join(ws, "aidlc", "active-space"), encoding="utf-8").read().strip() or "default"
    except OSError:
        space = "default"
    return os.path.join(ws, "aidlc", "spaces", space, "memory")


def coverage_floor(ws, settings_floor=None):
    """settings' coverageFloor, else a coverage % in the project's or team's Testing Posture, else 80."""
    if isinstance(settings_floor, (int, float)):
        return {"value": settings_floor, "source": "settings"}
    for layer in ("project.md", "team.md"):
        try:
            text = open(os.path.join(_memory_dir(ws), layer), encoding="utf-8").read()
        except OSError:
            continue
        m = re.search(r"^##\s+Testing Posture\s*$(.*?)(?=^##\s|\Z)", text, re.M | re.S)
        hit = m and re.search(r"(\d{1,3}(?:\.\d+)?)\s*%[^\n]{0,40}coverage|coverage[^\n%]{0,60}?(\d{1,3}(?:\.\d+)?)\s*%", m.group(1), re.I)
        if hit:
            return {"value": float(hit.group(1) or hit.group(2)), "source": layer.replace(".md", "") + " Testing Posture"}
    return {"value": 80, "source": "default"}


def read_tests(ws, intent_dir=None, settings=None):
    """The latest test run and coverage, from the first source that has each."""
    settings = settings or {}
    patterns = settings.get("testReports") or None
    out = {"unit": None, "e2e": None, "coverage": None, "coverageDetail": None, "failing": [], "updated": None,
           "sources": {}, "floor": None, "floorSource": None}
    stamps = []
    junit, js = junit_results(ws, patterns), json_results(ws)
    recorded = None
    for kind, label in (("unit", "Unit"), ("e2e", "Browser")):
        r = junit.get(kind) or js.get(kind)
        if not r:
            if recorded is None:
                recorded = recorded_results(intent_dir)
            r = recorded.get(kind)
        if r:
            out[kind] = {k: r[k] for k in ("passed", "failed", "total")}
            out["sources"][kind] = r["source"]
            out["failing"] += [f"{label}: {name}" for name in r["failing"]]
            if r.get("mtime"):
                stamps.append(r["mtime"])
    cov = coverage(ws, patterns)
    if cov:
        out["coverage"] = cov["detail"]["lines"]
        out["coverageDetail"] = cov["detail"]
        out["sources"]["coverage"] = cov["source"]
        stamps.append(cov["mtime"])
    floor = coverage_floor(ws, settings.get("coverageFloor"))
    out["floor"], out["floorSource"] = floor["value"], floor["source"]
    if stamps:
        out["updated"] = datetime.fromtimestamp(max(stamps), timezone.utc).isoformat()
    out["failing"] = out["failing"][:8]
    return out
