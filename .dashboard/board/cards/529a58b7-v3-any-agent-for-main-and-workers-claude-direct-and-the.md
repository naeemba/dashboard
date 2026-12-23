---
id: 529a58b7-6507-405e-979e-3893fed26364
title: "v3: any agent for main and workers, Claude direct and the others over ACP; prototype first"
column: Backlog
order: 47
priority: high
milestone: v3/alpha
parent: null
createdAt: 2026-12-23T23:49:59.222Z
updatedAt: 2026-12-23T23:49:59.223Z
---

Every user picks which AI agent runs main and which runs the workers, by purpose or task: Gemini for research, Codex or Grok for a worker, Gemini on main with Opus on the tasks, or a custom model of their own. Agreed 2026-12-24. Replaces the "main stays on Claude" advice of bae98679's December study.

## Agreed design

- Claude keeps its direct connection (the Agent SDK). Nothing it does today is lost.
- Every other agent connects over the Agent Client Protocol (ACP, https://agentclientprotocol.com): Codex through codex-acp, Gemini, Grok, OpenCode and others through the ACP registry.
- Both kinds feed one shared message format. The screen, board, workers and budget read only that format and never know which connection is behind it.
- The format is based on ACP's, with optional extras for what only some agents have (file rewind, /btw, the /context breakdown). Not shaped around Claude, not cut down to what all agents share.
- Each connection declares what it can do. The app hides or refuses what an agent lacks, ahead of time; it never calls and fails.
- Another direct connection (Codex, say) is added only for a named feature people miss and ACP cannot give.
- The person signs in to the agent itself. The app starts the agent and never holds the login. Provider subscription terms are between the person and the provider, not a blocker here.

Choosing an agent (proposed, details still to be shaped with the user):
- Agents: what is installed.
- Profiles: a name for agent + model + effort + permissions, such as "Research" on Gemini.
- Rules: which profile each purpose uses (main, coding, research, review), overridable per project, per card and per dispatch.

## This card: a throwaway prototype

Prove the shared format before any real code moves. In its own worktree, never merged. One small screen draws both:
- Claude over its direct connection;
- Codex over ACP version 2, as main.

Codex as main must, in one conversation:
1. take a task and start a worker;
2. receive the worker's report while its own turn is running;
3. be refused a command by one of our guards (Codex runs a hook only once it is trusted; the adapter has _codex/hooks/trust);
4. resume the same conversation after a restart (over ACP the agent chooses the session id, not us).

Then, if there is time: one local model, through whichever agent runs it.

Deliver a report in docs/research/: whether one format served both, the draft format, what broke, what each agent lacked in practice, and a go or no-go with the stages of the real work and their size. The report is the only thing merged.

## Our 25 calls against ACP

Read from our code, the ACP docs and the adapters' source on 2026-12-24. Nothing was run, so the prototype should confirm it.

Work on both Claude and Codex (16): query (start, resume), listSessions, getSessionMessages, forkSession, renameSession, send a message, interrupt, close, initializationResult, setModel, setPermissionMode, applyFlagSettings (effort, fast), supportedModels, supportedCommands, stopTask, getTaskOutput.

| Call | Claude over ACP | Codex over ACP |
|---|---|---|
| cancelAsyncMessage (take back a queued message) | yes | partly: rarely in time |
| getContextUsage | partly: total only | partly: total only |
| plan usage | partly: quota/status is a draft | partly: same |
| mcpServerStatus | partly: /mcp as text | partly: /mcp as text |
| reconnectMcpServer | partly: /mcp reconnect | partly: /mcp reconnect |
| toggleMcpServer | partly: /mcp enable, disable | no |
| rewindFiles | no | no |
| askSideQuestion (/btw) | no | no |
| backgroundTasks (move a running task to the background) | no | no |

Also: in-app hook callbacks cannot cross ACP, so done and running marks come from the agent's state updates, and guards stay command hooks. "Retrying after an API error" is not a standard message, and no route was found for showing the running hook. Possible rebuilds: /btw as a temporary forked session, file rewind through git.

## What the real work has to solve

- Messages between projects' mains use Claude's SendMessage; the app needs its own message command.
- /pr-loop runs on Claude's Workflow tool; until it is rebuilt, a Codex worker's pull request is still reviewed by Claude.
- Our instructions name Claude-only tools (ToolSearch, SendMessage, ScheduleWakeup); they need a neutral version.
- The weekly cap reads only Claude's usage; it has to be per provider.
- About 12,000 lines of chat code, tests included, expect Claude's message shapes.
- ACP version 2 is a preview and can still change.
- Terminal panes run each program directly and are not covered by ACP.

## Not checked

Gemini, Grok, Antigravity and OpenCode are in the registry but were not looked at in depth. The December study found Gemini CLI drops its running turn when a new message arrives. Open: what the user's own model on the Mac runs in (Ollama, LM Studio or other).

## Sources

- The December study: docs/research/agent-runtimes.md on branch research-v3-agent-runtimes-behind-one-inter (#628, not merged). Its inventory still helps; its verdict on main, and that Codex has no auto mode, do not hold.
- https://agentclientprotocol.com/protocol/v2/overview and /protocol/v2/prompt-lifecycle
- https://github.com/agentclientprotocol/claude-agent-acp and https://github.com/agentclientprotocol/codex-acp
