---
id: 63e90b0d-5fa1-4f49-980e-25bed7efef56
title: "[Improve] Main pane: fold the \"Needs you / To check / Running\" box, and leave workers' failed jobs out of it"
column: Done
order: 864
priority: high
milestone: v3
parent: null
branch: improve-main-pane-fold-the-needs-you-to-che
pullRequest: 885
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-31T14:25:44.074Z
updatedAt: 2026-12-31T15:26:37.371Z
finishedAt: 2026-12-31T15:25:57.241Z
---

- Now: with five workers busy, the box above main's chat takes a large part of the pane. In one real case it showed one question and five "job failed" rows of workers' own jobs (`pnpm check`, `pnpm run package`). A worker sees its own job fail and deals with it, so the person has nothing to do there, and the rows stay after the worker has fixed it.
- Better, agreed with the person:
  1. The box can be folded to one line and opened again, with a key and by clicking that line. Open, it looks as it does today.
  2. Folded, the line sums up what is in it, for example "1 needs you · 5 to check · 4 workers: 3 working". A part with nothing in it is left out. With nothing in the box at all, it is not shown, as today.
  3. It stays the way the person left it, also after a restart of the app.
  4. When something new needs the person while it is folded, it stays folded and the "needs you" part of the line lights up. It never opens by itself.
  5. A job that failed in a worker's pane no longer makes a "To check" row, and is not counted. A worker that cannot solve it asks, and that shows under "Needs you". Every other row stays: main's own failed jobs, a pull request whose checks failed, the workers line.
- Not included: any other change to what the rows say, a limit on the number of rows, the worker panes' own strips.
- If we leave it: the box keeps taking the room of main's chat for rows the person can do nothing about.
- Where: `src/renderer/chat/chat-needs.ts` (which rows), `src/renderer/chat/chat-needs-strip.ts` (the strip), `docs/chat/README.md`. The key goes through the actions table (`src/shared/keys/actions.ts`) and the help, as the project's rules say. The builder picks a free key and names it in the pull request.
- Builds on: cards 9017016c (https://github.com/naeemba/dashboard/pull/872) and a8722abf (https://github.com/naeemba/dashboard/pull/878), which added the strip.

<!-- comment 2026-12-31T14:27:20.769Z -->

Spec check: read the card, the strip, the needs list, jobs, keys and the chat and manager docs. Read only: no file changed, no test run. The card can be built. Nothing blocks it, but it leaves the points below open. Each has a default to build, and the pull request should name the first four, so the person can overrule them.

For the person (behaviour the card does not settle):
1. When the lit "needs you" part goes dark is not said. One builder lights it whenever the count is above 0, another only for arrivals. Default: it lights when a Needs you row arrives while folded, and goes dark when you open the box or no such unseen row is left. A new To check row does not light it. After a restart, what already waits counts as new.
2. The needs key (Alt+Shift+Y) while folded is not mentioned. Left as it is, it picks a row you cannot see and Enter goes to it. Default: it opens the box, leaves it open, and picks the first row. You pressed it, so this is not "opens by itself".
3. Folding with the mouse: the card says click "that line", but the open box looks as today and has no such line. Default: a click on a heading folds it. The new key does both ways.
4. "Stays the way the person left it" does not say per project or for all. Default: per project, as the summary view is, in localStorage under a key of its own. Do not reuse viewKey: it differs between chat-view.ts and agent-view.ts, so changing main's agent would lose the fold.

For the builder (what the card says about the code is incomplete):
5. chat-needs.ts cannot tell whose job failed. The job's Need has only target.pane, which is null once the pane has closed, so main's and a closed worker's job look the same. failedJobNeeds in src/shared/manager/needs-you.ts has job.panes and must pass on whether main is one of them (MAIN_INDEX). A job main also registered stays.
6. Filter in the strip only, not in needsYou(): the manager's Needs you lists these jobs too (docs/manager/README.md, "Given a job a pane registered failed ten minutes ago"), and the card does not ask to change that.
7. Do not find "new" rows by row key alone: main's question is always 'question' and its decision always 'decision', so a second question straight after the first would not light the line. Compare the text too, and not `since`, which is 0 until the project's items arrive.
8. The strip is made in both src/renderer/chat/chat-view.ts and src/renderer/agents/agent-view.ts. The new key has to work in both, or it does nothing when main is another agent.
9. Today's hiding stays: chat-tasks.css hides the strip in a short pane with the task strip, and up to 1200px tall while a question is open. The fold key there needs a notice, as the needs key has.
10. The workers part is workers.listed() as it is. It names every state, so the example's "4 workers: 3 working" would also name the fourth, and it can add "N queued".

True as written: the rows do outlive the fix (a failed job is listed for an hour), and with only workers' failed jobs left the box goes away, as the card wants.

<!-- comment 2026-12-31T14:27:25.587Z -->

Ship passed: The card can be built; nothing in it blocks. It leaves four behaviours open (when the light goes off, the needs key while folded, folding by mouse, per project or for all) and misses that needs-you.ts must say whose job failed: the card's comment has a default for each.

<!-- comment 2026-12-31T14:45:05.472Z -->

Built in commit a144f650b and opened as https://github.com/naeemba/dashboard/pull/885.

Done: Alt+Shift+Z or a click on a heading folds the box to one line that counts what is in it; the key or a click on the line opens it. The fold is kept per project in localStorage. A worker's failed job has no row and no count there (needs-you.ts passes on isMains, chat-needs.ts filters); the manager's list is unchanged.

All of the spec check's defaults were built. The pull request lists for the person to confirm: when the light goes on and off, Alt+Shift+Y opening a folded box, folding by a click on any heading, the fold being per project, and the key.

Seen: pnpm check passes (9599 tests, 3 skipped). New unit tests cover the rows, the folded line and the light, and failed when the behaviour was broken on purpose. In the demo app: clicking, both keys, where the keyboard goes, and the fold surviving a window reload.

Not checked in the app: a full restart, the notice in a too-short pane, a folded line with several parts, a real failed job from a worker, and main as another agent (wired the same way, not run). The strip itself has no automated test, as the project has no DOM tests.

<!-- comment 2026-12-31T14:45:10.860Z -->

Doing passed: The box over main folds to one line by Alt+Shift+Z or a click, remembers it per project, lights up for something new, and leaves out workers' failed jobs. pnpm check passes and pull request #885 is open; a full app restart, a too-short pane, a several-part line, a worker's real failed job and main as another agent were not tried in the app.

<!-- comment 2026-12-31T14:45:20.162Z -->

Pull request #885 opened: [Improve] Fold the strip over main and drop workers' failed jobs https://github.com/naeemba/dashboard/pull/885

<!-- comment 2026-12-31T15:20:58.190Z -->

Review loop on https://github.com/naeemba/dashboard/pull/885: ready to merge at c4a797f32.

Fixed, all three review comments:
- Must fix (feb0e32b9): after you clicked the folded line open, what you typed next went nowhere. The click now leaves the keyboard in the message box.
- Suggestion (99801b1d7): a failed job from the terminal panel had lost its row too. Now a job is left out only when every pane that registered it is a worker's. Tests cover a panel job and one main shares with a worker.
- Suggestion (4aecf24a4): two checks in docs/chat/README.md only hold in a tall pane, and now say "main 1300px tall".

Main was merged in. One conflict, the chat blurb in src/renderer/keys/help.ts: kept main's Mermaid sentence and this branch's "foldable", within the 60 words.

Turned down: the reviewers' wish for an arrow and key on the folded line (the line matches this card's example), and removing two comments. No cards made.

Seen: 9629 tests pass, 3 skipped; typecheck, lint and the README check pass on the merged branch; all GitHub checks pass. A reviewer saw folding by key and click, the light, and the fold after a window reload work in a demo app, in both looks.

Not checked in the app by anyone: a full restart, main as another agent, a real failed job from a worker or the panel, a folded line with the workers part.

For the person to confirm, all in the pull request: the builder's five choices, and a sixth. While main's own question is open in a pane up to 1200px tall, the whole strip is hidden, as today, so the folded line does not light up there. The question itself is on screen. Showing the line there is a small CSS change if wanted.

<!-- comment 2026-12-31T15:21:02.679Z -->

Review passed: Ready to merge: the review's one must fix and two suggestions are fixed, main is merged in, and all checks pass. The person has six choices to confirm in pull request #885; the new one is that the folded line stays hidden while main's own question is open in a pane up to 1200px tall.

<!-- comment 2026-12-31T15:26:05.595Z -->

Pull request #885 merged: [Improve] Fold the strip over main and drop workers' failed jobs https://github.com/naeemba/dashboard/pull/885

<!-- comment 2026-12-31T15:26:37.371Z -->

Pull request #885 merged: [Improve] Fold the strip over main and drop workers' failed jobs https://github.com/naeemba/dashboard/pull/885
