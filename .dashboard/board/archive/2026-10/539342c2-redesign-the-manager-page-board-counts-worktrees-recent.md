---
id: 539342c2-4317-4969-ae4e-f6ffd0c39fcb
title: "Redesign the manager page: board counts, worktrees, recent activity, token trend"
column: Done
order: 16.034825870646767
priority: high
parent: null
branch: manager-page-redesign
pullRequest: 64
updatedAt: 2026-10-05T13:37:23.770Z
finishedAt: 2026-10-05T13:37:23.770Z
---

The manager page looks like a bare terminal page and is mostly empty. Improve its UI so it reads like an app, not a terminal. Add: (1) board counts on each project row (doing / review / todo). (4) Recent activity: latest card moves and merges across all projects, newest first. (5) Token trend: small per-day bars for the week beside the 5h/week/all columns. Also show each project's worktrees with dirty state, and let a worktree be deleted from there. Not wanted for now: a 'needs you' column or an 'in flight' list.
