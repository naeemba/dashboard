---
id: 7de848fb-5395-4814-a5b2-a8edc0240c72
title: A broken profile opens main as a Claude screen with no sandbox, without a word
column: Done
order: 813
priority: high
milestone: v3
parent: null
branch: a-broken-profile-opens-main-as-a-claude-scr
pullRequest: 823
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-26T15:22:45.621Z
updatedAt: 2026-12-27T00:15:02.913Z
finishedAt: 2026-12-27T00:14:27.793Z
---

Found reading #812 while merging it into #793. When a rule names a profile that is broken, or an agent the app does not know, runnerAgent (runner-agent.ts) returns null and the page falls back to a Claude screen. Someone who mistypes the agent in a profile meant to hold main to the sandbox gets a main with no sandbox, and nothing says so. On a machine with no Claude it opens a screen that cannot work.

agents-decision-18 and the table in the agents README list this fallback as intended, so the change revisits that decision: say what is wrong with the profile and start nothing, as opposed to no rule at all, which keeps today's Claude screen.

Also here, narrower: messages written in the sandbox are dropped only when the receiver has left the sandbox (mailbox.ts). A main replaced by another sandboxed agent with more rights before delivery still gets a message approved for the weaker one. messages-decision-8 does not cover it.

Done when: a broken profile or unknown agent is named to the person and starts nothing unsandboxed, with a test; and the mailbox case is closed or decided.

<!-- comment 2026-12-26T23:42:59.609Z -->

Pull request #823 opened: Start nothing where a mistake in the rules left main without its sandbox https://github.com/naeemba/dashboard/pull/823

<!-- comment 2026-12-26T23:43:20.406Z -->

Pull request #823 opened: Start nothing where a mistake in the rules left main without its sandbox https://github.com/naeemba/dashboard/pull/823

<!-- comment 2026-12-27T00:11:53.846Z -->

#823 converged, ready to merge. The review loop ran 3 rounds: 11 findings addressed, none rejected, nothing open. CI passed on the head commit. The loop kept the design and settled two edges of it: after a mistake in the rules, a message in main's pane starts only an agent the rules name, and an agent picked by hand is no longer refused with the mistake, but held as the rules that do read say. Not merged: that is left to the user.

<!-- comment 2026-12-27T00:14:27.345Z -->

Pull request #823 merged: Start nothing where a mistake in the rules left main without its sandbox https://github.com/naeemba/dashboard/pull/823

<!-- comment 2026-12-27T00:15:02.835Z -->

Pull request #823 merged: Start nothing where a mistake in the rules left main without its sandbox https://github.com/naeemba/dashboard/pull/823
