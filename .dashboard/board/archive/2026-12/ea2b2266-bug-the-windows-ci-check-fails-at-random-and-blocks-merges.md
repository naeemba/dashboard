---
id: ea2b2266-6bd6-41f3-9a46-e5169eaf690e
title: "[Bug] The Windows CI check fails at random and blocks merges"
column: Done
order: 857
priority: high
milestone: v3
parent: null
branch: bug-the-windows-ci-check-fails-at-random-an
pullRequest: 877
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-31T11:03:02.756Z
updatedAt: 2026-12-31T11:59:03.078Z
finishedAt: 2026-12-31T11:59:03.078Z
---

- What happens: the windows job of CI fails at random and blocks merges although nothing is broken. In main's last eight failed runs (2026-12-30 and 31) only the windows job failed. It should fail only when something is broken.
  - Seven runs: a random test passed vitest's 5 second limit, in different files each time.
  - One run: every test passed, then an unhandled `write EPIPE` failed the run after `src/main/panes/pane-host-older.test.ts`, whose last test was 'kills nothing on a host that answers only after the wait'. The same EPIPE blocked #872.
  - A hook that timed out in `app-mail.test.ts` was in #874's failed run.
- Likely cause, not proven:
  - Time-outs: GitHub's Windows machines are slow, since the tests differ each time.
  - EPIPE: that test's pretend host answers 100 ms after it was asked, to a client that gives up after 20 ms, and its socket has no error handler. If the client is gone but the socket is not yet marked destroyed, the write fails with nobody listening.
- How to see it: open the failed runs below. It is random, so one green run proves nothing.
- Wanted, the smallest fix:
  - On Windows only, a higher test and hook limit (for example 20 s). Linux and macOS keep today's.
  - The EPIPE handled at its cause: in the test, or in the code if the app itself could meet it. Never by ignoring unhandled errors for the whole run.
- Done when: the windows job passes several times in a row on the pull request (re-run it), and a test that hangs still fails.
- Where: `vitest.config.ts` for the limits, `src/main/panes/pane-host-older.test.ts` for the EPIPE. Timed out: `src/main/messages/app-mail.test.ts`, `src/main/records/open-records.test.ts`, `src/main/skills/install-skills.test.ts`, `src/main/sandbox/closed-paths.test.ts`, `src/main/runner/agent-store.test.ts`, and `review-flow.test.ts`, since removed.
- Came back from: d976a3c6 (#404), 85aa8b81 (#422) and 3b1b093b (#423), which fixed the same time-outs one file at a time, and 20822244 (#461), whose trail lists `pane-host-older.test.ts` among the tests still waiting on a fixed sleep.
- Found in:
  - EPIPE: https://github.com/naeemba/dashboard/actions/runs/52939386310
  - Time-outs: https://github.com/naeemba/dashboard/actions/runs/52948255253, https://github.com/naeemba/dashboard/actions/runs/52944140300, https://github.com/naeemba/dashboard/actions/runs/52936805417, https://github.com/naeemba/dashboard/actions/runs/52772005371, https://github.com/naeemba/dashboard/actions/runs/52771903078, https://github.com/naeemba/dashboard/actions/runs/52770268991, https://github.com/naeemba/dashboard/actions/runs/52766117823

<!-- comment 2026-12-31T11:07:37.804Z -->

Spec check: buildable, nothing needs the person. I read the card, the code and the logs of the eight listed runs, plus #874's and one more EPIPE run. No files changed.

The card's facts hold: seven of the eight runs are 5 s time-outs, one is the EPIPE.

Corrections for the builder:
1. The config is vitest.config.mts. There is no vitest.config.ts; a new one beside it would leave two configs, and only one is read.
2. The EPIPE is confirmed, no longer "likely": the stack is the late socket.write at pane-host-older.test.ts:98, in runs 52939386310 and 52774518213 (#862's branch). The app's own sockets have a lasting error handler (acceptApps and attempt in host-socket.ts, endOlderHost in pane-host-client.ts), so fix the test only: an error handler on its pretend host's socket. close still follows an error, so the wait on hungUp still ends.
3. 20 s is thin. In main's runs the timed-out tests took 5.6 to 6.9 s, but in #874's run 52950859806 the open-records.test.ts test took 13.1 s and the app-mail.test.ts hook passed vitest's 10 s hook limit. Prefer 30 s or more; 60 s is what real-git tests already get (GIT_TEST_TIMEOUT_MS).
4. A limit written on a test beats the config: the four 10_000 ones in src/main/remote-host/remote-client.test.ts stay at 10 s on Windows. None of the runs I read failed there. Leave them, or drop them knowing Linux and macOS then fall to 5 s.
5. This will not turn #874 green by itself. Its run also has "keeps a save from the screen and one by another process, at any wait" in board-sync-git.test.ts timing out at 60 s. That test is not on this branch, so it belongs to #874.
6. "Several times in a row" has no number. Take at least 5 runs of the windows job. About 12 of main's last 40 CI runs did not succeed, so at that rate 5 green runs still happen by luck about 1 time in 6.
7. "A test that hangs still fails": try it with a temporary never-settling test with the Windows limit applied, and put the output in the pull request. Do not commit it.
8. workflow-decision-15 in docs/workflow/decisions.md says where test time limits are set, and does not know a Windows one. Update the workflow docs in the same pull request.

<!-- comment 2026-12-31T11:07:43.166Z -->

Ship passed: The spec can be built as it stands and needs no answer from the person. The comment before this has corrections: the config is vitest.config.mts, the EPIPE is confirmed as the test's own socket, and 20 s is thin because one test took 13 s.

<!-- comment 2026-12-31T11:54:00.205Z -->

Built in 2247425fe, pull request #877 (https://github.com/naeemba/dashboard/pull/877).
- vitest.config.mts: tests and hooks get 60 s on Windows only; Linux and macOS keep 5 s and 10 s.
- pane-host-older.test.ts: an error handler on the pretend host's socket takes the late write's EPIPE. Nothing is ignored for the whole run.
- workflow-decision-15, the workflow README and history updated.
Seen: pnpm check passes on Linux (9640 passed, 3 skipped). The windows job passed 5 times in a row (run 52954429295, attempts 1 to 5). A temporary hanging test and hook, not committed, both failed at 60000ms; that was on Linux with the config's condition switched to linux, not on a Windows machine.
Not reproduced: the EPIPE itself; the cause comes from the failed runs' stack.
Left alone: limits written on a test still win on Windows (10 s in remote-client.test.ts, 15 s in pane-host.test.ts and launch-scopes.test.ts). #874's board-sync-git.test.ts time-out at 60 s is its own.

<!-- comment 2026-12-31T11:54:04.091Z -->

Doing passed: Pull request #877 gives tests and hooks 60 s on Windows only and handles the EPIPE in pane-host-older.test.ts. The windows job passed 5 times in a row, and a hanging test still fails.

<!-- comment 2026-12-31T11:54:14.493Z -->

Pull request #877 opened: [Fix] Stop slow tests and a late write failing Windows CI at random https://github.com/naeemba/dashboard/pull/877

<!-- comment 2026-12-31T11:58:03.084Z -->

Review loop on #877 at 2247425fe: ready to merge. No must-fix, no suggestions, no code changed, no cards made.
Seen: no conflict with main, all 7 checks pass, the windows job passed on attempts 1 to 5 of run 52954429295, pane-host-older.test.ts passes on Linux (6 of 6). In a throwaway script, a late write to a client that hung up crashes with EPIPE without an error handler; with one it is handled and close still fires. With the Windows condition forced on and a 6 s limit, a hanging test still failed at that limit.
Turned down: raising the limits written on tests (10 s in remote-client.test.ts, 15 s in pane-host.test.ts and launch-scopes.test.ts). They predate this change and no failed run read failed there. If one does on a slow Windows machine, raise it to 60_000.
Not proven: the EPIPE was never reproduced in the test itself, the hang was not tried on a Windows machine, and five green runs could still be luck (about 1 in 6 at the old failure rate).

<!-- comment 2026-12-31T11:58:07.044Z -->

Review passed: Review of #877 found nothing to fix; it is ready to merge, with no conflicts and all 7 checks green. Five green windows runs could still be luck, so watch main's next runs.

<!-- comment 2026-12-31T11:59:03.078Z -->

Pull request #877 merged: [Fix] Stop slow tests and a late write failing Windows CI at random https://github.com/naeemba/dashboard/pull/877
