---
id: a07a87b2-995e-4927-b213-50d7ee411416
title: "[Bug] A zoomed worker shrinks back when you click text in its conversation"
column: Done
order: 852
priority: high
milestone: v3
parent: null
branch: bug-a-zoomed-worker-shrinks-back-when-you-c
pullRequest: 876
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-31T10:29:18.919Z
updatedAt: 2026-12-31T11:20:05.295Z
finishedAt: 2026-12-31T11:20:05.295Z
---

**What happens:** a worker zoomed with Alt+F shrinks back to its place when you click text in its conversation. It should stay fullscreen until Alt+F, or until you choose another view, as today.

**How to see it:** press Alt+F on a worker pane so it fills the page, then click text in its conversation. The person hit this in normal use.

**Cause (from reading the code, not from a run):** which worker is zoomed is not remembered. The CSS grows whichever worker pane holds the keyboard, and a click on text in a Claude screen leaves the keyboard on the body, so no pane matches. The comment in `toggleZoom` says this was left so on purpose; that dates from when workers were terminals. Main does not have the problem: it has a class of its own, `main-zoomed`.

**Where:**
- `src/renderer/app/index.css`: `.sides.zoom .workers > .pane:focus-within`
- `src/renderer/app/page-keyboard.ts`: `toggleZoom` and `endZoom`

**Done when:**
- A click on text in a zoomed worker, or a selection of it, keeps the worker zoomed, and the text can still be selected and copied.
- Alt+F puts it back.
- Moving the keyboard to another pane still takes the zoom along.
- A dialog opened over a zoomed worker does not shrink it.
- Main's zoom works as before.
- Closing the zoomed worker leaves no empty zoomed page.

**Not included:** e6e296e5 (workers covered by a zoomed pane still repaint). A remembered zoomed pane would make it easier.

**Related:** f0c1d251 (Done, #31) added the zoom and chose to follow the keyboard.

<!-- comment 2026-12-31T10:31:03.603Z -->

Spec check, by reading the code only (nothing run, no files changed): no problem that needs the person. The cause holds: index.css grows .workers > .pane:focus-within, and toggleZoom only sets a class on the frame.

What the spec leaves open, with the answer the code already gives:
1. 'Moving the keyboard to another pane takes the zoom along' means worker to worker. Moving to main ends the zoom today (enterPane calls endZoom on a change of side, and page-keyboard.test.ts holds both). Keep that, or going to main leaves it hidden under the worker.
2. Closing the zoomed worker: with main on screen the zoom ends; with main collapsed the keyboard and the zoom go to the next open worker (syncPanes, landCollapsedOnWorker). Either meets 'no empty zoomed page'.
3. The page already remembers the worker: page.focused stays on it after a click on text or under a dialog. A second remembered value could disagree with it. If the mark is a class on the pane's element, syncPanes loses it when it rebuilds a pane whose screen kind changed, under the same number, and nothing would look zoomed.
4. Opening the terminal panel or typing in the changes panel also shrinks a zoomed worker today, for the same reason. The same fix keeps it zoomed; diff-panel.css already describes a zoomed worker beside its changes.

Also to change, not in Where: the comments in toggleZoom and above it, the one over the zoom rule in index.css, and docs/panes/README.md ('the pane holding the keyboard is the one you see'). There is no DOM test environment, so clicking, selecting and copying, and the dialog need a check by hand in the app.

<!-- comment 2026-12-31T10:31:07.619Z -->

Ship passed: The spec can be built as written: its cause matches the code and nothing needs the person's answer. The comment lists four points the code already settles, and the comments and docs to update with the fix.

<!-- comment 2026-12-31T10:52:03.461Z -->

Fixed in pull request #876, two commits. The zoom now grows the worker page.focused names, by a current-worker class (markCurrentWorker in page-keyboard.ts), not the pane with the focus. The mark is set on zoom, when the keyboard moves, and in syncPanes when a pane is rebuilt.
Seen in a demo instance on the first commit: selecting text or opening a dialog keeps the zoom (before, both shrank it), and the text stays selected; Alt+F, moving to another worker, moving to main and main's zoom work as before; closing the zoomed worker gives the normal layout. pnpm check passes on both commits. Docs and comments are updated.
Not tried in the app: pressing the copy key on the selected text, and the second commit's case (a zoomed worker's agent exits while nothing in it has the focus). The installed app needs a rebuild and restart to have the fix.

<!-- comment 2026-12-31T10:52:07.515Z -->

Doing passed: A zoomed worker stays zoomed when you click its text or open a dialog over it; pull request #876 is open and pnpm check passes. Copying with the key, and a zoomed pane rebuilt when its agent exits, were not tried in the app.

<!-- comment 2026-12-31T10:52:17.981Z -->

Pull request #876 opened: [Fix] Keep a zoomed worker zoomed when you click its text https://github.com/naeemba/dashboard/pull/876

<!-- comment 2026-12-31T11:18:54.586Z -->

Review loop on #876: ready to merge, not merged. The review found no problem in the code. One Must fix, a missing line in docs/panes/history.md, is fixed in 9f0a5d547 (docs only). Nothing was turned down and no cards were made.
All checks pass on 9f0a5d547. The windows check failed once, on a 5-second timeout in src/main/records/open-records.test.ts, which this change does not touch, and passed on a rerun. A local pnpm check also had 2 timeouts, in letter-keys.test.ts and card-file.test.ts, on a busy machine; both files pass alone.
Still not tried in the app, by the author or the review: pressing the copy key on text selected in a zoomed worker, and a zoomed worker's pane rebuilt when its agent exits while nothing in it has the focus. The second rests on reading the code, and no test covers it.

<!-- comment 2026-12-31T11:18:58.829Z -->

Review passed: Pull request #876 is ready to merge: the review found no code problems, its one finding (a missing history line) is fixed, and all checks pass, windows on a rerun after an unrelated timeout. Copying with the key, and a zoomed pane rebuilt when its agent exits, are still not tried in the app.

<!-- comment 2026-12-31T11:20:05.295Z -->

Pull request #876 merged: [Fix] Keep a zoomed worker zoomed when you click its text https://github.com/naeemba/dashboard/pull/876
