---
description: Add the live AI-DLC dashboard to this workshop project, open it in the browser and check it works
---

Add the live AI-DLC dashboard to this project. This is the workshop's own setup step; the person typed `/add-dashboard`.

1. Make a temporary folder **outside** this project, in your scratchpad if you have one. Call it `<temp>`.
2. Get the workshop repository into `<temp>/kit`:
   - `GIT_TERMINAL_PROMPT=0 git clone --depth 1 https://gitlab.dplit.com/waqas.f/dpl-axian-aidlc.git <temp>/kit` (the variable makes git fail at once instead of waiting for a password you can't type);
   - if that is refused, try `GIT_TERMINAL_PROMPT=0 git clone --depth 1 git@gitlab.dplit.com:waqas.f/dpl-axian-aidlc.git <temp>/kit`;
   - if neither works, the person has no access to the repository. Ask them for the path of `aidlc-dashboard-kit.zip` (the facilitator hands it out), and unzip it into `<temp>/kit/dashboard/`.
3. Read `<temp>/kit/dashboard/INSTALL-WITH-CLAUDE.md` and follow it from its step 1.

Say one short line to the person before you start: "Adding the live dashboard from the workshop repository."
