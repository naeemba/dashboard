---
id: ac1708c6-af07-4eaa-9d39-031eb024dfb3
title: Alt+N and Alt+O still hide pane keys on every Claude screen
column: Done
order: 746
priority: medium
parent: null
createdAt: 2026-12-22T12:58:54.212Z
updatedAt: 2026-12-23T20:25:00.292Z
finishedAt: 2026-12-23T20:25:00.292Z
---

The shadow this PR takes off Alt+F still hides two pane keys on every Claude screen. Main and every worker are Claude screens, so these two pane actions have no key anywhere a Claude pane holds the keyboard, which breaks conventions-rule-1 the same way Alt+F did:

- **Alt+N**: `claude-new` hides `terminal-name` (`src/shared/keys/actions.ts:439` vs `:755`). On a worker, Alt+N starts a new conversation instead of opening "Name this pane", so no key names a worker pane. Yet `namePane`'s prompt ("An empty box goes back to the name main gave it") is written for those panes. If you press Alt+N on a worker to rename it, its conversation starts over instead.
- **Alt+O**: `claude-unfold` hides `terminal-file-hints` (`:451` vs `:657`). `showFileHints` has a Claude-screen branch (`src/renderer/nvim/file-hints.ts:23`, `showChatFileHints`), but `mapShortcut` reaches `terminal-file-hints` only when `chatFocused` is false. That happens only when `focusedChat(page)` is undefined, so the branch never runs. `README.md:17` still promises that "a click, or Alt+O's letters" opens a path in a Claude message. Pressing Alt+O there folds or unfolds the selected entry instead, or does nothing.

Fix: as this PR did for fast mode, give the Claude side of each pair a key of its own. If no shipped pair is left after that, `chatShadow` only warns about a rebind. Then update this comment, the shadow paragraph in `docs/keys/README.md:26-33` and `docs/workers/decisions.md:16`. Both pairs were there before this change, and this change does not make them worse, so they are not for this PR.

Issue: https://github.com/naeemba/dashboard/issues/720
Review: https://github.com/naeemba/dashboard/pull/719#discussion_r5017467397

<!-- comment 2026-12-23T20:24:51.490Z -->

Done by #722.
