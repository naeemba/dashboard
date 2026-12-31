---
id: ea2b2266-6bd6-41f3-9a46-e5169eaf690e
title: "[Bug] The Windows CI check fails at random and blocks merges"
column: Ship
order: 0
priority: high
milestone: v3
parent: null
branch: bug-the-windows-ci-check-fails-at-random-an
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-31T11:03:02.756Z
updatedAt: 2026-12-31T11:05:10.310Z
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
