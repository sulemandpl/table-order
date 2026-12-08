# Table Order v2: setting up the exercise

How to switch on the v2 exercise on a team machine, keep everything from v1,
and open the dashboard. It takes about 10 minutes.

Your workshop run is called **v1** below, and this follow-up **v2**.
Finish v1 first, then take its screenshots and write up its part of
`JOURNEY.md` (the README's "Before you start: v1 is done").

---

## What is kept from v1

Nothing from v1 is deleted or overwritten:

| What | Where it stays |
|---|---|
| v1's documents, mockups, questions and audit trail | `table-order/aidlc/spaces/default/intents/<v1 folder>/`. v2 gets its own folder beside it. |
| v1's Bolts 1–4 and their figures (cycle times, lines, tests, issues, AI lines accepted, tokens) | The dashboard history, `table-order/aidlc-dashboard/.history/`. The v2 dashboard copies it once, on its first start, to your user cache folder (`~/.cache/aidlc-dashboard/history/`, or `%LOCALAPPDATA%\aidlc-dashboard\history\` on Windows) and keeps its history there from then on, outside the project. It shows them in its **v1** view. |
| v1's last test results and coverage | Kept by the dashboard for the v1 view, even after v2 runs its own tests. |
| v1's code and tests | In git, tagged `v1-workshop` (step 3). v2 only changes v1 code where the team chooses to. |
| The app's data (tables, menu, orders) | `table-order/data/`. v2 only adds to it. Step 3 also keeps a copy. |

---

## 1. Put the new files in place

The kit holds only what a team machine needs to start v2. Every path inside it
starts from your `aidlc-workshop` folder (the one holding `SETUP.md` and
`table-order/`), so unzipping it there puts each file in its place.

1. **Download the kit:**
   https://gitlab.dplit.com/waqas.f/dpl-axian-aidlc-exercise/-/raw/main/V2%20Scope/table-order-v2-kit.zip?inline=false
   Save it in your `aidlc-workshop` folder.
2. **Check the project rules first.** If your team changed
   `table-order/aidlc/spaces/default/memory/project.md` during v1, copy it
   aside now; the kit replaces it, and you merge your team's lines back in
   afterwards. If you never changed it, let it be replaced.
3. **Stop the dashboard** if it is running: press **Ctrl+C** in its terminal.
4. **Unzip the kit into the `aidlc-workshop` folder**, replacing existing files:
   - **macOS:**
     ```
     cd path/to/aidlc-workshop
     unzip -o table-order-v2-kit.zip
     ```
   - **Windows (PowerShell):**
     ```
     cd path\to\aidlc-workshop
     Expand-Archive table-order-v2-kit.zip -DestinationPath . -Force
     ```
5. **Check it landed:** `table-order/ideas/table-order-v2/IDEA.md` and
   `table-order/V2 Scope/V2-SETUP.md` should now exist.

What the kit puts where. Unzipping does all of this; to copy by hand instead,
put each file where the table says.

| Path in the kit | What it is | Existing or new |
|---|---|---|
| `table-order/aidlc/spaces/default/memory/project.md` | The project rules with the v2 rules added | Replaces the file (see item 2 above) |
| `table-order/ideas/table-order-v2/IDEA.md` | The v2 brief, where AI-DLC reads it | New folder, new file |
| `table-order/V2 Scope/V2-SETUP.md`, `GUIDE.md`, `V2-BRIEF.md`, `JOURNEY-TEMPLATE.md` | This guide, the team guide, a copy of the brief to read, and the template for `JOURNEY.md` | New folder, new files |
| `table-order/aidlc-dashboard/` (every file except `settings.json`) | The dashboard with the **v1 / v2** switch. Your `settings.json`, `.history/` and `stage-times/` are kept; the history moves to your user cache folder by itself. | Replaces the files |

## 2. Restart the dashboard

The updated dashboard only takes effect once restarted. Start it **before** v2
runs its first tests, so it files v1's last test results under v1.

1. If the dashboard is running, go to its terminal and press **Ctrl+C**.
2. Start it again from the `table-order` folder:
   - **macOS:**
     ```
     cd path/to/aidlc-workshop/table-order
     aidlc-dashboard/dashboard.sh
     ```
   - **Windows:**
     ```
     cd path\to\aidlc-workshop\table-order
     aidlc-dashboard\dashboard.cmd
     ```
3. A browser window opens at **http://127.0.0.1:8787/**. If it doesn't, open
   that address yourself. Drag it to the second screen and make it full screen
   (**Cmd+Ctrl+F** on macOS, **F11** on Windows).
4. Leave that terminal open while you work.

At this point the dashboard still shows v1, exactly as it ended.

## 3. Make v1 a safe point

Open a second terminal (leave the dashboard's running) and go to the
`table-order` folder, then run:

```
git add -A
git commit -m "Table Order v1, signed off"
git tag v1-workshop
```

Then keep a copy of the app's data:
- **macOS:** `cp -R data data-v1`
- **Windows:** `Copy-Item data data-v1 -Recurse`

`data-v1/` stays on this machine only, because git ignores database files. If
your v2 tests need v1's data (for example to test the upgrade from v1), give
them a committed copy of their own, such as `test/fixtures/v1-table-order.sqlite`,
and add the line `!test/fixtures/*.sqlite` to the end of `.gitignore`. Bolts
built in parallel run in git worktrees, which hold only committed files, so a
test that reads `data-v1/` fails there.

## 4. Switch on v2

1. In the same terminal, still in the `table-order` folder, start Claude Code
   as in v1: type `claude`. If Claude Code was already open, type `/exit` and
   start it again, so it reads the new project rules. Set the model as in v1:
   `/model` → **Opus**, then `/effort high`.
2. Type:
   ```
   /aidlc Build Table Order v2 from ideas/table-order-v2/IDEA.md
   ```
3. AI-DLC asks these questions before the first stage. Give these answers:

   | AI-DLC asks | Answer (Recommended) |
   |---|---|
   | "Work is already in progress on: … What should I do?" (Part of the active work / Separate new piece of work / Reshape the active work) | **Separate new piece of work** |
   | "I'd run the "dpl-workshop" plan for: … Do you want me to go ahead with it, use a different plan, or tailor one to this task?" | **Go ahead with the "dpl-workshop" plan** |
   | "I've created [N] questions at … How would you like to answer them?" (Guide me / I'll edit the file / Chat) | **Guide me**, as in v1 |

   - If your v1 run was already finished, AI-DLC may not ask the first
     question. Go straight to the next one.
   - If "Part of the active work" is picked by mistake, the AI checks once
     before going ahead: choose **Separate new piece of work** there.
   - `GUIDE.md` in `table-order/V2 Scope/` shows the first two questions in
     full.
4. From here, answer each stage's questions and approve each stage, as in v1.
   The brief (`V2-BRIEF.md`) says what to pick, and `GUIDE.md` says how to
   change the plan, the rules or v1's design along the way.

Within a few seconds the dashboard switches to v2. At the top, it now shows
**v1** and **v2 ● live**.

### The stages v2 runs through

v2 runs the same stages as v1, with one new one: **Reverse Engineering**, where
the AI reads your v1 code before planning anything.

| # | Stage | What happens |
|---|---|---|
| 1.1 | Intent Capture | Pick your features (at least 2 from each list) and set what success means. |
| 1.4 | Scope Definition | Confirm the features, choose which v1 screens get the new look and which v1 behaviours may change, and set the build order. |
| **2.1** | **Reverse Engineering (new in v2)** | The AI reads your v1 code and writes a code knowledge base (see below). |
| 2.3 | Requirements Analysis | Requirements for the new features, built on what the v1 code already does. |
| 2.4 to 2.9 | User Stories, Refined Mockups, Domain Design, Units Generation, Contract Design, Delivery Planning | As in v1, numbering v2's Units and Bolts from 5. |
| 3.1, 3.5, 3.6 | Functional Design, Code Generation, Build and Test | Your Bolts, built in the order your team planned at Delivery Planning, in sequence or in parallel, with no time limit. |

### Reverse Engineering: what to expect

- **When:** straight after you approve Scope Definition. On the dashboard it
  is stage **2.1**.
- **What it does:** a developer agent reads the v1 app's own code (`server/`,
  `client/`, `tests/` and `e2e/`) and skips libraries, build output, test
  results, the database file, the dashboard and AI-DLC's own files. It runs no
  tests and changes no code.
- **How long:** about 5 to 10 minutes. It asks you nothing on a first scan.
- **What it writes:** nine documents in
  `table-order/aidlc/spaces/default/codekb/table-order/`: a business overview,
  the architecture (with diagrams), the code structure, the API, the
  components, the technology stack, the dependencies, a code quality
  assessment, and a record of when the scan ran. Every later stage reads them.
- **What to check before you approve:**
  - where v2 will have to change v1 code, listed in `architecture.md`;
  - the risks in `code-quality-assessment.md`. Typical ones for Table Order:
    - database rules that only an extra migration can widen;
    - v1 allowing one line per dish in an order, which dish options need to
      change;
    - order status changes that aren't timed;
    - v1 browser tests that will need updating after the new look.
- **If the AI asks about an existing knowledge base** (for example when you
  run the stage again), choose **Reuse existing knowledge base** when the v1
  code hasn't changed since, and **Full rescan** otherwise.
- **Then:** approve it, and Requirements Analysis plans the new features on
  top of what the scan found.

## 5. Using the dashboard with v1 and v2

v1 and v2 each have their own view, switched from the dashboard's header:

- **v2 ● live** is the work under way. It shows **only v2's own** Units and
  Bolts (5 onwards), with v2's own figures: stories, tests, issues, AI lines
  accepted, cycle times and tokens. Its clocks run and its panels update live.
- **v1** opens v1 as it ended: every stage and its times, the **4 Units and
  4 Bolts, all done**, with all their figures, v1's last test results, its
  tokens and its files. Nothing moves on this view. Click **v2 ● live** (or
  "Back to the current work") to go back.
- **Browse files** shows the brief and documents of the version on screen. For
  v2 that is `IDEA.md`.
- To open v1 directly, use
  `http://127.0.0.1:8787/?intent=<v1 folder name>`. The v1 folder name is the
  date v1 started followed by `-table-order`, for example `261208-table-order`;
  type `/aidlc intent` in Claude Code to list both folder names.

If your team later goes back to v1 with `/aidlc intent <v1 folder name>`, v1
becomes **live** again and v2 is shown as it stood.

What it looks like (from a rehearsal run):

**v2 live:** only v2's Bolts 5–7, with v2's own figures.

![Dashboard: v2 live, with only v2's Units and Bolts](screenshots/dashboard-v2-live.png)

**v1, as it ended:** Bolts 1–4, all done.

![Dashboard: v1 as it ended](screenshots/dashboard-v1-as-it-ended.png)

## 6. Hand in your work

**Due: Friday 11 December 2026, end of day.**

You hand in through **your own git repository**: your full code, your
AI-DLC records, `JOURNEY.md` and your screenshots, pushed there, and its link
emailed to **waqas.f@dplit.com**. A repository without the code is not a
complete hand-in.

Your hand-in is judged on four things, with equal weight: **a working
product**, your team's **understanding of the AI-DLC process**, **your
journey** through it in v1 and v2, and **efficient execution**: how well you
used AI-DLC's sequential and parallel Bolts. The README's "Handing in your work" says
what each one covers. Anyone on the team may be asked about any stage.

### Finish JOURNEY.md

`JOURNEY.md`, at the top of `table-order/`, is your team's account of the
journey. If you haven't started it, copy `table-order/V2 Scope/JOURNEY-TEMPLATE.md`
to `table-order/JOURNEY.md`. Fill in both v1 and v2:

1. **The journey at a glance:** every stage you went through, in order, what
   came out of it and how long it took. The dashboard's **v1** and **v2**
   views show each stage's time.
2. **Stage by stage:** what the stage is for, your key decisions and why, what
   its review found and how it was fixed, and whether you approved it first
   time. Link to the stage's documents in
   `aidlc/spaces/default/intents/<v1 or v2 folder>/`.
3. **Units and Bolts:** how the work was split, which Bolts you built in
   sequence and which in parallel, why, and what each sign-off checked.
4. **Testing:** the tests, the bugs they caught, and the manual test cases.
5. **What you learnt,** and what you would do differently.

### Take the screenshots

Take each screenshot with its window full screen: on macOS press
**Cmd+Shift+3**, on Windows press **Win+Shift+S** and choose full screen. Save
them in `table-order/screenshots/` (the v1 ones from before you started v2 are
already in `screenshots/v1/`):

| Screenshot | How | Save it as |
|---|---|---|
| The app | Every new or changed screen, including your X-factors, with the app running at http://localhost:3000 | `screenshots/v2/app-<screen>.png`, for example `app-menu.png` |
| Dashboard, v1 view | Click **v1** at the top of the dashboard: the 4 Units and Bolts, all done | `screenshots/dashboard-v1.png` |
| Dashboard, v2 view | At the final sign-off, with v2's Units and Bolts, the delivery strip, tests and coverage showing | `screenshots/dashboard-v2.png` |

Screenshots along the way help tell your journey: add any you took at an
approval gate, of Reverse Engineering's findings, or while Bolts were built
in parallel, in `screenshots/journey/`.

### Push to your team's repository

1. **Create an empty repository** for your team, for example on GitLab, with no
   README. Give **waqas.f@dplit.com** read access (Reporter or above on
   GitLab).
2. In a terminal in the `table-order` folder, commit everything and push it,
   with the `v1-workshop` tag (put your repository's address in place of
   `<your repository URL>`):

   ```
   git add -A
   git commit -m "Table Order v2 - <team name>"
   git remote add origin <your repository URL>
   git push -u origin HEAD:main
   git push origin v1-workshop
   ```

   This pushes your code, your AI-DLC records for v1 and v2, `JOURNEY.md`,
   the dashboard and the `screenshots` folder. Installed libraries, build output, test
   output and the database stay out (the project's `.gitignore` leaves them
   out). The same commands work on macOS and Windows.
3. Open the repository in the browser and check that the code, `JOURNEY.md`,
   the `aidlc/spaces/default/intents/` folders for v1 and v2, and the
   `screenshots` folder are all there.

### Send the link

| | |
|---|---|
| **To** | waqas.f@dplit.com |
| **Subject** | `Table Order v2 - <team name>` |
| **Email text** | Your team name, the names of everyone in the team, and the link to your repository |

### Demo

After the hand-in, a **5-minute demo** is scheduled with each team in the
following week, then a few minutes of questions:

| Time | What to show |
|---|---|
| 1 minute | **Your journey:** the stages you went through in v1 and v2, and the one decision that shaped v2 most. |
| 3 minutes | **The product:** your new features and X-factors running in the app. |
| 1 minute | **The dashboards:** the v1 view and the v2 view, and what their figures say about how the build went. |
| Q&A | **The AI-DLC process:** questions to any team member on any stage. |

---

## If something goes wrong

| Problem | Fix |
|---|---|
| The browser doesn't open | Open http://127.0.0.1:8787/ in Chrome yourself. |
| "Port 8787 is in use" | The old dashboard is still running. Close its terminal, or press Ctrl+C in it, then start it again. |
| No v1 / v2 switch at the top | v2 hasn't started yet (step 4), or the old dashboard is still running (step 2). |
| The v2 view shows v1's Bolts 1–4 too | The dashboard wasn't updated: unzip the kit again (step 1) and restart the dashboard (step 2). |
| The v1 view says "No test run yet" | The updated dashboard first ran after v2's tests had replaced v1's results. v1's other figures are still there. |
| "No AI-DLC project in …" or "Workspace not found" | Start the dashboard from inside `table-order`: the message names the folder to `cd` into. |
| `git commit` says "Please tell me who you are" | Run `git config user.name "Team <name>"` and `git config user.email "<your email>"`, then run the commit again. |
| `git commit` says "nothing to commit" | v1 was already committed. Run `git tag v1-workshop` on its own. |
| `git remote add` says "remote origin already exists" | Run `git remote set-url origin <your repository URL>` instead, then push. |
| `git push` is refused | Check the repository is empty and that you can sign in to it; on GitLab, a personal access token with `write_repository` works as the password. |
| You want to look at v1's code without losing v2 | `git switch -c look-at-v1 v1-workshop` shows v1; `git switch -` brings you back to v2. Commit or stash v2 changes first. |
| You need v1's data back | Stop the app, then copy the files in `data-v1/` back over `data/`. This throws away every order, menu change and rating made in v2. |
| Anything else in AI-DLC | Type `/aidlc --doctor` in Claude Code: it checks the setup and says what to fix. |
