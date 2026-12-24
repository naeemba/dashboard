---
id: 27ea51eb-5947-42cc-9089-5e6faf404ee7
title: Modifier+arrow keys in the Claude screen's box move the caret as each OS does
column: Done
order: 753
priority: high
parent: null
branch: fix/27ea51eb-chat-box-arrow-keys
pullRequest: 747
createdAt: 2026-12-24T09:43:27.679Z
updatedAt: 2026-12-24T21:12:54.284Z
finishedAt: 2026-12-24T19:55:43.863Z
---

Cmd+Left/Right (mac) and Ctrl+Left/Right (Linux, Windows) are taken by terminal-next/previous (scope terminals, src/shared/keys/actions.ts) while the Claude screen's box has the keyboard, so line start/end on mac and word jump elsewhere never reach the box. Up/Down walk prompt history on the first/last logical line (onEdgeLine, src/shared/chat/chat-history.ts), so on a soft-wrapped long line Up recalls a prompt instead of moving up a visual row. Audit of every modifier+arrow on mac, Windows and Linux, against the OS text conventions and Claude Code, VS Code, Slack: plan page first, user approves before build. Clashes with card f33304ac (Alt+Up/Down for claude-select takes mac Opt+Up/Down paragraph moves).

<!-- comment 2026-12-24T09:46:10.719Z -->

Audit and plan: https://claude.ai/artifact/Q97BpbBhvSQ6MtjCG6mfuQ . Waiting on the user: approve the plan and answer 3 questions (box wins vs Cmd+Opt+arrows for panes; new keys for f33304ac; repro for Shift and Opt cases).

<!-- comment 2026-12-24T10:14:52.729Z -->

Pull request #747 opened: fix(keys): the Claude screen's box keeps its caret keys, and Up walks history by drawn row https://github.com/naeemba/dashboard/pull/747

<!-- comment 2026-12-24T19:55:43.682Z -->

Pull request #747 merged: fix(keys): the Claude screen's box keeps its caret keys, and Up walks history by drawn row https://github.com/naeemba/dashboard/pull/747

<!-- comment 2026-12-24T21:12:54.152Z -->

Pull request #747 merged: fix(keys): the Claude screen's box keeps its caret keys, and Up walks history by drawn row https://github.com/naeemba/dashboard/pull/747
