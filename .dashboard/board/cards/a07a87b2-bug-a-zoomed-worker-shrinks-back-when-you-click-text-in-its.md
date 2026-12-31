---
id: a07a87b2-995e-4927-b213-50d7ee411416
title: "[Bug] A zoomed worker shrinks back when you click text in its conversation"
column: Doing
order: 0
priority: high
milestone: v3
parent: null
branch: bug-a-zoomed-worker-shrinks-back-when-you-c
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2026-12-31T10:29:18.919Z
updatedAt: 2026-12-31T10:31:26.524Z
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
