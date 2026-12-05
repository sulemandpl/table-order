"""Sends this team's progress to the workshop's master dashboard, on the facilitator's laptop.

On only when aidlc-dashboard/settings.json has "master": {"send": true, ...} (the workshop kit). The
dashboard then, every SEND_SEC seconds:
- finds the master on the local network: it broadcasts a question on UDP DISCOVERY_PORT and the master
  answers, so nothing on this machine listens for connections and its firewall is never asked; or it
  uses "address" in the settings, when the network blocks the broadcast (/connect-master sets it);
- sends a summary of what this dashboard shows (stage, Bolt, timer, tests, tokens, delivery, the
  number check) to the master over HTTP, never through a proxy. No code or document leaves the machine.

Without a master, or with the setting off, it does nothing and the dashboard works as before.
`server.py . --find-master` checks the connection once and prints what it found.
"""
import json
import re
import socket
import subprocess
import threading
import time
import urllib.request
from datetime import datetime, timezone

DISCOVERY_PORT = 8801
HELLO = "AIDLC-MASTER?"
ANSWER = "AIDLC-MASTER"
SEND_SEC = 10
STATE = {"address": None, "sent": None, "error": None}  # what the page and --find-master report
_DIRECT = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # a proxy never sees the LAN


def settings(server, ws):
    m = server.dashboard_setting(ws, "master", None)
    return m if isinstance(m, dict) and m.get("send") else None


def team_name(ws):
    """The team, as the master shows it: the workshop sets git's user.name to "Team 1", "Team 2"…;
    the facilitator can rename it on the master (teams.json) without touching this machine."""
    try:
        r = subprocess.run(["git", "-C", ws, "config", "user.name"], capture_output=True, text=True,
                           encoding="utf-8", errors="replace", timeout=10)
        name = r.stdout.strip()
    except (OSError, subprocess.SubprocessError):
        name = ""
    return name or socket.gethostname()


def find_master(code, wait=2.0):
    """(host, port) of the master answering on this network, or None."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        s.settimeout(wait)
        msg = f"{HELLO}{code}".encode()
        for target in ("255.255.255.255", "127.0.0.1"):
            try:
                s.sendto(msg, (target, DISCOVERY_PORT))
            except OSError:
                pass
        deadline = time.time() + wait
        while time.time() < deadline:
            try:
                data, (host, _) = s.recvfrom(512)
            except socket.timeout:
                return None
            parts = data.decode("utf-8", "replace").split()
            if len(parts) >= 3 and parts[0] == ANSWER and parts[2] == code and parts[1].isdigit():
                return host, int(parts[1])
        return None
    except OSError:
        return None
    finally:
        s.close()


def parse_address(text, port):
    """"10.0.0.5", "10.0.0.5:8800" or "http://10.0.0.5:8800/" -> (host, port)."""
    text = re.sub(r"^https?://", "", text.strip()).strip("/")
    host, _, p = text.partition(":")
    return host, int(p) if p.isdigit() else port


def summary(snap, team, code):
    """What the master shows for this team, from this dashboard's own figures."""
    stages = [s for s in snap.get("stages") or [] if s.get("run") and not s.get("planSkip")]
    cur = next((s for s in stages if s["slug"] == snap.get("current")), None)
    bolt = snap.get("bolt") or {}
    bt = bolt if bolt.get("stageStart") else None
    activity = snap.get("activity") or ""
    flow = (snap.get("workflowStatus") or "").lower()
    if not snap.get("started"):
        status = "not-started"
    elif flow.startswith("completed"):
        status = "done"
    elif snap.get("paused"):
        status = "paused"
    elif activity.startswith("Idle"):
        status = "idle"
    elif re.search(r"Gate|Waiting|team|sign-off", activity, re.I):
        status = "waiting"
    else:
        status = "working"
    tests = snap.get("tests") or {}
    unit, e2e = tests.get("unit") or {}, tests.get("e2e") or {}
    dl = snap.get("delivery") or {}
    tok = snap.get("tokens") or {}
    return {
        "v": 1, "code": code, "team": team, "machine": socket.gethostname(),
        "sent": datetime.now(timezone.utc).isoformat(),
        "status": status, "activity": activity, "workflowStatus": snap.get("workflowStatus"),
        "stage": {"slug": cur["slug"], "num": cur["num"], "name": cur["name"]} if cur else None,
        "bolt": {"n": str(bolt.get("n")), "name": bolt.get("name"), "units": bolt.get("units") or [bolt.get("unit")],
                 "total": bolt.get("total"), "signoff": bool(bolt.get("signoff"))} if bolt else None,
        "timerSec": (bt or {}).get("stageActiveSec") if bt else (cur or {}).get("activeSec"),
        "target": (bt or {}).get("stageTimebox") if bt else (cur or {}).get("timebox"),
        "runSec": (snap.get("day") or {}).get("activeSec"),
        "runStart": (snap.get("day") or {}).get("runStart"),
        "lastEvent": snap.get("lastEvent"),
        "stages": [{"slug": s["slug"], "num": s["num"], "name": s["name"], "status": s["status"],
                    "sec": s.get("activeSec"), "questions": s.get("questions"), "answered": s.get("answered"),
                    "rounds": s.get("rounds"), "reviews": s.get("reviews")} for s in stages],
        "tests": {"unit": unit.get("total"), "e2e": e2e.get("total"),
                  "failed": (unit.get("failed") or 0) + (e2e.get("failed") or 0),
                  "passed": (unit.get("passed") or 0) + (e2e.get("passed") or 0),
                  "coverage": tests.get("coverage")} if unit or e2e else None,
        "tokens": {"total": tok.get("total"), "cost": tok.get("cost"),
                   "byModel": {m: v.get("total") for m, v in (snap.get("tokensByModel") or {}).items()}} if tok else None,
        "delivery": dict({k: dl.get(k) for k in ("stories", "units", "bolts", "issues", "review", "boltCycle", "perStory")},
                         aiPct=(dl.get("aiAcceptance") or {}).get("pct")) if dl else None,
        "check": {"ok": (dl.get("check") or {}).get("ok"), "problems": len((dl.get("check") or {}).get("problems") or [])}
                 if dl.get("check") else None,
    }


def send(host, port, data):
    body = json.dumps(data).encode()
    req = urllib.request.Request(f"http://{host}:{port}/api/report", data=body, method="POST",
                                 headers={"Content-Type": "application/json", "X-Workshop-Code": data["code"]})
    with _DIRECT.open(req, timeout=5) as resp:
        resp.read()


def _target(m, known):
    """Where to send: the address in the settings, else the master found on the network."""
    port = int(m.get("port") or 8800)
    if (m.get("address") or "").strip():
        return parse_address(m["address"], port)
    return known or find_master(str(m.get("code") or ""))


def run(server, ws):
    """The sender, for the dashboard's life: quiet when there is no master to send to."""
    known, fails = None, 0
    while True:
        m = settings(server, ws)
        if not m:
            time.sleep(30)
            continue
        try:
            known = _target(m, known)
            if not known:
                STATE.update(address=None, error="no master found on this network")
                time.sleep(15)
                continue
            snap = server.safe_snapshot(ws, wait=20)
            if snap.get("warming") or not snap.get("stages"):
                time.sleep(SEND_SEC)
                continue
            send(*known, summary(snap, team_name(ws), str(m.get("code") or "")))
            STATE.update(address=f"{known[0]}:{known[1]}", sent=datetime.now(timezone.utc).isoformat(), error=None)
            fails = 0
        except (OSError, ValueError) as exc:
            fails += 1
            STATE.update(error=f"{type(exc).__name__}: {exc}"[:200])
            if fails >= 3:
                known, fails = None, 0  # the master moved, or restarted on another address: look again
        time.sleep(SEND_SEC)


def start(server, ws):
    threading.Thread(target=run, args=(server, ws), daemon=True).start()


def check(server, ws):
    """--find-master: one try, in words, for the team or the facilitator. Exit code 0 when it worked."""
    m = server.dashboard_setting(ws, "master", None)
    if not isinstance(m, dict) or not m.get("send"):
        print("Sending to the master is off: aidlc-dashboard/settings.json has no \"master\": {\"send\": true}.")
        return 1
    where = _target(m, None)
    if not where:
        print("No master found on this network. Check that this laptop is on the same Wi-Fi as the facilitator's, "
              "and that the master is running. If it is, ask the facilitator for its address and run "
              "/connect-master <address> in Claude Code.")
        return 1
    print(f"Master found at {where[0]}:{where[1]}.")
    try:
        snap = server.safe_snapshot(ws, wait=None)
        send(*where, summary(snap, team_name(ws), str(m.get("code") or "")))
    except (OSError, ValueError) as exc:
        print(f"But sending to it failed: {exc}. The facilitator's firewall may block it: ask them to allow "
              "incoming connections for Python, then try again.")
        return 1
    print(f"Sent: the master now shows \"{team_name(ws)}\". The dashboard keeps sending every {SEND_SEC} seconds while it runs.")
    return 0
