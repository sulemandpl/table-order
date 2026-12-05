# AI-DLC Dashboard — Setup for Developers

The dashboard shows where AI-DLC work stands in this project:
- every stage, with its elapsed time;
- every Unit and Bolt;
- the documents produced;
- where each teammate is, live.

It works with any language or stack. It lives in the project's `aidlc-dashboard/` folder, so you get it with a normal `git pull`.

There are two things to run on your machine:

| What | Why | When |
|---|---|---|
| **The reporter** | Shares your AI-DLC progress with the team | Always, while you work with AI-DLC |
| **The dashboard** | Shows the project and the team in your browser | Whenever you want to look |

---

## 1. One-time setup

1. **Python 3:** run `python3 --version` on Mac, or `py -3 --version` on Windows. If it isn't installed, get it from https://www.python.org/downloads/. On Windows, tick "Add python.exe to PATH" during install.
2. **Git:** run `git --version`. If it isn't installed, get it from https://git-scm.com/downloads.
3. **Your git name:** run `git config user.name`. The team sees you by this name. If it's empty or wrong, set it:
   `git config --global user.name "Your Name"`
4. **Access to the project's GitLab:** you need to be able to push to it, as you do for your code. Nothing else to set up: no new accounts, keys or servers.
5. **Pull the project:** run `git pull`. The `aidlc-dashboard/` folder arrives with it.

---

## 2. Start the reporter (every time you start work)

Open a terminal in the project folder and run:

| Mac | Windows |
|---|---|
| `aidlc-dashboard/reporter.sh` | `aidlc-dashboard\reporter.cmd` |

**Leave that window open while you work.** You'll see a line each time your progress is shared, for example:

```
Sharing AI-DLC progress for Ali Khan to origin (branch aidlc-progress/ali-khan). Ctrl+C to stop.
10:42:23 shared: Fix refund rounding · Code Generation · open
```

**What it does:**
- Whenever your AI-DLC records change (a stage starting or finishing, a Unit, an approval), it pushes **only your AI-DLC records** (the `aidlc/` folder) and a short progress note to **your own branch**, `aidlc-progress/<your git name>`. It checks every 30 seconds.
- It also checks in at least every 5 minutes, so the team knows you're still there.

**What it never does:**
- touch your code;
- touch your working branch;
- touch your staged changes;
- touch your files.

It builds its commit from the records alone and pushes only to your `aidlc-progress/` branch. You still push your code yourself, when your Bolt or Unit is done, exactly as now.

**To stop it:** press **Ctrl+C** in its window. Your last update stays visible to the team, marked with how long ago it was.

---

## 3. Open the dashboard (whenever you want)

Open a second terminal in the project folder and run:

| Mac | Windows |
|---|---|
| `aidlc-dashboard/dashboard.sh` | `aidlc-dashboard\dashboard.cmd` |

It opens http://localhost:8787/ in your browser. Leave the terminal open while you use it, and press Ctrl+C there to stop it. If port 8787 is busy, add `--port 8790`.

**What you'll see:**
- **Stage map:**
  - every stage, with its elapsed time;
  - "↺3" when a stage was gone through 3 times (click it to see each pass);
  - greyed "🔒 skipped for this project" for stages the team skips.
- **Now:** the stage being worked on, with its live timer.
- **The name at the top:** the AI-DLC piece of work the dashboard shows. A project runs `/aidlc` once, and new requirements, Units and Bolts are added inside it.
- **Team:** a one-line strip above Now running, with each teammate's name, stage, status and last update. Click it to open the full table (piece of work, Unit / Bolt, time); it remembers whether you left it open.
  - **When it shows "No team":** nobody else is running the reporter.
  - **How current it is:** the dashboard reads everyone's branches every 45 seconds, so the view is about a minute behind at most.
- **Units & Bolts:** each Unit (named as in `unit-of-work.md`) with its total time, then every Bolt that works on it, then that Unit's stage runs in each Bolt. A Unit changed again in a later Bolt shows both Bolts. A Bolt that builds two Units appears under each, marked "also …", with that Unit's own time.
- **Documents (Browse files):**
  - what AI-DLC wrote, stage by stage;
  - **Code changes in this work:** every code file the current bug fix or feature added (🆕), changed (✎) or deleted (🗑), with lines added and removed, live before anything is committed;
  - every earlier piece of work's documents and code changes, latest first;
  - App code, each file tagged with the work that last changed it.
  
  Click a changed file to see only what changed (added lines green, removed red), or "Show whole file".
- **Delivery, for work with no Bolts** (a bug fix, a small change): its own 🐞 row in the Bolt table, and the boxes show the project so far.

---

## 4. Check it's working

1. Start the reporter and wait for the "shared:" line.
2. Open the dashboard. Your own row appears in the Team section once a teammate is also reporting. Until then you'll see "No team".
3. Ask a teammate whether they can see you, or look in GitLab for the branch `aidlc-progress/<your git name>`.

---

## 5. If something goes wrong

| What you see | What to do |
|---|---|
| `not shared this time: ... could not read from remote` | Check you can `git pull`/`git push` normally (VPN, credentials). The reporter tries again every 30 seconds. |
| `No AI-DLC project here` | Run the command from the project folder (the one with `aidlc/` in it). |
| `Python 3 is needed` | Install Python 3 (step 1), then open a new terminal. |
| Team section says "team branches not reachable" | Your dashboard can't fetch from GitLab: check your connection and credentials. |
| A teammate's row says "35 min ago" | Their reporter isn't running, or their machine is offline. |
| The project's main remote isn't called `origin` | Add `"teamRemote": "<name>"` to `aidlc-dashboard/settings.json`, or start both with `--remote <name>`. |

---

## Settings (shared, in `aidlc-dashboard/settings.json`)

| Setting | Meaning | Default |
|---|---|---|
| `skippedForProject` | Stages the team skips for the whole project (names or slugs) | none |
| `teamRemote` | The git remote that holds everyone's `aidlc-progress/` branches: a remote name or a URL. `--remote` at start-up overrides it for that run | `origin` |
| `fetchSeconds` | How often the dashboard reads the team's branches | 45 |
| `showPlanSkips` | `true` greys out the stages a piece of work's plan skips | `false` |
| `testReports` | Where your test tools write their reports, as globs, e.g. `["build/test-results/**/*.xml", "coverage/lcov.info"]` | looked for automatically |
| `coverageFloor` | The coverage % the dashboard checks against | the Testing Posture's figure, else 80 |
| `verifyDelivery` | The Delivery self-check (see below). `false` turns it off | `true` |
| `autoCheckNumbers` | Runs the self-check automatically after every AI-DLC stage and every finished feature or bug fix, and has the AI fix anything wrong or missing (see below). `false` turns it off and takes its hook out | `true` |

**The Delivery self-check** runs by itself, and what it finds is fixed by itself; nobody needs to ask for it.
- **What it checks:** every Bolt, Unit and bug row, added up, against the boxes above them; the test counts against the dashboard's test history and the latest full test reports; Lines of code against the Bolts' and bug fixes' lines; AI lines accepted; and each piece of work's tokens against the whole project's.
- **When it runs:** live in the dashboard, and, with `autoCheckNumbers` on, automatically after every AI-DLC stage (approved, completed or skipped) and every Unit sign-off, in the AI's own session.
- **How it is fixed:** when the numbers don't add up, the check hands the problems to the AI (Claude Code), which must fix the dashboard and re-run the check until it passes before the work goes on.
- **How it is wired:** the dashboard and the reporter add a hook to the project's `.claude/settings.json` when they start (`aidlc-dashboard/numbers_hook.py`). That file is shared through git, so every teammate on the project gets it; Claude Code picks it up in its next session. Nothing shows in the dashboard's header.
- **From a terminal:** run `aidlc-dashboard/dashboard.sh --check` (`dashboard.cmd --check` on Windows). It prints the result and exits 1 when something doesn't add up.

**Test numbers and coverage** work with any stack. The dashboard reads the reports your test tools already write:
- JUnit XML (pytest `--junitxml`, Maven Surefire, Gradle, .NET, Go via go-junit-report, Jest/Vitest/Playwright junit reporters …);
- Jest/Vitest and Playwright JSON;
- Cobertura, JaCoCo, lcov or Istanbul coverage.

With no reports, it shows the counts AI-DLC recorded, and says so. Next to each number, the dashboard names the file it came from.

Logged times are kept in `aidlc-dashboard/stage-times/<your git name>.json`, one file per person, so committing them never clashes with a teammate's. Your dashboard only ever adds to your own file, and it reads everyone's. Commit your file with your code as usual.

**Added to a project that was already under way?** Most numbers come from AI-DLC's records, git and the test reports, so past work shows complete from the first start. That covers stages and times, stories, Units, Bolts, review findings, tests, coverage and tokens.
- **Lines of code per Bolt:** when the dashboard didn't see a Bolt being built, every Bolt's and bug fix's lines come from git. Each line goes to the work whose commit last changed it, so they still add up to Lines of code.
- **Three numbers are measured only while the dashboard runs,** so for earlier work they start on the install day:
  - issues found by tests (0);
  - % passed first time (100%);
  - AI lines accepted ("not measured").
- **Which piece of work is current:** on a fresh clone, before you've run AI-DLC, the dashboard follows the piece of work with the latest AI-DLC activity.
