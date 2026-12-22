---
id: 3ddbec1d-4f15-4d30-9409-99ab6703bd8d
title: Review every decision in the app from first principles
column: Done
order: 16.134328358208954
priority: high
parent: null
branch: work-board-card-3ddbec1d-4f15-4d30-9409-99a
pullRequest: 165
createdAt: 2026-11-01T20:03:57.126Z
updatedAt: 2026-11-01T20:58:16.310Z
finishedAt: 2026-11-01T20:58:16.310Z
---

A first-principles review of the whole app: assume every basic decision is wrong until it earns its place. For each one ask why we do it this way, what it costs the user, and whether there is a better approach. Report only; no code changes. The user picks what to act on.

Stance
- Start from the user's real job: running several projects, each with a main Claude session that dispatches work to worker panes, plus their board, notes and docs. Judge every decision by whether it serves that job, not by whether it is consistent with the rest of the app.
- Recorded decisions (docs/<feature>/decisions.md, hard-rules.md, the CLAUDE.md rules) are the things under review, not the authority. Read each entry's reasoning, then argue against it. Keep it only if the argument fails.
- "It already exists" and "it took work" are not arguments. Neither is "Claude Code does it this way".
- No contrarianism for show: a decision that survives gets one line saying why it survived.

What to review (at least)
- The product itself: is a dashboard of terminals the right shape? Main session plus worker panes, versus fewer, better-supervised agents, versus something else. What does the user still do by hand that the app should do, and what does the app do that nobody uses?
- Platform: Electron, xterm.js, node-pty, the Agent SDK screen alongside CLI panes (two ways to run Claude: is that one too many?).
- Architecture: main/renderer/preload/shared split, IPC design, the socket and CLI, state ownership (what lives in board.json, userData, ~/.dashboard, memory), file watching, the single-window model.
- Work model: the board columns and their rules (Ship, Review, Done-on-branch-first), worktrees per card, the dispatch protocol (claim/run/release, SendMessage reports), pr-loop and merge flow, version bumps on every card.
- UX: keyboard-first rules, modes and mode keys, which-key, the manager tab, the drawer, notes, the Claude screen, settings. Where does the user wait, click twice, or lose their place?
- Process rules: docs per feature with hard-rules/decisions/history, the module-plus-test rule, file-size limit, refusal rules. Do they pay for themselves, or slow every change down?
- Reliability: what breaks on restart, on a crash, on a dead network, with two windows, with a missing folder.
- Security: the socket, panes that run any prompt, permission modes, secrets in env.

Method
- Read docs/README.md and every feature's docs first, then the code where a decision is enforced. Use the app in a demo instance (never the user's running app, workflow-rule-1) for UX claims.
- Ground every claim in a file, a doc entry, a measurement or an external source. Mark what is opinion.
- Give each finding a concrete user-visible example: what happens today, what happens with the alternative.

Deliverable
- docs/review/<date>.md, also in the PR body, ranked by impact. Per decision: what it is, the case against it, the best alternative, the cost of switching (small, medium, large), and a verdict: keep, change or drop.
- A short top section: the 5 changes that would matter most, and the 5 decisions that held up best.
- One Backlog card per "change" or "drop" verdict, with the finding in its notes.
- Version bump: patch (docs only, but a merged card bumps).

Related: card dca04e6f (profiling) covers speed and memory with measurements; this card covers whether the design is right. Neither waits on the other.

<!-- comment 2026-11-01T20:28:15.816Z -->

Scope addition: every dependency in package.json, runtime and dev, not only the platform ones. For each: why it is there, its cost (size, maintenance, security record, upgrade breakage), whether stdlib, platform or a few lines would do, whether a better library exists. A Dependencies section in the report, same verdicts.
