---
id: 263f1cdb-669c-4495-9dd1-bfe9c86ecf75
title: After a release or rebuild the app asks before restarting onto the new build, never restarts by itself
column: Done
order: 550
priority: urgent
parent: null
branch: after-a-release-or-rebuild-the-app-asks-bef
pullRequest: 647
createdAt: 2026-12-18T12:52:08.160Z
updatedAt: 2026-12-18T13:47:00.538Z
finishedAt: 2026-12-18T13:47:00.538Z
---

#644 (beny1993, self-merged, shipped in 2.77.0) made the running app restart itself within ~3s of a new build being installed (update.rebuilt in src/main/actions/update/rebuilt.ts, the install watch in main). On 2.78.0's release it restarted under the user's working agents and killed their running jobs. The user: "that was not good, my agents were doing something in the app ... after the release, the agent asks if I want to restart the app or not".

Wanted:
- No restart without the person's yes. Remove the self-restart on a new install. Keep #644's good part: at a launch the person chose, a pane host of another build is replaced and agents resume (replaceAtLaunch / pane.restore).
- After scripts/release.sh or scripts/rebuild.sh (and /rebuild) installs a build, the agent that ran it asks the person whether to restart now, saying what a restart ends: list the running workers and jobs (pane list, job list) so the person can choose a quiet moment. release.sh/rebuild.sh's last lines tell the agent to ask, not "restarts within seconds".
- On the person's yes in the same conversation, the agent can restart the app onto the new build through one sanctioned door (pick the cleanest: e.g. a `dashboard app restart` command the old build accepts from the newer command on disk only for this, or an app-side restart row the agent can trigger). It runs the quit's save steps, as #644's restart does. Nothing restarts on a no; the existing "Terminals run on another version · Ctrl+Shift+G" notice and a restart row stay for the person to do it later by hand.
- Restore workflow-rule-1 and updates-rule-1 to "never restart unless the person asks in the same conversation", with the sanctioned door as the only way an agent does it, and record the decision (why #644's automatic restart was reverted) with history lines. Update the running-app guard's message, the updates/panes/workflow docs, README, /rebuild and the release docs.
- Tests for the decision module (restart only on an explicit request); the guard still refuses a hand kill/replace.

<!-- comment 2026-12-18T13:03:59.903Z -->

Pull request #647 opened: Restart onto a new install only on the person's yes, through dashboard app restart https://github.com/naeemba/dashboard/pull/647

<!-- comment 2026-12-18T13:17:28.669Z -->

Review loop converged, ready to merge. 1 round: one-time restart guard (c90aff7d), app routing test split (255ddc5e), app-cli.ts split (da6113f3). Rejected: switching agent-facing text from the dashboard launcher to node $DASHBOARD_COMMAND (8 files, person-facing output has it unset). CI green on head.

<!-- comment 2026-12-18T13:47:00.498Z -->

Pull request #647 merged: Restart onto a new install only on the person's yes, through dashboard app restart https://github.com/naeemba/dashboard/pull/647
