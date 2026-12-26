---
id: 99f36655-6604-4b7c-8529-217946edfc92
title: "v3 stage 2: the welcome screen, for a first launch with or without Claude"
column: Done
order: 799
priority: high
milestone: v3
parent: null
branch: v3-stage-2-the-welcome-screen-for-a-first-l
pullRequest: 800
assignee: Naeem Baghi
agent: terminal 11
createdAt: 2026-12-25T21:10:03.811Z
updatedAt: 2026-12-26T00:06:26.679Z
finishedAt: 2026-12-26T00:06:26.679Z
---

Build the welcome screen from the approved mockup: ~/Documents/dashboard-v3/welcome-screen/ on this machine (welcome-screen.html, the PNGs, source/). It is the first launch of stage 2 in docs/research/v3-plan-details.md. Read the mockup and its source first; it holds the words, the spacing and the keys.

## Agreed with the owner

The mockup as it is, with three changes:
1. Notices go into Look, so there are seven steps.
2. The order is: Welcome, Your agent, First project, How much freedom agents get, How many workers at once, Look (with notices), Ready.
3. It starts light or dark as the computer is set. Only a person who has chosen no theme is touched.

And the Inter font ships with the app, for this screen and the new look (appearance.v3), with its licence file. The old look keeps its font.

## How it works

- Opens once, for a new user: nobody who already has settings, projects or records sees it, as on any machine that ran 2.x. Again from Settings and by a key action. Stopping early keeps what was chosen so far, and it does not come back by itself.
- Enter goes on, Esc goes back, arrows choose, Space flips a switch or opens a list, C copies. A click chooses and does not go on: write that down as a decision, since it departs from conventions-rule-1.
- Your agent lists only agents the app has a recipe for, never Codex or Antigravity before theirs. Claude first where it is signed in. The page notices an agent installed or signed in while it is open. The app never handles a sign-in (agents-rule-4): it shows the agent's own command. An agent that needs a named model has it chosen here, with where the code goes, and cannot be left without one. The choice becomes the profile that main, workers and the manager use.
- Freedom writes the real permission level and sandbox switches; Windows shows its own two choices under the plain warning.
- First project finds git repositories changed last in the usual places, within a small limit of time and depth, and never blocks the window.
- The missing base parts (a switch, a choice row, a group box) are made as base parts, shown on the base parts page, for the settings screen to use later.

## Say only what is true

Each choice has to take effect in the app as it is now. Check it: a person who picks OpenCode gets it as main, as workers and as the manager, and Protected is really on for the agent they picked, Claude too. Where something is not there yet, do not claim it on the screen: say in the pull request what is missing and what the screen shows instead, and put it first in the report.

## Working rules

main is v3; do not touch 2.x. Pick where there is a sensible answer and list the picks; stop only if the card turns out wrong. Docs and the help dialog in the same pull request, with pictures of every step, dark and light, at 1000 by 700 and large. Look at them beside the mockup and correct what differs. Test in a separate copy of the app with its own HOME, XDG_CONFIG_HOME and user data folder: no agent, one, several, one not signed in (stand-ins, never a copied sign-in), first start, second start, stopping early, and a user of 2.x who must not see it. One vitest run and one copy of the app at a time; subagents run no tests. Clean up after.

<!-- comment 2026-12-25T23:08:20.242Z -->

Pull request #800 opened: Open a welcome screen at a new user's first launch https://github.com/naeemba/dashboard/pull/800

<!-- comment 2026-12-25T23:08:33.739Z -->

Pull request #800 opened: Open a welcome screen at a new user's first launch https://github.com/naeemba/dashboard/pull/800

<!-- comment 2026-12-25T23:27:29.433Z -->

No review worktree: 1:6 is idle (done) and holds /home/sharp/Workspace/personal/dashboard.worktrees/v3-stage-2-the-welcome-screen-for-a-first-l: pane send 1:6 to continue it, or pane release 1:6

<!-- comment 2026-12-26T00:05:52.224Z -->

Review loop on #800 converged in 3 rounds, CI passed on 17a3618df: ready to merge. 14 findings fixed, 1 rejected as out of scope (font licences, issue #805). Still short of the card, and said on the screen: the chosen agent does not yet run main, the workers main dispatches or the manager, which stay on Claude's screen with no sandbox; it reaches only agents opened with New Agent.

<!-- comment 2026-12-26T00:06:26.583Z -->

Pull request #800 merged: Open a welcome screen at a new user's first launch https://github.com/naeemba/dashboard/pull/800
