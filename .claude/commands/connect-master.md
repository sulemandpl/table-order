---
description: Point this team's dashboard at the facilitator's master dashboard, by its address
argument-hint: <address, e.g. 192.168.1.20>
---

Connect this team's live dashboard to the workshop's master dashboard at this address: $ARGUMENTS

Use this only when the dashboard can't find the master by itself (the facilitator gives the address).

1. If no address was given above, ask the person for the address the facilitator shows on the master (for example `192.168.1.20`), then go on.
2. In `aidlc-dashboard/settings.json`, set `"address"` inside the `"master"` block to that address, as text (`"192.168.1.20"`). Change nothing else, and keep the file valid JSON. If the file has no `"master"` block, say that this project's dashboard isn't the workshop kit and stop.
3. Check it: run `python3 -I aidlc-dashboard/server.py . --find-master` (on Windows, if `python3` doesn't run, use `py -3` instead).
   - It prints `Master found at …` and `Sent`: tell the person the team now shows on the facilitator's master, and that their running dashboard keeps sending by itself. It needs no restart.
   - Otherwise tell them what it printed, word for word, and that the facilitator should check this laptop is on the same Wi-Fi as theirs.

To go back to finding the master by itself, set `"address"` back to `""`.
