---
id: 6e8fa295-825e-4ca6-8b5a-cccfab52a607
title: The usage cap holding the queue is said once, to main and on the status bar, with how far over it is
column: Done
order: 16.8407960199005
priority: high
parent: null
branch: the-usage-cap-holding-the-queue-is-said-onc
pullRequest: 605
createdAt: 2026-12-07T13:42:37.488Z
updatedAt: 2026-12-08T12:05:30.454Z
finishedAt: 2026-12-08T12:05:30.454Z
---

Five ledger-cli-ui workers finished and main told the person "Its review starts next" each time; the weekly cap (42%, usage 45%) held all five reviews for 39 to 53 minutes and nothing said so until the person asked "what are the panes waiting on?". The done notice read `#164 running`. In pragma the cap held dispatch twice and took three raises in two hours, because the hold line does not say how far over the usage is. `cd /tmp && … pane queue` in the same call failed with "/tmp is not in a project open in Dashboard".

Wanted: when the cap starts holding the queue, one line typed into each affected project's main and shown on the status bar: usage, cap, what is held, and `budget --cap <n>`; again when it lets go. A worker's done notice says "review queued behind the usage cap" when that is why. The hold line says the gap ("58% used, cap 57%"). A dashboard command run from a folder outside any project resolves the project from the session it runs in (its pane or environment).

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-08T11:41:10.813Z -->

Pull request #605 opened: Say once when the usage cap holds the queue, with how far over it is https://github.com/naeemba/dashboard/pull/605

<!-- comment 2026-12-08T12:03:41.110Z -->

Converged, ready to merge. Review loop ran 2 rounds: round 1 fixed 3 findings in 1a3fa3f7 (the hold line names the cap that clears the hold; the raise hint depends on the limit kind and verdict; budgetNotices returns the held ids). Round 2 fixed 1 in db7f8d8d (at 100% used it names the weekly reset instead of a cap raise the command would refuse). CI first failed the readme check, so 209f9878 adds a README line on the usage-cap notice. CI is green on 209f9878. Nothing open.

<!-- comment 2026-12-08T12:05:30.424Z -->

Pull request #605 merged: Say once when the usage cap holds the queue, with how far over it is https://github.com/naeemba/dashboard/pull/605
