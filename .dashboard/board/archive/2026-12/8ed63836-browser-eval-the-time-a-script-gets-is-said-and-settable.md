---
id: 8ed63836-ed11-4864-aa14-a14de2eb6896
title: "browser eval: the time a script gets is said and settable, each eval has its own scope, and a short answer comes inline"
column: Done
order: 498
priority: medium
parent: null
branch: browser-eval-the-time-a-script-gets-is-said
pullRequest: 589
createdAt: 2026-12-07T13:43:34.124Z
updatedAt: 2026-12-07T15:07:50.567Z
finishedAt: 2026-12-07T15:07:50.567Z
---

- `{"file":"…/matrix.js","timeout":300}` → "--timeout takes a whole number of seconds from 1 to 120"; with 120 → "tab 8's script did not answer in 15 seconds: one still running was stopped". Two sessions, 6 failed calls, each rewriting its sweep into start-then-poll.
- A second eval failed "SyntaxError: Identifier 'i' has already been declared" because an earlier eval declared a top-level const.
- Answers of 2204 and 2640 characters came back as a file path, each needing a cat.

Wanted: --timeout bounds the script itself as well as wait-for and until (or the refusal and tool description say plainly that a script gets 15 seconds and name the long-script form); each eval runs in its own scope; the inline limit is raised to what a normal tool answer holds, and a longer answer comes with its head beside the path.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T14:33:40.241Z -->

Pull request #589 opened: browser eval: --timeout gives the script its time, each script its own scope, a short answer comes inline https://github.com/naeemba/dashboard/pull/589

<!-- comment 2026-12-07T15:06:43.708Z -->

Review loop: converged, ready to merge. 3 rounds, 9 findings addressed, 0 rejected (c2bf67a8, 207c8291, 658d3a66); no conflicts, nothing open; CI green on the head commit.

<!-- comment 2026-12-07T15:07:50.541Z -->

Pull request #589 merged: browser eval: --timeout gives the script its time, each script its own scope, a short answer comes inline https://github.com/naeemba/dashboard/pull/589
