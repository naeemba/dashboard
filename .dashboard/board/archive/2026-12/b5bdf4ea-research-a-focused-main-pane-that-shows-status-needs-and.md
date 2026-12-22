---
id: b5bdf4ea-288c-4add-91d3-79047294c469
title: "Research: a focused main pane that shows status, needs and outcomes instead of the full transcript"
column: Done
order: 600
priority: medium
parent: null
createdAt: 2026-12-22T11:01:40.854Z
updatedAt: 2026-12-22T11:04:09.756Z
finishedAt: 2026-12-22T11:04:09.756Z
---

The user mostly uses the main pane to see status: what came out, what needs them, what to check. The detail (messages in and out, commands run, tool output) should stay reachable but not be what they read. Research what the main pane (the Claude screen, src/renderer/chat; docs/chat/README.md) could become: e.g. a summary/digest view over the transcript, collapsing tool runs and worker notices, pinned 'needs you' and 'to check' items, a timeline of outcomes, a toggle between digest and full transcript. Look at how other tools handle this: agent/IDE UIs (Cursor, Windsurf, Zed agent panel, GitHub Copilot agent, Devin, OpenHands, Claude Code's own verbose/compact modes, Claude.ai/ChatGPT tool-call collapsing), CI dashboards, chat-ops tools, and any open-source orchestration UI with a supervisor view. Give 2-3 concepts with an ASCII mockup each, what they need from data the app already has (notices, reports, pane queue, board, needs-you list), keyboard-first (conventions-rule-1), and a recommended first slice as card-sized steps. Cite sources. Result as a comment on this card, then move the card to Done.

<!-- comment 2026-12-22T11:04:02.021Z -->

## Research result: a focused main screen

**Short answer:** don't build a second screen. Add a **digest view** to the transcript the Claude screen already draws, with a key to switch between it and the full transcript, plus a **pinned strip** for what needs you and what to check. The app already holds nearly all the data. The one new piece is splitting the transcript into turns. A timeline of outcomes (concept C) is a good follow-up, but it needs events the transcript doesn't record.

### What others do (sources)

- **Claude Code**: by default each tool call is folded to a short summary, and Ctrl+O opens the full transcript with tool detail, timestamps and model. When Anthropic made the condensed view the default, users pushed back hard on hidden actions, so the detail has to stay one key away. https://www.theregister.com/2026/02/16/anthropic_claude_ai_edits/ , https://github.com/anthropics/claude-code/issues/14511
- **Qwen Code**: compact mode swaps each batch of tool calls for a one-line label in git-commit style, written by a fast model, with Ctrl+O back to full. Its design doc compares this with Claude Code: Claude Code treats detail as a temporary peek, while Qwen keeps it as a standing preference. In compact mode a confirmation prompt is always shown expanded. https://qwenlm.github.io/qwen-code-docs/en/users/features/tool-use-summaries/ , https://qwenlm.github.io/qwen-code-docs/en/design/compact-mode/compact-mode-design/
- **ChatGPT**: tool steps collapse under a "Worked for Xm" row. Users file bugs when a call leaks outside that row, which shows the collapse is what people expect. https://community.openai.com/t/tool-calls-are-being-dumped-outside-the-worked-for-section/1399987
- **GitHub Copilot agent**: an agents panel and "mission control" show each session's state, and the session log sits one click behind it. A commit links to the session that wrote it. https://github.blog/changelog/2025-11-27-a-mission-control-to-assign-steer-and-track-copilot-coding-agent-tasks/ , https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/track-copilot-sessions
- **Devin**: a Progress tab groups shell, editor and browser steps under sub-tasks. Session Insights adds a colour-coded timeline of key events and the problems the session hit. https://docs.devin.ai/work-with-devin/devin-session-tools , https://docs.devin.ai/product-guides/session-insights
- **Zed agent panel**: a bar above the message box lists the files edited, with line counts. One key opens all the changes in a single multibuffer to accept or reject. https://zed.dev/docs/ai/agent-panel
- **Windsurf / Devin Desktop**: a collapsed group of agent steps shows a diff summary that opens a multi-diff of that group's files. https://docs.devin.ai/desktop/changelog
- **OpenHands**: the agent works from a filtered "view" of the full event store, and the UI renderer owns grouping and collapse. The view and the full log are kept apart, which fits a digest as a lens over one transcript. https://docs.openhands.dev/sdk/arch/events
- **CI**: GitHub Actions job summaries put markdown a step writes at the top of the run page, above the logs. Buildkite annotations do the same on the build page. https://github.blog/news-insights/product-news/supercharging-github-actions-with-job-summaries/ , https://buildkite.com/docs/pipelines/configure/annotations
- **ChatOps / incidents**: Rootly pins a live summary block at the top of each incident channel with key moments under it. incident.io builds its timeline from status changes and pinned messages ("a story, not a log"). PagerDuty pins the incident info in the channel. https://rootly.com/changelog/catch-up-on-any-incident-in-seconds-with-ai-timelines.md , https://docs.incident.io/post-incident/timeline
- **Orchestrators** (Conductor, Vibe Kanban, Claude Squad): a list of agents, each in a status column, with diff review per agent. Not one of them gives the supervisor a digest of its own conversation. That gap is this card. https://nimbalyst.com/blog/best-agent-management-tools-2026/

The pattern most of them share: **a summary row by default, detail one key away, anything that needs you always expanded, and status pinned above the log.**

### What the app already has

- `ChatEntry` (`src/shared/chat/chat-transcript.ts`): `user`, `text`, `tool` (with `steps`, `usage`, `job`), `event` (`startsTurn`, `job`), `notice`, `shell`. Turn boundaries can be worked out from `user` entries and `startsTurn`.
- Worker reports already fold to one line (`report-line.ts` → `finishedReport`). Information-only notices already arrive as one block (`held-notices.ts`, chat-decision-19). Job cards show their state (`chat-job.ts`).
- Needs you (`src/shared/manager/needs-you.ts`): asking / died / stalled / in Review with no review / checks failed / leftover worktree, each with a `projectPath` and a `NeedTarget`. Filtered to this project, it is the "needs you" list.
- Workers popup, pane queue, task panel, agents list (Alt+A): this is the "running" state, and each already has a count.
- Board: Review column, pull request status from the sweep (board-decision-9), and card moves (the `board: … Doing → Review` commits).
- Main's final messages: the user's prompt hook makes every task-ending reply a scoreboard (**Changed / Numbers / Caveat / Decision**). That turns main's outcomes into lines a parser can read. A `Decision:` block *is* a "needs you" item. Main's question box (permission, question, form) already floats over the prompt and stays as it is.
- Free Alt letters today: **J, K, V**.

---

### Concept A: Digest lens (switch between digest and full transcript)

The same transcript, drawn one row per turn. A turn shows what you asked, a folded "worked" row, and Claude's last message. Everything in between (tools, agents, thinking, extra messages from Claude) is counted, not drawn. Consecutive worker reports and notices merge into one row.

```
 ▸ you   land 1612 and start the two Todo cards                    14:02
   ⋯ worked 6m · 23 tools · 2 agents · 1 job ✓                      (Enter)
   ◆ Changed: #1612 merged; 2 workers started on 3f1a, 9c0e.
 ─────────────────────────────────────────────────────────────────────
 ▸ 3 workers reported · w-3f1a ✓ #1620 · w-9c0e ✓ #1621 · w-77b2 ✗ stalled
   ⋯ worked 2m · 9 tools
   ◆ Changed: both PRs in Review; 77b2 restarted.
   ◇ Decision: land #1620 now, or wait for #1621's re-run?   ← pinned
 ─────────────────────────────────────────────────────────────────────
 [digest]  Alt+V full transcript · ↑↓ turns · Enter unfold · Alt+G link
```

- **Data:** only `ChatEntry[]`. A pure `digestTurns(entries)` module with a test (workflow-rule-2), building on `finishedReport`, `heldNoticesList` and the job cards.
- **Keys:** the selection keys walk turns. Enter unfolds the selected turn in place. The switch key flips the lens and keeps the same entry selected and scrolled to, so nothing is lost when you switch (the Claude Code complaint). A key on the screen (`screen.digest`?) goes in actions.ts and help.ts (keys-rule-1/2).
- **Rules from the research:** a turn waiting on a question, or with a failed tool or job, is always unfolded (Qwen's forced expansion). The live turn stays drawn in full while it streams.
- **Cost:** none in tokens. A model-written label per turn (as Qwen and Claude Code do) is optional. Leave it out: chat-decision-19 already measured app notices waking main as 18% of usage.

### Concept B: Pinned status strip, "Needs you / To check / Running"

A short band pinned at the top of the Claude screen (Rootly's live block, a CI job summary, PagerDuty's pinned info). Each row is something you can act on. Enter goes to its target, the same as on the manager page.

```
┌ NEEDS YOU (2) ─────────────────────────────────────────────────────┐
│ ◇ main: land #1620 now, or wait for #1621's re-run?       2m  ↵ answer │
│ ✗ #1618 checks failed · "Pane pool: queue ..."            14m ↵ pane   │
├ TO CHECK (3) ──────────────────────────────────────────────────────┤
│ ● #1620 in Review, loop clean            ↵ PR    ● #1621 in Review   │
│ ● job pnpm check ✗ (lint: 2)             ↵ log                       │
├ RUNNING ───────────────────────────────────────────────────────────┤
│ 2 workers working · 1 paused · 3 queued · 1 task 4m              │
└──────────────────────── Alt+K walk strip · Z snooze · Esc back to box ┘
   …transcript (full or digest) below…
```

- **Data:** `needs-you.ts` filtered by `projectPath` (already has `since`, `target`, snooze), the last `Decision:` block from main's final message, Review cards with pull request status from the board, failed job cards, and the existing workers/queue/task counts (`chat-workers-view`, `chat-task-panel`).
- **Keys:** one key moves the keyboard into the strip (as the task key does for the task panel). Arrows walk it, Enter goes to the target, Z snoozes (manager-decision-4), Escape returns to the box.
- **Caution:** the `Decision:` parse depends on the user's own hook format. When it's missing, fall back to "main's last reply ends in a question". Never invent items.

### Concept C: Outcome timeline (the session as a story)

A third lens: only the things that happened, newest first, as in incident.io or Devin Session Insights. Each row is a card moving, a PR opened or merged, a worker's report sentence, a job's verdict, or main's `Changed:` line. Enter jumps to that place in the full transcript (a commit linking to its session, as Copilot does).

```
 TODAY
 14:31  ✓ merged      #1612 Pane pool queue                  board → Done
 14:24  ◆ main        Changed: both PRs in Review; 77b2 restarted.
 14:20  ✗ stalled     w-77b2 "Manager status line" 30m quiet
 14:18  ● Review      #1620 opened by w-3f1a
 14:09  ✓ job         pnpm check passed (3m 12s)
 14:02  ▸ you         land 1612 and start the two Todo cards
 ─────────────── Enter: go to it in the transcript · / filter ───────────
```

- **Data:** the transcript gives reports, jobs, `Changed:` lines and prompts. Board moves and merges are **not** in the transcript. They need the board's `.dashboard` watch, or its git commits, read into a per-project event list, and that is the new piece. After a restart, the timeline is only as long as that store.
- Best value: catching up after being away ("what happened since 13:00"). It would also make a good daily export.

---

### Recommendation and first slice

**Do A first, then B. Make C a later card.** A gets the most reading time back for the least risk: it is a pure function over data already in memory, with no new store and no token cost. B mostly reuses `needs-you.ts`. C needs a new event store.

Steps, each the size of one card:

1. **`digestTurns` decision module + test** (`src/shared/chat/chat-digest.ts`): splits entries into turns of {prompt or notice group, counts of tools/agents/jobs/failed, final text}. A turn with an open question, a failed tool or a failed job is marked as always unfolded.
2. **Digest lens on the Claude screen + switch key** (Alt+V proposed, free today): draws the turns, Enter unfolds in place, the switch keeps the selected entry, the live turn is drawn in full. Includes an `ACTIONS` row, the help.ts blurb and docs/chat README. Per-screen choice, remembered.
3. **Merge consecutive worker reports and held notices into one row** in the digest: "3 workers reported · …", each with its `report-line` and pane link. Unfolding one shows the full report.
4. **Pinned "Needs you" strip, smallest version:** this project's `needs-you.ts` items plus main's last `Decision:` block. Key to enter it, Enter to go, Z snooze. Hidden when empty.
5. **"To check" + "Running" rows in the strip:** Review cards with PR state, failed jobs, and the worker/queue/task counts the foot already has.
6. *(later)* **Outcome timeline:** a per-project event store from board moves and PR sweep changes, then the lens from Concept C.

**Open question for the user:** should the digest be the default lens (Claude Code's choice) or opt-in? The research leans toward default plus a remembered switch. The backlash Claude Code got was about detail being *removed*, not about it being folded.
