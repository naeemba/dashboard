---
id: 7a293452-24ec-45b2-8bfa-bdcda33b58b0
title: A restart onto a new build leaves sudo working in the app's terminals
column: Done
order: 16.915422885572138
priority: high
parent: null
branch: a-restart-onto-a-new-build-leaves-sudo-work
pullRequest: 648
createdAt: 2026-12-19T16:00:01.097Z
updatedAt: 2026-12-19T16:31:53.101Z
finishedAt: 2026-12-19T16:31:53.101Z
---

Since the 2.78.0 auto-restart (12-18 16:09 local), sudo fails in every terminal of the app: "The 'no new privileges' flag is set, which prevents sudo from running as root."

Found: the running Dashboard process has NoNewPrivs: 1 in /proc/<pid>/status, and every pane host, shell and Claude under it inherits it. A screen host started by the earlier app instance on 12-17 has 0. The relaunched app came from Electron's app.relaunch(). The likely mechanism, not yet confirmed in source: Chromium's LaunchProcess on Linux sets PR_SET_NO_NEW_PRIVS unless the caller passes allow_new_privs, and Electron's relauncher does not.

app.relaunch() is still called in src/main/actions/update/update-actions.ts (lines 120 and 171): `dashboard app restart` and the Linux updater would both do it again.

Done when: a restart starts the new app as a detached child process that has no NoNewPrivs (e.g. child_process.spawn of the executable with its arguments, detached and unref'd, before the quit), on Linux at least. Check by hand: after `dashboard app restart`, `grep NoNewPrivs /proc/self/status` in a terminal pane reads 0 and `sudo -v` works. Should land before 2.78.1, whose install still auto-restarts once.

<!-- comment 2026-12-19T16:19:21.421Z -->

Pull request #648 opened: Restart on Linux without the no-new-privileges flag, so sudo works https://github.com/naeemba/dashboard/pull/648

<!-- comment 2026-12-19T16:30:21.197Z -->

Review loop: floor-addressed after 2 rounds, CI green on head. Round 1 fixed relaunch.ts to wait for the old process to die rather than pipe EOF (298c499d) and to inherit stdout/stderr (eaa9abbb); rejected the CodeQL shell-injection alerts (the -c script is constant, the path and args are separate argv entries). Round 2 found nothing above low. Still open (low): relaunch.test.ts:14 kills the old app and the polling shell only on the happy path, so a failed run leaves node and /bin/sh behind. The fixer couldn't install deps in the worktree, so it skipped that fix and never ran the final local check; CI covers it. Hand check from the card still owed: after dashboard app restart, NoNewPrivs reads 0 in a pane and sudo -v works. Ready to merge once that check passes.

<!-- comment 2026-12-19T16:31:52.060Z -->

Pull request #648 merged: Restart on Linux without the no-new-privileges flag, so sudo works https://github.com/naeemba/dashboard/pull/648

<!-- comment 2026-12-19T16:31:53.101Z -->

Worktree kept: uncommitted changes in a-restart-onto-a-new-build-leaves-sudo-work (src/main/update/relaunch.test.ts), remove it from the worktree list
