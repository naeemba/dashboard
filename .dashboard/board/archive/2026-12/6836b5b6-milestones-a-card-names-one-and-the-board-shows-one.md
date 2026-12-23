---
id: 6836b5b6-6d53-43fb-958d-85a9e98e4fb9
title: "Milestones: a card names one, and the board shows one milestone at a time"
column: Done
order: 733
priority: high
parent: null
branch: milestones-a-card-names-one-and-the-board-s
pullRequest: 730
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-22T22:28:05.943Z
updatedAt: 2026-12-23T00:30:47.476Z
finishedAt: 2026-12-23T00:30:47.476Z
---

Agreed with the user 2026-12-23 after discussion. Problem: a project runs the current version and the next (v3, in steps) at once; the board cannot tell which cards are which, so the user cannot see "how is v3 going" and agents pick up cards from the wrong one.

Want:
1. A card has an optional milestone, a free name. A slash makes one level of nesting: `2.85`, `v3/alpha`, `v3/beta`, `v3/phase 1`. No milestone = unplanned. Stored as one line in the card's Markdown header (`milestone: v3/beta`), readable without the app.
2. The board knows nothing of a project's release process, versions, tags or branches: a milestone is only a name. Nothing is added to the project; dropping the app leaves Markdown cards with a milestone line.
3. Set it from the card dialog (a Milestone row the arrows walk, existing names offered, a new one typed), on several marked cards at once, and with `board set <id> --milestone <name>`, `board add --milestone`, `board list --milestone <name>` (a parent name lists its children too).
4. A switcher over the columns: each open milestone, a parent with its children under it, plus `unplanned` (with its count) and `all`. One key cycles, arrows pick; remembered per project. The columns show only that milestone's cards. Unplanned cards show only under unplanned and all.
5. A status line for the chosen milestone: done/total, how many need the user (Review waiting on them, a blocked worker), and next (top of Todo). A parent sums its children.
6. Closing a milestone is by hand on the board: it leaves the switcher; its cards stay reachable by / search, f filter and `all`.
7. Main and workers: "start the Todo cards" means the named or shown milestone's; the board command's usage says so.
Docs: docs/board README, decision entries for milestone-as-name and nesting by slash; help.ts for the new keys.

<!-- comment 2026-12-22T23:54:07.206Z -->

User, 2026-12-23: the board gets a top row. Its left side holds the milestone switcher and the chosen milestone's status line; its right side will hold search, sort and filter (a later card, under discussion; today's filter strip that spans the whole width moves into it then). Build the row as that container, with only the left side filled now. It must fit a 15" 1080p laptop at 125–150% scaling (about 1280–1536 px, less with the drawer open): the status line shortens before the switcher ever hides. Screenshots at 1280, 1536 and 1920 px.

<!-- comment 2026-12-23T00:12:38.140Z -->

PR #730 opened. No screenshots yet: the screenshot script refuses to run while the installed app holds ports 9433/9434, and I did not stop the app. The PR body has the exact command to run at 1280/1536/1920 once the ports are free. The shown milestone and closed milestones are kept per machine in the window, so `board list` can't tell which milestone the board shows; the usage tells agents to ask.

<!-- comment 2026-12-23T00:12:46.332Z -->

Pull request #730 opened: Milestones: a card names one, and the board shows one at a time https://github.com/naeemba/dashboard/pull/730

<!-- comment 2026-12-23T00:30:11.217Z -->

Review loop converged, ready to merge. 2 rounds, 8 findings fixed, none rejected (de67fd04f, d2ec36b17, 00042e55d). CI green on the head commit. Still open from before: no 1280/1536/1920 screenshots yet, because the screenshot script needs ports 9433/9434 and the installed app holds them.

<!-- comment 2026-12-23T00:30:47.303Z -->

Pull request #730 merged: Milestones: a card names one, and the board shows one at a time https://github.com/naeemba/dashboard/pull/730
