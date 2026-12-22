---
id: e3c5c9a2-ba6c-43b8-8b9b-da5c2b3430d9
title: Work in another project goes through that project's main session, which reports back
column: Done
order: 16.766169154228855
priority: high
parent: null
branch: work-in-another-project-goes-through-that-p
pullRequest: 550
createdAt: 2026-12-05T21:49:02.528Z
updatedAt: 2026-12-05T22:58:20.241Z
finishedAt: 2026-12-05T22:58:20.241Z
---

User rule (2026-12-06): to get work done in another project, a main session messages that project's main; it manages the task (its board, its workers) and messages the asker back when done. A main never opens a pane on another project's page itself. Today pane start --project <other> does exactly that, and the worker's prompt says to report to the other project's main, which does not know the task: retro 2026-12-04 22:42, accounting main started a ledgeria live test, ledger main filed a card and released the pane, the user had to relay, and accounting tried 5 lookups (pane report 4:1 --project ledgeria answered 'not a pane of this project' for a released pane). Change: (1) pane start/board ship with --project naming a project other than the caller's, from a main session, is refused with the message to send instead (name the command/tool that reaches main-<project>; add one if cross-session messaging needs a dashboard door, e.g. 'project ask <project> "<task>"' that types into that project's main with the asker's name so it can reply); (2) the receiving main is told who asked and to report back to them when done; (3) the main system prompt, the dispatch rule and help/docs say so; (4) pane report on a released pane keeps its last report readable, and an unknown-pane answer says 'released at <time> by <session>' when it was. Keep the user-run exception sensible: the user typing --project themselves into a terminal is fine.

<!-- comment 2026-12-05T22:24:19.380Z -->

Pull request #550 opened: Work in another project goes through that project's main https://github.com/naeemba/dashboard/pull/550

<!-- comment 2026-12-05T22:56:43.427Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed 4 findings in da2e8783: the manager's main was refused every dispatch into a project (it sent ~/.dashboard as its project), a main reached through a symlink was refused its own board (paths now compared by real path), pane start and pane claim now share one --project look-up (projectAsked), and the released-pane test now checks that a second release replaces the first. Round 2 re-review found nothing. CI green on the head commit. Nothing open.

<!-- comment 2026-12-05T22:58:20.176Z -->

Pull request #550 merged: Work in another project goes through that project's main https://github.com/naeemba/dashboard/pull/550
