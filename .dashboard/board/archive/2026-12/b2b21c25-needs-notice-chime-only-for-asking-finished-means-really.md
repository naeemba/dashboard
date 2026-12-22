---
id: b2b21c25-0822-468a-9087-ff796a6796f3
title: "Needs notice: chime only for asking; finished means really finished, clears once main reads the report, names the task"
column: Done
order: 598.5
priority: medium
parent: null
branch: needs-notice-chime-only-for-asking-finished
pullRequest: 699
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-22T10:25:44.114Z
updatedAt: 2026-12-22T11:06:02.743Z
finishedAt: 2026-12-22T11:05:46.954Z
---

The top-right needs notice (PR #697) is right for asking panes but wrong in timing and naming for finished workers (user, 2026-12-22). Today a worker's Stop hook marks the pane 'done' at once (page.ts markersById), so the notice says "has finished" and chimes; it stays until you visit the pane or the worker runs again.

Want:
1. The chime plays only for an asking need (a question, a permission, main's ask). A finished worker still shows the notice and the green tab, silently.
2. "has finished" only on the real finish: the same verdict that decides main's stop notice (src/main/workers/stop-notices.ts: STOP_GRACE_MS, paused on its own background work such as a CI wait, a report sent). A turn that ends paused on a job or CI wait is not finished.
3. A finished worker's need clears once its report has reached main and main has read it (the app already knows when main took the report, see done-report.ts / stop-notices), not only when you click into the pane.
4. The notice names the task: the card title, else the pane's first prompt (e.g. "/pr-loop 697"), falling back to the shell title. The desktop banner for the same need names it the same way.

Out: auto-fading finished notices (not wanted for now).

Decisions in modules with tests (needs-notice.ts, waiting.ts); the view checked by hand. Docs: the feature README and a decision entry for what changed.

<!-- comment 2026-12-22T10:35:42.925Z -->

Pull request #699 opened: Needs notice: chime only for asking, finished on main's stop verdict https://github.com/naeemba/dashboard/pull/699

<!-- comment 2026-12-22T10:47:30.834Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed a held stop being marked finished twice when the notice went to no main (6e199e43f) and added a test for the gate on a worker not dispatched by main (3fca52f0a). The re-review left nothing open. CI is green on the head commit. The view still needs its hand check in the app.

<!-- comment 2026-12-22T11:04:15.330Z -->

Ask 4 follow-up, 9559f0218: the insta-experiences 0:2 notice showed the shell title because that worker had no card and the app relaunched after it started; main kept task names only in memory and restore named only card panes. The name now rides with the saved worker screen and terminal conversation and comes back on restore. Tests in restore, claude-resume, screen-workers, dispatch. pnpm check passes, CI green. Ready to merge; a pane already running unnamed stays so until restarted.

<!-- comment 2026-12-22T11:05:46.590Z -->

Pull request #699 merged: Needs notice: chime only for asking, finished on main's stop verdict https://github.com/naeemba/dashboard/pull/699

<!-- comment 2026-12-22T11:06:02.671Z -->

Pull request #699 merged: Needs notice: chime only for asking, finished on main's stop verdict https://github.com/naeemba/dashboard/pull/699
