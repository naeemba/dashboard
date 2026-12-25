---
id: 12193329-0b54-4e7f-935a-d9995468a96c
title: "v3: tell of a change behind a link inside a settings folder that was there when the agent started"
column: Done
order: 774
priority: high
milestone: v3
parent: null
branch: v3-tell-of-a-change-behind-a-link-inside-a
pullRequest: 775
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-25T09:50:43.260Z
updatedAt: 2026-12-25T11:39:13.607Z
finishedAt: 2026-12-25T11:39:13.607Z
---

Left out of b628ce34, and in Known gaps of docs/sandbox/README.md. A project tracks .claude/settings.json -> ../notes/x.json. An agent started there can write notes/x.json, and nothing is told: only links that a commit replaced while the agent ran are followed. Likely fix: run readBehind (src/main/sandbox/settings-behind.ts) on every closed settings folder at the start and after each turn, or close what the links lead to at the start.

<!-- comment 2026-12-25T09:51:37.046Z -->

To be done before agents run in the sandbox by default: it is the same gap as b628ce34, reached by starting a new agent.

<!-- comment 2026-12-25T10:39:05.751Z -->

Pull request #775 opened: Tell of a change behind a link that a closed settings folder had at the start https://github.com/naeemba/dashboard/pull/775

<!-- comment 2026-12-25T11:33:15.611Z -->

Review loop on #775 ended floor-addressed: 2 rounds, 7 findings fixed, 0 rejected, no review thread left open. The design the card asked for is unchanged. Head ed0a19ce4: checks, windows, readme and CodeQL's javascript-typescript job pass. One check is red: CodeQL 'Analyze (actions)' finished its analysis, then failed on a GitHub API 'Not Found'. CodeQL runs on #774, #776 and main failed in the same half hour, and main's newest run passes. GitHub refuses a rerun of that run, so it stays red until a new commit. No check is required to merge. Ready to merge if that red check is accepted.

<!-- comment 2026-12-25T11:39:13.360Z -->

Pull request #775 merged: Tell of a change behind a link that a closed settings folder had at the start https://github.com/naeemba/dashboard/pull/775
