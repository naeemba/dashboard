---
id: 016a48f8-d982-4aae-a9ec-44192a30e836
title: Split chat-sessions.ts into preferences, channels and lifecycle
column: Done
order: 391
priority: low
parent: null
branch: split-chat-sessions-ts-into-preferences-cha
pullRequest: 471
createdAt: 2026-11-28T21:37:57.708Z
updatedAt: 2026-11-29T02:30:49.787Z
finishedAt: 2026-11-29T02:30:49.787Z
---

Whole-app review 2026-11-29.
Problem: chat-sessions.ts is 730 lines, about 494 code, under the 600 limit but doing three jobs. Lines 126-212 are ten exported pure rules (relayed, flagSettingsOf, replayedFlagSettings, afterReport, shownPreferences, runningConversation, conversationReporter, mainSessionStart, nextConversation) used only by the file and its test. Lines 213-434 are session start and lifecycle. Lines 437-680 are about 17 IPC handlers (chat-*:read/write, pdf:read, chat-task:*, chat-mcp:*), each repeating `const projectPath = host.projectPath(slot); if (projectPath === undefined) return ...`. No docs/chat decision keeps it whole.
What happens: no bug today. The next chat handler or preference pushes it past 600 and the split happens mid-feature under conflict pressure; meanwhile finding how /model preferences survive a resume means paging past the SDK start and every channel.
Root fix: move the preference and relay rules to chat/chat-preferences.ts with their existing tests; move the IPC handlers to chat/chat-channels.ts taking ports and one projectOf(slot) guard; chat-sessions.ts keeps the lifecycle.
Deleted: the repeated projectPath guard (one helper).
Guard: existing chat-sessions tests pass against the new module; update docs/chat or docs/workers lines that name functions by file.
Files: src/main/chat/chat-sessions.ts, src/main/chat/chat-preferences.ts, src/main/chat/chat-channels.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-29T01:43:11.766Z -->

Overlap: PR #464 (card c59c806e) edits src/main/chat/chat-sessions.ts too. Its hunks are all in the lifecycle part this split leaves in place: the midTurns set beside the state maps (~221), start's environment and stream loop (~281, ~383, ~398), running's catch (~418), send (~435), stop (~616) and actionPorts.working (~698). None are in the pure rules (126-212) or the IPC handlers (431-612) this card moves. The only spot that can collide is send's hunk sitting right above table.on('chat:send'), which would move to chat-channels.ts: at most one small conflict where they meet. Held until main says go.

<!-- comment 2026-11-29T01:55:34.097Z -->

Pull request #471 opened: Split chat-sessions.ts into preferences, channels and lifecycle https://github.com/naeemba/dashboard/pull/471

<!-- comment 2026-11-29T02:30:24.829Z -->

Review loop converged in 2 rounds, ready to merge. Step 1 printed 'was ready'. Round 1 found 4 issues and fixed all 4 in aa4f58af: chat:measure dropped the derived session promise, so a failed start surfaced as an unhandled rejection; each channel answer now names its bridge type; the stale header list of sends is gone; the host pick no longer takes the unused send. Round 2 verified all 4 and left 0 open. CI first failed on aa4f58af in source-files.test.ts because the branch predated main's 4d91095d (read-once.test.ts read through codeOf). I merged main in as 6e49983e and CI passed. No change to the card's scope or design.

<!-- comment 2026-11-29T02:30:49.747Z -->

Pull request #471 merged: Split chat-sessions.ts into preferences, channels and lifecycle https://github.com/naeemba/dashboard/pull/471
