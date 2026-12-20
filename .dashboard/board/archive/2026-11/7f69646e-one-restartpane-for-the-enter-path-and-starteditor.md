---
id: 7f69646e-88ca-4a95-bd68-6569fabdd963
title: One restartPane for the Enter path and startEditor
column: Done
order: 403
priority: medium
parent: null
branch: one-restartpane-for-the-enter-path-and-star
pullRequest: 466
createdAt: 2026-11-28T21:35:57.429Z
updatedAt: 2026-11-29T08:24:41.452Z
finishedAt: 2026-11-29T08:24:41.452Z
---

Whole-app review 2026-11-29.
Problem: restarting a pane is written twice. page.ts:433-438 (Enter on an exited pane): `pane.exited = false; terminal.reset(); widths.reset(); options.bridge.restart(id);`. renderer.ts startEditor (358-366): `page.editor.exited = false; page.editor.terminal.reset(); bridge.restart(terminalId(page.slot, EDITOR_INDEX));`, with a comment saying it is 'The same reset the Enter path in page.ts does', but no printWidths.reset(). xterm's reset() does not dispose old markers, so the editor's stale width boundaries survive (print-widths.ts:64-67 says to reset when the buffer is emptied).
What happens: you quit nvim and bring it back through the mode key, the scrollback key or a file link. After nvim has quit again, the file-hint key (file-hints.ts:28) on the editor's normal-buffer screen measures rows against widths from before the reset. Wrapped-link joining is unaffected (the editor uses `() => Infinity`, page.ts:402) and the alt buffer always uses cols(). A pane restarted with Enter is reset properly.
Root fix: one `restartPane(pane, id)` in page.ts that sets exited=false and calls terminal.reset(), pane.printWidths.reset() and bridge.restart(id). Call it from the onData Enter path and from startEditor.
Deleted: the copied reset lines and the 'same reset' comment in renderer.ts.
Guard: no DOM environment; check by hand (quit nvim, reopen through the mode key, quit again, press the file-hint key).
Files: src/renderer/app/page.ts, src/renderer/renderer.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T01:25:02.889Z -->

Pull request #466 opened: Clear a dead pane when main says its new shell started https://github.com/naeemba/dashboard/pull/466

<!-- comment 2026-11-29T01:55:07.528Z -->

Review loop converged in 2 rounds. Round 1 found 2 problems and fixed both in 6c2ed3a6: the remote host's session replay now sends a start for every live pane, so a second screen that reconnects clears a pane that restarted while it was away. Round 2 left no threads open. A docs conflict with main in docs/panes/README.md was merged in (07ae91ac). CI on 6c2ed3a6 failed in checks and windows. The only failing test is source-files.test.ts, on src/main/app/read-once.test.ts. That file comes from main, not this PR, and main already has a card for it (fe7823aa). The code is ready to merge once main's source-scan failure is fixed or accepted. Step 1 printed: was ready.

<!-- comment 2026-11-29T08:24:41.420Z -->

Pull request #466 merged: Clear a dead pane when main says its new shell started https://github.com/naeemba/dashboard/pull/466
