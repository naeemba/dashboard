---
id: 2150ad2b-43ed-4b4c-8b94-1c632b1438c6
title: "Research: T3 Code (open-source T3) vs Dashboard, and what to borrow"
column: Done
order: 545
priority: medium
parent: null
createdAt: 2026-12-15T21:14:10.434Z
updatedAt: 2026-12-15T21:14:20.028Z
finishedAt: 2026-12-15T21:14:20.028Z
---

Research only, no code changes. Which T3 project is open source, how T3 Code differs from Dashboard (agents, sessions, workers, board, terminal, git/PR, review, keys, platform, remote, licence, activity), and ideas worth borrowing, especially for running Codex (card bae98679).

<!-- comment 2026-12-15T21:14:15.317Z -->

T3 Code vs Dashboard: full write-up (2026-12-16, research only, no code changed)

WHICH PROJECT
- T3 Chat (t3.chat, Theo / ping.gg) is a closed-source hosted multi-model chat app. There is no pingdotgg repo for it; the GitHub hits are community clones from its 2025 "cloneathon" (thom-chat, NotT3Chat, ...). T3 Code's own docs mention T3 Chat only as the paid account that raises the T3 Connect machine limit.
- T3 Code (github.com/pingdotgg/t3code) is the open-source one, MIT licensed, "the open-source control plane for coding agents". This is the one I compared. Cloned at main (2026-12-15, "fix(shared): bare dotfile links ... (#56901)"). I read README, docs/README, internals 01 architecture and 03 providers, user docs on providers-codex, providers-claude, subagents, source-control, diffs, terminal, workflows, keybindings, remote-access, outside-agents, permission-modes, usage, thread-sidebar and t3-json, plus apps/server/src/provider, packages/provider-core ProviderAdapter.ts, packages/contracts orchestrationV2.ts and codexLaunchArgs.ts.

WHAT EACH IS FOR
- T3 Code: one chat-thread interface over every coding agent on your machine (Claude Code, Codex, OpenCode, Grok Build, Antigravity, Kiro, Pi, Muse, fx, any ACP agent). Its main pitches are using your existing subscriptions, being remote-first (phone, web, desktop), and being fast.
- Dashboard: a keyboard-first Electron terminal workspace, one page per project. Each page has a main Claude session that dispatches work into worker panes, plus nvim, a kanban board the agents write to, notes and a browser, all built around the Claude Code workflow.

COMPARISON
| Area | T3 Code | Dashboard |
|---|---|---|
| Agents | 10+ providers behind one ProviderAdapter. Orchestration and clients read declared capabilities, never provider names (internals/03_providers.md) | Claude Code only. Codex is the open research card bae98679 (PR #628 closed, parked) |
| How Claude runs | @anthropic-ai/claude-agent-sdk (ClaudeAgentSdkQueryRunner in orchestration-v2/Adapters) | Agent SDK query() on the Claude screen (docs/chat), interactive `claude` CLI in pty panes |
| How Codex runs | `codex app-server` JSON-RPC (codexLaunchArgs.ts, typed client in packages/effect-codex-app-server). Signs in through the CLI, through ChatGPT device code or with an API key. Supports several accounts via CODEX_HOME "shadow homes" | Not at all |
| Other agents | ACP (Agent Client Protocol), strictly to the spec, with no per-vendor hacks | none |
| Sessions | Threads, stored as event-sourced orchestration (Orchestrator, EventSink, EffectWorker; one DB transaction plus an outbox). Threads are pinned/active/settled/snoozed. A thread can switch model or provider mid-thread | Panes and the Claude screen. Conversations resume after restart by pane.restore; the pane host outlives the app |
| Parallel work | One thread per task, optionally in a new worktree. "Same prompt, multiple models" makes one worktree per model. delegate_task spawns child threads (another provider, a worktree or a linked machine) | Main dispatches workers into panes (pane run/claim, board ship), capped by workers.cap/totalCap with a queue, a worktree per shipped card, and a machine-wide jobs queue for heavy runs |
| Coordination | Parent thread and delegated subagents. A child can never exceed its parent's permission mode, and approvals bubble up to the parent | Main/worker: workers report back to main (pane finish/report), with a briefing in the system prompt and worker-brief.md, cross-project refusal, and a roster |
| Board | No kanban. Linear and Jira issue integrations, plus Workflows (Labs): durable TS scripts with steps, asks, schedules and webhooks | Kanban in .dashboard/board/, written by both the app and agents through `board`. A move into Ship starts an agent in a worktree, the PR moves the card, and Review runs /pr-loop |
| Terminal | Integrated terminals on the host with server-side scrollback (5000 lines / 8 MiB). The chat is the primary surface | The terminal is the primary surface: xterm over node-pty in a separate pane host, plus nvim and systemd scopes per pane on Linux |
| Git / PR | Built-in: per-turn diffs, branch compare, one-button commit/push/PR. Forges: GitHub, GitLab, Forgejo/Gitea, Bitbucket, Azure DevOps and more. Auto-merge, revert PRs, checkpoints in hidden git refs | Worktree per card, frozen install on worktree.make, the forge is GitHub or GitLab, `pr land` / `pr wait`, the PR drives the card's column |
| Review | A PR view with diffs, checks and draft line comments. Inline review comments on any diff go to the composer as context chips. "Review guides" (beta): Claude or Codex writes an ordered tour of a PR. "Watch/babysit a PR": polls every 2 min and wakes the agent on failed checks, comments, conflicts or a merge | The review loop: /pr-loop on the card's worktree, merging on green CI when merging is on |
| Keyboard | Rebindable keybindings, a command palette (mod+K), composer pickers (mod+shift+m model, e effort, a permissions, x workspace) | Keyboard first is a hard rule: the ACTIONS table drives the handler, help, settings and which-key, with modes per project |
| Permissions | Supervised / Auto-accept edits / Auto / Full access per thread. Only modes the provider natively enforces are offered (never emulated). Managed policy can cap them | Claude's own modes. Workers run in auto mode, and the board guard is a PreToolUse hook |
| Platform | Server (apps/server) plus web, Electron desktop (44.x), iOS/Android apps, and the `t3` CLI. macOS, Windows, Linux, WSL, Nix | Electron 45 desktop app. macOS, Linux and Windows (Windows uses the terminal instead of the Claude screen) |
| Remote | Remote-first: T3 Connect relay, LAN/Tailscale pairing, device approval, guest links, linked machines. An MCP endpoint with OAuth lets outside agents (Claude Code, Codex, ChatGPT) drive threads | remote-host: a second Dashboard screen over plain ws://, 127.0.0.1 by default, through an ssh tunnel or a bind to a Tailscale address |
| Agent tooling | T3 MCP tools injected into every thread (delegate_task, PR tools, html_render, secrets via 1Password) | `dashboard` MCP server and command (board, pane, project, browser, jobs, feedback) |
| Usage | Usage across all providers, API-equivalent cost, pooled subscription limits, reset credits. Errors are classed as usage_limit with a reset time | Token usage per project and pane (docs/usage), budget |
| Licence | MIT, plus a trademark policy (forks rebrand) | package.json says MIT, but there is no LICENSE file in the repo |
| Activity | ~101.7k stars, ~17k forks, v0.1.16 (2026-12-12) with daily nightlies. The last 200 commits all fell between 2026-12-15 02:00 and 21:00. PR numbers are past #56900. Small external PRs only; features need an approved discussion | Single-team project, v2.76.0, ~2.9k commits in the last month |

WHAT T3 HAS THAT DASHBOARD DOESN'T (worth knowing)
- Multiple providers behind an adapter with honest, declared capabilities (sessions, threads, turns, streaming, tools, approvals, planning, subagents). The UI degrades by capability, not by provider name.
- A working, production Codex integration via `codex app-server`. This is the strongest prior art for card bae98679.
- Checkpoints per turn in hidden git refs, with a rollback that is refused before touching files if the provider can't roll back its conversation.
- PR babysitting that wakes the agent on CI/review events. Review guides. Inline diff comments into the prompt.
- Mobile, web and a relay, with device approval and guest links.
- Durable workflows (step checkpointing, human asks, schedules, webhooks).
- Multiple accounts per provider (CLAUDE_CONFIG_DIR / CODEX_HOME instances).
- Steering: if a shell command or subagent has run for 3 s, T3 asks Claude to background it so Claude can read the user's new message.

WHAT DASHBOARD HAS THAT T3 DOESN'T
- A kanban board that agents write to, with column-driven ship → worktree → PR → review → merge.
- An explicit main/worker coordinator model with a worker cap, a start queue and a machine-wide jobs queue for heavy checks.
- Real interactive terminals as first-class panes, kept alive by a pane host across restarts, plus nvim in the same window.
- A per-project browser the agents drive (browser_* tools) with its own sign-ins.
- Notes (text and handwriting), the manager page across all projects, markets cards, and friction/feedback capture.
- Keyboard-first as a held rule (ACTIONS table → help, settings, which-key).
- The docs pattern and installed skills (/adopt-docs, /work-card, /create-task).

IDEAS WORTH BORROWING (each with where it would go)
1. A runtime interface with declared capabilities and no emulation. Model it on packages/provider-core ProviderAdapter plus OrchestrationV2ProviderCapabilities. In Dashboard it would be a src/shared/agent-runtime/ capability type, read by src/main/workers/dispatch.ts, worker-choice.ts and the chat screen. Its rule: hide a mode or verb the runtime lacks, never fake one (for example, never auto-answer approvals to fake a permission mode). This answers points 4 and 5 of card bae98679 directly.
2. Codex workers through `codex app-server`, not by scraping the TUI. T3's typed JSON-RPC client (packages/effect-codex-app-server, MIT) and its Codex driver (apps/server/src/provider/CodexProvider.ts, Drivers/CodexDriver, CodexDeveloperInstructions.ts) are a working reference for start, turn, steer, approvals, resume and usage. Scope it to workers only behind a worker-choice runtime field (src/shared/workers/worker-choice.ts, `board ship --runtime codex`), and keep main on Claude. The app's guards are Claude PreToolUse hooks, so for Codex the board guard has to be enforced in the `dashboard` MCP/command layer instead (board-cli.ts already refuses bad moves). Main's briefing goes in through Codex developer instructions.
3. Wake an agent on PR events. T3's "watch/babysit" polls every 2 minutes and wakes the thread on failed checks, new review comments, conflicts or merge/close, and stops on its own after 10 comment-only wakes or 8 read failures. Dashboard already polls PRs to move cards. Sending the card's worker a message on those events would go in src/main/ship/ (review-flow.ts / pull-request-ended.ts) via pane send. That avoids a full /pr-loop restart for a single red check.
4. Per-turn diff with inline comments back into the prompt. On the Claude screen (docs/chat), show the files a turn changed. Selecting lines in a diff adds a comment chip to the prompt box, so several comments go to the agent in one message. It fits keyboard-first: lines become rows walked with the arrow keys, and Enter adds a comment.
5. Usage limits as a class. Recognise a usage_limit failure with its reset time and queue the worker until then, rather than showing a dead pane. This goes in src/main/workers (pane pool queue reason) and docs/usage. Also borrow multiple accounts through CLAUDE_CONFIG_DIR instances, so a worker can be shipped on a second subscription.

Not worth borrowing now: T3 Connect relay / mobile (large and server-centric; remote-host already covers a second screen), ACP for every agent (spec maturity varies, and T3 itself had to carve out first-party exceptions), and Workflows (the board's columns plus the jobs queue already cover the multi-stage flow).

Clone left at /tmp/t3research.Iwph/t3code for follow-up reading.
