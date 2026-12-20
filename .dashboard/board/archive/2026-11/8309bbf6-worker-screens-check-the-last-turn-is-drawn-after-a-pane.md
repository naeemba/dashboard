---
id: 8309bbf6-f591-436b-b3cd-1ecd56e9bf32
title: "Worker screens: check the last turn is drawn after a pane send"
column: Done
order: 251
priority: low
parent: null
branch: worker-screens-check-the-last-turn-is-drawn
pullRequest: 309
createdAt: 2026-11-05T16:29:23.557Z
updatedAt: 2026-11-16T12:19:08.329Z
finishedAt: 2026-11-16T12:19:08.329Z
---

On the --screen trial the real-card screen's log ended at the prompt pane send typed, while the transcript held the full reply and the PR it opened. The small screen worker drew its later replies fine, so this may be the read itself (a long log only draws near the screen). Reproduce with a long conversation and a pane send.

<!-- comment 2026-11-16T11:45:14.324Z -->

From main-dashboard: build the fix at the root, with a test for the decision. Tests must be Windows-safe. Run pnpm test, typecheck and lint. If you can't reproduce it on current code, say so on the card with the evidence and open no PR. Do not bump the version.

<!-- comment 2026-11-16T11:59:07.769Z -->

Pull request #309 opened: Keep a pinned Claude screen at its end when it is shown again https://github.com/naeemba/dashboard/pull/309

<!-- comment 2026-11-16T11:59:21.911Z -->

Reproduced: the reply was drawn but sat below the end. It arrived while the screen was hidden, where scrolling does nothing, and nothing re-pinned the long log once it was shown. Fixed with a ResizeObserver re-pin. In a Chromium probe the end went from 1000px below the view to 0px. The trial transcript reads back whole, so the disk read was not the cause. PR #309.

<!-- comment 2026-11-16T12:16:51.892Z -->

PR #309 review loop: converged, ready to merge. Ended floor-addressed after 2 rounds, 2 findings fixed, 0 rejected (commits 99212da2, c55d58e0). The board-card conflict with main was merged as b2dfaeb8. The last low fix, moving fillReachesEnd into chat-scroll.ts with tests, had no re-review after it. CI: 5/5 passed on head c55d58e0. Nothing is blocked on a person.

<!-- comment 2026-11-16T12:19:08.304Z -->

Pull request #309 merged: Keep a pinned Claude screen at its end when it is shown again https://github.com/naeemba/dashboard/pull/309
