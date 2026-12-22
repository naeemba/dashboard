---
id: b1e3ab70-d755-4381-9adb-eb606df2d276
title: "Browser: an agent's background tab lays out, screenshots and reads like a visible one"
column: Done
order: 16.497512437810947
priority: high
parent: null
branch: browser-an-agent-s-background-tab-lays-out
pullRequest: 345
createdAt: 2026-11-23T12:29:28.457Z
updatedAt: 2026-11-23T12:51:21.280Z
finishedAt: 2026-11-23T12:51:21.280Z
---

Found by main trying the command on v2.53.0 (2026-11-23), tab opened by pane 0:0 behind the user's view:
1. browser screenshot <tab> (no --full) on a background tab fails: 'Current display surface not available for capture', later 'UnknownVizError'. --full works.
2. After browser resize 1 390x844 then browser reset 1 ('tab 1 is as its view is'), the page stays laid out at 375 px wide (a --full PNG is 375x15050), so Wikipedia drops its desktop searchbox; the first --full before any resize was 1265 wide. A hidden view's own size is apparently zero, so reset falls back to a phone width.
3. browser type 1 e23 (a searchbox ref from a snapshot taken before the resize) gave 'Element is not focusable'; after reset no searchbox exists. Likely 2's consequence, but a stale ref should say the ref is stale (take a new snapshot), not 'not focusable'.
4. browser read on https://github.com/naeemba/dashboard/pull/344 returned ~131 tokens: the title and branch line, then cut at '## Conversation'; the PR body, commits and review threads (all on the page, as the --full screenshot shows) are missing. Wikipedia reads fine (~5k tokens).
Fix: a background (agent) tab renders offscreen at the view's real size (or a fixed desktop default such as 1280x800 when the mode was never shown), so screenshot, layout and input behave as on screen; reset restores that size. Make read keep GitHub-style main content (e.g. fall back to <main>/article bodies when the readability pick is tiny compared with the page text). Tests for the decision parts; a hand check list in the PR.

<!-- comment 2026-11-23T12:39:05.623Z -->

Pull request #345 opened: Browser: an agent's background tab screenshots, resets and reads like a visible one https://github.com/naeemba/dashboard/pull/345

<!-- comment 2026-11-23T12:49:36.681Z -->

PR #345 review loop converged in 2 rounds, ready to merge. Round 1 fix (b35ace47): a click on a stale ref to a node the page hid ('Node does not have a layout object') now also says take a new snapshot; protocol messages pinned by tests. 0 threads open, no conflicts, CI 5/5 green on b35ace47.

<!-- comment 2026-11-23T12:51:21.254Z -->

Pull request #345 merged: Browser: an agent's background tab screenshots, resets and reads like a visible one https://github.com/naeemba/dashboard/pull/345
