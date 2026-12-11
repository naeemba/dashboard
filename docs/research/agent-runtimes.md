# Agent runtimes behind one interface (2026-12-12)

2026-12-12: a point-in-time study, not a rule. Card bae98679, part of the v3 research with the
feature toggles card (4b19fc41) and the column workflows card (ec2a39a0).

Research only. Nothing in `src/` changed. The inventory was read from this branch's `src/` (based
on v2.74.0); every claim about another program cites its docs, keyed to the list in
[Sources](#sources). A claim whose source could not be found says so.

## Short answer

**Go on a narrow seam, not on the whole app.** Put Codex CLI behind one interface as a runtime for
*terminal worker panes only*. Keep main, the Claude screen, the review loop and the budget on
Claude Code. Do not extract an interface across the whole app first: with Claude as the only
implementation, the interface would be Claude's API under another name, and the second runtime
would show it was wrong.

The numbers behind that:

- 245 of 642 non-test files under `src/` name Claude. Most of those name it in comments and
  prose, not in code. The real coupling is narrower but deep: **32 files import the Agent SDK**,
  and the Claude screen (50 files in `src/renderer/chat/`) draws the SDK's own message shapes.
- Of the 19 verbs the app needs (section 2), Codex CLI and Gemini CLI each have 18 with a
  documented route, and OpenCode 17. The count does not separate them; the catches do. Gemini
  throws away a running turn when a message arrives, OpenCode changed its whole API in V2. None
  of the three has the `Workflow` tool `/pr-loop` runs through, nor `SendMessage` between mains.
- A worker on Codex costs the user the board guard until each project's hooks are trusted (Codex
  runs a hook only once it is trusted in `/hooks` [CX-hooks]), the `auto` permission mode (Codex
  has no classifier mode: `on-request` or `never` [CX-ref]), and the weekly cap (the budget reads
  only `~/.claude`).

## 1. Inventory

Where the app touches Claude Code, grouped as the card asks. Paths are under `src/` unless named.

### 1.1 Spawning and flags

| Entry | Where | What it relies on |
|---|---|---|
| Bundled CLI | `package.json` (`@anthropic-ai/claude-agent-sdk` 0.3.332), `forge.config.ts`, `vite.main.config.ts`, `main/chat/claude-process.ts` `claudeExecutable` | the SDK's per-platform binary package, unpacked from the asar |
| Scoped spawn | `claude-process.ts` `withScope`, `explained` | SDK option `spawnClaudeCodeProcess`; the CLI's stderr text |
| Terminal agent command | `shared/panes/shell.ts` `agentArguments`, `claudeArguments`, `agentResumeArguments` | `claude --session-id <id> <prompt>`, `claude --resume <id>` from the user's PATH |
| Worker flags | `main/workers/dispatch.ts` `workerFlags`, `workerArguments`, `workerResumeArguments` | `--settings <json>`, `--append-system-prompt`, `--session-id`, `--name <project>-<pane>` |
| Model, effort, mode | `shared/workers/worker-choice.ts` `choiceArguments`, `choicePreferences`, `EFFORTS`, `PERMISSION_MODES` | `--model`, `--effort low..max`, `--permission-mode auto/acceptEdits/dontAsk/default/plan`; SDK types `EffortLevel`, `PermissionMode` |
| Screen session | `main/chat/chat-sessions.ts` `start` | SDK `query()` with `resume`, `sessionId`, `resumeSessionAt`, `forkSession`, `enableFileCheckpointing`, `settingSources`, `hooks`, `settings`, `env`, `mcpServers`, `includePartialMessages`, `includeHookEvents`, `systemPrompt` preset `claude_code` + `append`, `canUseTool`, `onElicitation`, `extraArgs` (`name`, `thinking-display`, `chrome`) |
| Screen host | `main/workers/screen-host-entry.ts`, `screen-host-server.ts`, `screen-host-protocol.ts`, `screen-host-client.ts` | SDK `query()` in a detached process; hooks, `canUseTool`, `onElicitation` proxied over a socket |
| Live controls | `main/actions/session/configure.ts`, `session-actions.ts`, `rewind.ts`, `main/chat/chat-channels.ts`, `shared/chat/chat-mcp.ts` | `setModel`, `setPermissionMode`, `applyFlagSettings`, `supportedModels`, `interrupt`, `rewindFiles`, `stopTask`, `backgroundTasks`, `getTaskOutput`, `askSideQuestion` (`/btw`), `mcpServerStatus`, `reconnectMcpServer`, `toggleMcpServer`, `getContextUsage`, `forkSession`, `renameSession` |
| Environment | `chat-sessions.ts`, `workers/worker-off.ts`, `chat/chat-chrome.ts`, `workflow/guard-program.ts`, `friction/friction-log.ts`, `command/start-app.ts` | sets `CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS`, `CLAUDE_CODE_SUBAGENT_MODEL(_FORCE)`; reads `CLAUDE_CODE_ENABLE_CFC`, `CLAUDE_CONFIG_DIR`, `CLAUDE_PROJECT_DIR`, `CLAUDE_CODE_SESSION_ID`; strips `CLAUDECODE`, `CLAUDE_CODE_*` |

### 1.2 Hooks

| Entry | Where | What it relies on |
|---|---|---|
| Terminal worker marks | `dispatch.ts` `workerSettings` | `Stop` (done), `Notification` matcher `permission_prompt` (blocked), `UserPromptSubmit`, `PreToolUse` on `LONG_TOOLS`, `PostToolUse`, `PostToolUseFailure` (running), each `node "$DASHBOARD_SESSION" notify` |
| Turn failures | `dispatch.ts` `appSessionSettings`, `workers/turn-failures.ts` | `StopFailure` and its `error` field (`server_error`, `overloaded`) |
| Board and workflow guards | `board/board-guard.ts` `BOARD_GUARD_HOOKS`, `WORKER_GUARD_HOOKS`; `workflow/guard-program.ts` `hookAnswer` | `PreToolUse` matchers `Edit\|Write\|NotebookEdit\|Bash`, `mcp__dashboard__job_run`; `PostToolUseFailure`; `SubagentStart`; stdin fields `tool_name`, `tool_input`, `cwd`, `agent_id`, `session_id`, `hook_event_name` |
| Refusal format | `workflow/hook-answer.ts` `hookRefusal`, `killed-at-cap.ts`, `heavy-runs.ts` `subagentStartAnswer` | `hookSpecificOutput.permissionDecision: deny` + reason; `additionalContext` |
| Guard in your own sessions | `board/board-guard-install.ts` `installBoardGuard` | writes `~/.claude/dashboard/board.js` and a `PreToolUse` entry into `~/.claude/settings.json` |
| Hook input reading | `workers/session-cli.ts` `hookTold`, `stopWaiting`, `failureError`; `workers/prompt-source.ts` | `last_assistant_message`, `source`, `prompt`, `transcript_path`, `background_tasks[].type`, `session_crons` |
| Screen hooks | `chat/main-hooks.ts`, `workers/screen-workers.ts` `hooks`, `chat/reports-heard.ts`, `shared/chat/chat-hooks.ts` | SDK `HookCallbackMatcher`; `hook_started`/`hook_response` system messages |

### 1.3 Skills and slash commands

| Entry | Where | What it relies on |
|---|---|---|
| Skills installed at launch | `skills/install-skills.ts`, `skill-folder.ts`, `adopt-docs-skill.ts`, `dashboard-browser-skill.ts`, `work-card-skill.ts`, `board/create-task-install.ts` | `~/.claude/skills/<name>/SKILL.md`; frontmatter `model: sonnet`, `effort: low`, `$ARGUMENTS` |
| Commands the app types | `ship/ship.ts` `workPrompt` (`/work-card`), `workers/session-worktrees.ts` (`/pr-conflicts`), `actions/pane/model.ts` (`/model`), `chat/idle-compaction.ts` (`/compact`), `ship/review.ts` (`/mr-loop`), `actions/pane/send.ts` (`/model`, `/effort`, `/fast` as settings) | Claude's slash syntax, typed into a pty or sent as an SDK prompt |
| Review loop | `ship/review-loop-install.ts`, `ship/review.ts` `pullRequestSteps` | `~/.claude/commands/pr-loop.md`, `~/.claude/workflows/pr-loop.js`, run by Claude Code's **Workflow tool**, whose subagents are Claude sessions |
| Screen's own commands | `shared/chat/chat-commands.ts` `screenCommand` | re-implements `/resume /context /diff /rewind /mcp /plan /model /effort /branch /rename /copy /btw /export /fast`; the rest from SDK `SlashCommand` |

### 1.4 Session logs and resume

| Entry | Where | What it relies on |
|---|---|---|
| Pane to session | `usage/usage-sweep.ts`, `usage/usage-store.ts`, `workers/pane-sessions.ts` | `~/.claude/projects/**`, `~/.claude/sessions/<pid>.json` (`pid`, `sessionId`, `cwd`) |
| Resume after restart | `workers/resume-ledger.ts`, `workers/claude-resume.ts` `agentToResume`, `mainResume`; `actions/pane/restore.ts` | `claude --resume` looks the id up per folder |
| Failed resume | `chat/resume-failure.ts` | stderr text `No conversation found` |
| Transcript reading | `chat-channels.ts` (`listSessions`, `getSessionMessages`), `shared/chat/chat-transcript.ts`, `chat-rewind.ts`, `chat-tasks.ts`, `chat-workflow.ts` | SDK message types: `system/init`, `stream_event`, `rate_limit_event`, `compact_boundary`, `api_retry`, `task_*`, `workflow_phase`, the text `[Request interrupted by user` |
| Workflow runs | `workers/watchdog-readings.ts` `lastWorkflowRun` | `<session>/subagents/workflows/<run>/` beside the JSONL |
| Last report | `workers/session-requests.ts`, `session-lines.ts` | the `Stop` hook's `last_assistant_message`, not the transcript |

### 1.5 OSC 7501 status

| Entry | Where | What it relies on |
|---|---|---|
| Status reader | `main/panes/program-status.ts` `programStatusReader`, wired in `panes/pane-shells.ts` | Claude Code writes `ESC ] 7501 ; state=blocked:app=claude-code:kind=permission:msg=<base64>`; the app answers the probe `ESC ] 7501 ; ? BEL`. Not in Claude Code's public docs: no source found |
| Busy from screen text | `shared/panes/waiting.ts` `looksBusy`, used by `renderer/panes/pane.ts`, `renderer/app/page.ts` | the regex `esc to interrupt\|… (Ns` on Claude's TUI |
| Interrupt a terminal | `panes/pane-channels.ts` | typing Escape |

### 1.6 Cross-session messaging

| Entry | Where | What it relies on |
|---|---|---|
| Type into a pane | `actions/pane/send.ts` `paneSend`, `panes/pane-channels.ts` `typeIntoPane` | text, then Enter 150 ms later, because Claude's prompt treats one burst as a paste |
| Tell main a report | `chat-sessions.ts` `tell`, `shared/workers/done-report.ts` | an SDK user message |
| Main to other mains | `dispatch.ts` `mainPrompt`; `chat/reports-heard.ts`; `shared/chat/chat-events.ts` | Claude Code's `SendMessage` tool, `--name main-<project>`, the `<cross-session-message from-name=…>` envelope, `origin.kind`, `session_state_changed` |

### 1.7 MCP registration

| Entry | Where | What it relies on |
|---|---|---|
| Screens | `chat-sessions.ts`, `command/mcp-tools.ts` `mcpServerConfiguration` | SDK option `mcpServers: { dashboard: stdio }` |
| Terminal workers | none | no MCP: they run `node "$DASHBOARD_COMMAND"` from Bash |
| Prompt text | `mcp-tools.ts` `SERVER_INSTRUCTIONS`, `BROWSER_TOOL_SEARCH`, `allowedToolRules` | Claude's `ToolSearch` `select:` query, `mcp__<server>__<tool>` names |

### 1.8 Instructions and prompts

| Entry | Where | What it relies on |
|---|---|---|
| Appended prompts | `dispatch.ts` `BOARD_INSTRUCTIONS`, `workerInstructions`, `mainPrompt`; `ship/review.ts`; `skills/background-runs.ts` | `--append-system-prompt` / `systemPrompt.append`; the text names Claude tools (`SendMessage`, `Agent`, `ToolSearch`, `run_in_background`, `ScheduleWakeup`) |
| Project files | `workers/project-brief.ts` (`.dashboard/worker-brief.md`), `board/board-store.ts` (seeds `.dashboard/CLAUDE.md`), `skills/adopt-docs-skill.ts` (edits `CLAUDE.md`, `AGENTS.md`) | Claude reading `CLAUDE.md` in every folder up the tree |

### 1.9 Settings written to Claude

| Entry | Where | What it relies on |
|---|---|---|
| Session settings | `dispatch.ts` `appSessionSettings` | `hooks`, `permissions.allow` (`Bash(node "$DASHBOARD_COMMAND" …)`, `mcp__dashboard__*`), `permissions.ask`, `permissions.denyInsteadOfPrompting` and `idleCompaction: false` for workers |
| What a worker goes without | `workers/worker-off.ts`, `workers/language-servers.ts` | `enabledPlugins`, `skillOverrides`, `disableClaudeAiConnectors`, `~/.claude/plugins/installed_plugins.json`, `~/.claude/skills/synced` |
| Claude in Chrome | `chat/chat-chrome.ts` | `claudeInChromeDefaultEnabled` in `~/.claude.json`, `--chrome` |
| Worktree folders | `ship/leftover-worktrees.ts`, `renderer/manager/queues.ts`, `session-worktrees.ts`, `workflow/shared-tooling-guard.ts` | `.claude/worktrees`; refusing worker writes under `~/.claude` |

### 1.10 Usage and budget

| Entry | Where | What it relies on |
|---|---|---|
| Token sweep | `usage/usage-store.ts` `countInto`, `usage-worker.ts` | `message.usage` lines in `~/.claude/projects/**/*.jsonl` |
| Cache warmth, idle compaction | `shared/usage/cache-warmth.ts`, `chat/idle-compaction.ts` | `cache_creation.ephemeral_1h/5m_input_tokens`; Anthropic's one-hour prompt cache |
| Plan limits | `shared/chat/chat-status.ts`, `renderer/chat/chat-usage.ts` | SDK `usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET`: `rate_limits.five_hour/seven_day`, `subscription_type` |
| Rate-limit notices | `shared/chat/chat-notices.ts` | `rate_limit_event.rate_limit_info` |
| Weekly cap | `usage/weekly-usage-file.ts`, `command/budget-cli.ts`, `workers/budget-hold.ts` | `~/.claude/usage-7d.json`, also written by the user's status line |
| Model names | `renderer/chat/foot-choices.ts`, `shared/chat/chat-status.ts` | `opus`, `sonnet`, `haiku`, `fable` |

## 2. The verbs

What the app needs from any agent program, as verbs. "T" marks a terminal pane's route, "S" a
screen's (an Agent SDK session in the app or the screen host).

| # | Verb | What it does | Inventory entries it covers |
|---|---|---|---|
| 1 | start | Start a session in a folder with a prompt, a name and a fixed id; T and S | terminal agent command, worker flags, screen session, screen host, scoped spawn, bundled CLI |
| 2 | choose | Model, effort and permission mode at start and mid-session | model/effort/mode, live controls (`setModel`, `setPermissionMode`, `applyFlagSettings`, `supportedModels`), `/model` typed, `/effort`, `/fast` |
| 3 | send | Put a message into a running session, queued behind the turn | type into a pane, tell main a report |
| 4 | interrupt | Stop the turn, keep the session | Escape typed, SDK `interrupt` |
| 5 | resume | Reopen a session by id after a restart | resume after restart, resume ledger, failed resume |
| 6 | history | List, read, rename, fork and rewind past sessions | transcript reading, `renameSession`, `forkSession`, `rewindFiles` |
| 7 | events | A stream of running, blocked, done and failed | worker marks hooks, turn failures, OSC 7501, `session_state_changed`, screen hooks |
| 8 | report | The last message of a turn | last report |
| 9 | instruct | Append to the system prompt; the project instruction file | appended prompts, project files |
| 10 | commands | Install a skill; run a skill or command | skills installed, commands the app types, screen's own commands |
| 11 | guard | Refuse a tool call with a reason before it runs; add context after one | board and workflow guards, refusal format, guard in your own sessions, hook input reading |
| 12 | ask | A permission question the app answers as a value, or refused unasked | `canUseTool`, `onElicitation`, `denyInsteadOfPrompting`, `permissions.allow/ask` |
| 13 | tools | Register the `dashboard` MCP server | MCP for screens |
| 14 | compact | Compact on demand; turn off the program's own idle compaction | `/compact`, `idleCompaction: false` |
| 15 | usage | Tokens per session from disk; plan limits; rate-limit events | token sweep, plan limits, rate-limit notices, weekly cap |
| 16 | tasks | See and stop the session's subagents and background tasks | `task_*`, `backgroundTasks`, `stopTask`, `getTaskOutput`, `stopWaiting`'s `background_tasks` |
| 17 | trim | Turn off plugins, skills and connectors for a worker | what a worker goes without |
| 18 | context | How full the context window is | `getContextUsage` |
| 19 | workflow | Run a scripted multi-agent loop (`/pr-loop`) | review loop, workflow runs |

### Entries that map to no verb

These are Claude Code's behaviour, not a capability another program could offer under the same
name. Each needs its own answer per runtime, or stays Claude-only:

- **TUI screen text**: `looksBusy`'s regex, the 150 ms Enter after a paste, the `No conversation
  found` stderr, the `[Request interrupted by user` marker. Each is a reading of Claude's own
  output. Another program prints other words.
- **Cross-session messaging between mains** (`SendMessage`, `--name`, the
  `<cross-session-message>` envelope). This is a Claude Code tool, not something the app does.
- **Claude-specific extras**: Claude in Chrome (`--chrome`), `askSideQuestion` (`/btw`), prompt
  suggestions, `thinking-display`, file checkpointing, elicitation, `CLAUDE_CODE_SUBAGENT_MODEL`.
- **Prompt text naming Claude tools**: `ToolSearch`, `run_in_background`, `ScheduleWakeup`,
  `Agent`, `Workflow`. A Codex worker told to use `ToolSearch` gets a sentence about a tool it
  does not have.
- **`.claude/worktrees`, `~/.claude` guard paths, `~/.claude/usage-7d.json`**: file layout.
- **Cache warmth and idle compaction**: these depend on Anthropic's prompt-cache times.

## 3. Per runtime

Checked 2026-12-12. Gemini CLI was read from its repository at main (0.75.0-nightly; latest
stable v0.73.0) [GM-changelog]. OpenCode's docs describe its V2, which broke V1 plugins, packages
and config keys [OC-migrate]. "No source" means none was found.

| Verb | Claude Code | Codex CLI | Gemini CLI | OpenCode (V2) |
|---|---|---|---|---|
| 1 start | `claude "q"`, `--session-id`, `--name` [CC-cli]; SDK `query()` with streaming input [CC-stream] | `codex "q"`, `-C <dir>` [CX-cmd]; `codex app-server` JSON-RPC, long-lived threads [CX-app] | `-i "q"` [GM-cli]; `gemini --acp` JSON-RPC, `newSession` with a `cwd` [GM-acp] | TUI `opencode <dir>`, no prompt flag documented [OC-tui]; `opencode serve`, SDK `sessions.create` [OC-server][OC-sdk] |
| 2 choose | `--model`, `--effort`, `--permission-mode` [CC-cli]; `setModel`, `setPermissionMode` [CC-config] | `-m`, `-c model_reasoning_effort=`, `-a`, `-s` [CX-cmd][CX-ref]; per-turn override in `turn/start` [CX-app] | `-m`, `--approval-mode` [GM-cli]; effort only in settings [GM-config]; ACP `setSessionMode`, `unstable_setSessionModel` [GM-acp] | `provider/model#variant` [OC-models]; `POST /api/session/{id}/model` [OC-server]; permissions only in config [OC-perm] |
| 3 send | streaming input, queued after the tool calls running [CC-stream] | `turn/steer`, or `turn/start` on the thread [CX-app] | ACP `prompt`; a new `prompt` **aborts the running turn** (`acpSession.ts`) [GM-acp-src] | `POST /api/session/{id}/prompt`, queued in an inbox [OC-server] |
| 4 interrupt | `interrupt()` [CC-stream] | `turn/interrupt` [CX-app] | ACP `cancel` [GM-acp] | `POST /api/session/{id}/interrupt` [OC-api] |
| 5 resume | `--resume <id>`; SDK `resume` [CC-cli][CC-sessions] | `codex resume <id>`, `thread/resume` [CX-cmd][CX-app] | `--resume <uuid>`; ACP `loadSession`; 30-day retention by default [GM-sessions] | `run --session`, `--continue` [OC-cli] |
| 6 history | `listSessions`, `getSessionMessages`, JSONL at `~/.claude/projects/<cwd>/<id>.jsonl` [CC-sessions] | `~/.codex/sessions` [CX-ts]; format unpublished: no source | `~/.gemini/tmp/<hash>/chats/*.jsonl` [GM-sessions] | a database, `opencode debug paths db` [OC-cli]; `fork` endpoint [OC-server] |
| 7 events | 35 hook events incl. `Stop`, `Notification`, `StopFailure` [CC-hooks]; SDK messages [CC-ts] | hooks `Stop`, `PermissionRequest`, `PreToolUse`… [CX-hooks]; `turn/*`, `thread/status/changed` [CX-app] | hooks `AfterAgent`, `Notification` (ToolPermission only, cannot block) [GM-hooks]; ACP updates [GM-acp-src] | events `session.idle`, `permission.asked`; the live stream drops events when a client falls behind [OC-server] |
| 8 report | `Stop` hook `last_assistant_message` [CC-hooks]; `result` [CC-ts] | `--output-last-message`, `last-assistant-message` in the Stop hook [CX-ni][CX-hooks] | `-o json` `response`; stream-json `result` has no text [GM-headless] | no result field: read messages after `session.idle` [OC-api] |
| 9 instruct | `--append-system-prompt`, `systemPrompt.append` [CC-cli][CC-prompt]; `CLAUDE.md` [CC-memory] | `developer_instructions` via `-c` [CX-ref]; `AGENTS.md` [CX-agents] | **replace only** via `GEMINI_SYSTEM_MD` [GM-system]; `SessionStart` `additionalContext` [GM-hooks]; `context.fileName` can read `AGENTS.md` [GM-md] | `instructions` config; reads `AGENTS.md`, falls back to `CLAUDE.md` [OC-instr] |
| 10 commands | skills in `.claude/skills`, `/name` in the SDK [CC-skills] | skills in `.agents/skills`, `~/.agents/skills`, invoked `$name` [CX-skills]; custom prompts deprecated [CX-prompts] | skills in `~/.agents/skills`, activation asks consent [GM-skills]; over ACP only six built-in commands [GM-acp-readme] | reads `~/.claude/skills` [OC-skills]; `POST /api/session/{id}/command` [OC-server] |
| 11 guard | `PreToolUse` `permissionDecision: deny` + reason [CC-hooks] | `PreToolUse` deny + reason; "a guardrail, not a complete enforcement boundary"; hosted web search not covered; **hooks run only once trusted in `/hooks`** [CX-hooks] | `BeforeTool` `decision: deny` + `reason` [GM-hooks]; project hooks fingerprinted [GM-hooks-index]; policy TOML [GM-policy] | plugin `permission.hook("evaluate")` sets `deny` with a message [OC-plugins]; written in TS, not a shell command |
| 12 ask | `canUseTool` [CC-ts]; `dontAsk`, `--permission-prompts none` [CC-perm][CC-headless] | `item/*/requestApproval`, answered `accept`/`decline` [CX-app]; `exec` fails what needs approval [CX-sub] | ACP `session/request_permission` [GM-acp] | `permission.asked`, reply `once`/`always`/`reject` [OC-server] |
| 13 tools | SDK `mcpServers`, `--mcp-config` [CC-mcp] | `[mcp_servers]`, `-c` per run [CX-mcp][CX-adv] | `mcpServers`; ACP client passes servers [GM-mcp][GM-acp] | `mcp.servers` [OC-mcp] |
| 14 compact | `/compact`, auto-compact settings [CC-skills][CC-model] | `/compact`, `thread/compact/start` [CX-cmd2][CX-app] | `/compress`, threshold [GM-commands][GM-config] | auto, `POST …/compact` [OC-compact] |
| 15 usage | `result.usage`, `total_cost_usd`, `rate_limit_event` [CC-ts]; status line `rate_limits.five_hour/seven_day` [CC-status] | `turn.completed.usage`; `account/rateLimits/read` with `usedPercent`, `resetsAt` [CX-ni][CX-app]; no cost figure: no source | `stats` tokens [GM-headless]; remaining quota in output: no source | `cost` and `tokens` per message; limits only for OpenCode's own plans [OC-api] |
| 16 tasks | subagents, `task_*` messages [CC-sub][CC-ts] | `spawn_agent`…, `collabToolCall` items [CX-ref][CX-app] | subagents in `.gemini/agents` [GM-sub] | `subagent` tool, background child sessions [OC-agents] |
| 17 trim | `enabledPlugins`, `skillOverrides` in `--settings` [CC-settings] | `-c` overrides any key [CX-adv] | `tools.exclude` [GM-config] | config per project [OC-config] |
| 18 context | `getContextUsage` (in the SDK the app pins; not in the docs read: no source) | `thread/tokenUsage/updated` [CX-app] | ACP `usage_update` (used and size) [GM-acp-src] | no source |
| 19 workflow | the `Workflow` tool the app's `/pr-loop` runs (not in the docs read: no source) | no source | no source | no source |

Counted from the table, a verb is supported when it has a documented route, even for only part of
what the app needs (Codex's history folder with an unpublished format, Gemini's usage without
remaining quota). Counted strictly the figures drop, which is one more reason they do not
separate the runtimes:

| | Claude Code | Codex CLI | Gemini CLI | OpenCode |
|---|---|---|---|---|
| Verbs with a documented route (of 19) | 17 (+2 the app uses but the docs read do not show) | 18 | 18 | 17 |
| Verb with a catch a worker hits | none | 11 guard: trust first; 12 ask: no auto mode; 15 usage: app-server only | 3 send: aborts the turn; 9 instruct: replace only | 7 events: drops; whole API: V2 churn |
| Models | Claude only; non-Claude through a gateway is unsupported [CC-gateway] | OpenAI, and any Responses-API endpoint [CX-ref] | Gemini only [GM-config] | any, from models.dev; Claude plans only through the real Claude Code binary [OC-claude] |

**Terms.** Anthropic does not allow a third-party product to offer claude.ai login or plan limits,
SDK agents included [CC-overview]; an end user may sign in to the unmodified binary with their own
plan [CC-legal]. The app runs the real binary under the user's own login, so it stays on that side.
Gemini's FAQ says piggybacking on its OAuth from a third-party tool breaks its terms [GM-faq]; the
app would run the real `gemini` binary, which is the same case as Claude.

## 4. Capabilities, not "not implemented"

Each runtime declares the verbs it has. A feature names the verbs it needs. The app never calls a
verb a runtime lacks and catches the error: it hides or refuses ahead of time, in one place.

That meets the feature toggles card (4b19fc41) at its registry. That card plans one module in
`src/shared/` naming each feature, its default and what it owns. Add a `needs` list of verbs to
each feature. The one question every door asks becomes:

    on(feature, session) = toggle(feature) && every verb in needs(feature) is in runtime(session)

There are two differences from a plain toggle, and the registry has to take both:

- **A toggle is per user or project; a capability is per session.** Main on Claude and a worker on
  Codex sit in the same project. `pane model w2 --effort max` must refuse for the Codex pane and
  work for the Claude one, so the predicate takes the session, not the project. Codex does have
  verb 2, with its own set of efforts [CX-ref], so presence is not enough here: the registry
  declares the values too (`choose: { efforts, modes, models }`) and the predicate checks them.
- **Hide in the UI, refuse at the doors.** The UI hides what no session in view can do, like a
  toggle. The CLI and MCP refuse per session with the reason, per errors-rule-1, the predicate
  exported from the registry. Example: `pane send w3 "also run the tests"` to a Gemini worker
  mid-turn refuses with "a Gemini CLI worker drops its turn on a message: wait for it to stop", or
  it would kill the edit in flight (verb 3).

What each lacking verb costs, at the feature level:

| Missing verb | Feature that goes | What the user sees |
|---|---|---|
| 19 workflow | review loop (`/pr-loop` on Workflow) | a review pane always runs on Claude, whatever the worker ran on |
| 15 usage (plan limits) | budget hold, `budget`, usage page per runtime | the weekly cap counts Claude only; a Codex worker starts past it |
| 11 guard (untrusted) | board guard, job guard, running-app guard | a worker could hand-edit `.dashboard/board/` until hooks are trusted |
| 3 send (queued) | `pane send` mid-turn, reports to that pane | the send refuses until the pane is done |
| 6 history (readable) | drawer's session list, rewind, usage sweep for that runtime | that runtime's sessions are not listed |
| 7 events (OSC 7501) | blocked or done marks from the terminal | marks come from hooks only, as they already do for workers |

## 5. The flaws

### 5.1 Main must stay on Claude

Main is a Claude screen: an SDK `query()` whose messages the renderer draws as they come (50
files in `src/renderer/chat/`, the bridge typed with SDK types). A main on Codex means a second
renderer for app-server items, or a translation of every item into the SDK's shapes, which then
breaks each time either side changes. Main's prompt also leans on `SendMessage` to other mains,
`ToolSearch` and `ScheduleWakeup`, none of which the other runtimes document. **Keep main on Claude
in v3.** A user who wants no Claude at all is not served by this card.

### 5.2 The review loop stays Claude

`/pr-loop` is a script the Workflow tool runs, starting fresh Claude subagents per round. No
other runtime documents a Workflow tool. Codex and Gemini have subagents [CX-sub][GM-sub], so a
port is possible, but it is a rewrite of the loop, not an adapter. The cheap answer: the review
pane the app starts is a separate session, so it stays on Claude. Cost on Codex: every pull
request a Codex worker opens is reviewed by Claude, so both plans are spent on it.

### 5.3 Usage limits

The budget reads `~/.claude` logs and `~/.claude/usage-7d.json`. Codex offers rate limits only on
the app-server (`account/rateLimits/*`) [CX-app], not in `exec` JSON or on disk. Gemini documents
no remaining-quota reading [GM-headless]. OpenCode reports only its own plans [OC-api]. Cost: with
workers on Codex, the weekly cap sees Claude's 60% and starts a fifth Codex worker while Codex
itself is at its limit; that worker stops on a rate-limit error and the pane sits failed. The fix
is a budget per runtime, which only Codex can feed, and only through the app-server.

### 5.4 Permission prompts

Workers run Claude's `auto` mode, a classifier that reviews actions [CC-perm], with
`denyInsteadOfPrompting`. Codex has no classifier mode: `on-request` or `never`, `untrusted` is
gone [CX-ref]. Gemini has `default`, `auto_edit`, `yolo`, `plan` [GM-cli]. Cost: a Codex worker
either stops to ask on every command outside its sandbox (the pane sits blocked) or runs with
`never` in `workspace-write`, where nothing reviews a `git push --force` but the guard hooks. The
app's guards then carry more weight than they do on Claude.

### 5.5 The guards

Every runtime but OpenCode can refuse a call with a reason from a shell command, so
`guard-program.ts` can serve them through an adapter for each stdin shape and tool name (`Bash`
→ `shell`/`run_shell_command`, `Edit|Write` → `apply_patch` [CX-hooks]). Three catches:

- Codex runs a hook only once it is trusted in `/hooks` [CX-hooks], and Gemini fingerprints
  project hooks [GM-hooks-index]. A worker the app starts in a new worktree may run with every
  guard off until someone trusts them. Whether `-c` on the command line skips that: no source.
- Codex calls its hooks "a guardrail, not a complete enforcement boundary" and does not cover
  hosted web search [CX-hooks].
- OpenCode's guard is a TypeScript plugin [OC-plugins]: a second guard program, not an adapter.

### 5.6 Status and the TUI

OSC 7501 and `looksBusy` read Claude's terminal. A Codex terminal pane gets neither, so its marks
come from hooks only (`Stop`, `PermissionRequest`, `PreToolUse` [CX-hooks]). That already holds
for Claude workers, which do not read the screen (`dispatch.ts`), but the bell filter and
`working-panes.ts` (which the review sweep reads before removing a worktree) read `looksBusy`. A
Codex pane whose `looksBusy` never matches can look idle to the sweep while it works.

### 5.7 Skills and commands

`/work-card` is a skill under `~/.claude/skills`. Codex reads `~/.agents/skills` and calls one with
`$work-card` [CX-skills]; Gemini reads `~/.agents/skills` and asks consent before activating one
[GM-skills]; OpenCode reads `~/.claude/skills` [OC-skills]. Installing to `~/.agents/skills` as
well covers Codex and Gemini. Cost on Gemini: a worker started with `/work-card` stops at a consent
prompt before doing anything, unless an approval mode or policy pre-allows `activate_skill` (no
source either way).

### 5.8 Sending into a running worker

Claude queues a message until the running tool calls finish [CC-stream]; Codex steers
[CX-app]; OpenCode queues [OC-server]. Gemini's ACP aborts the turn in flight [GM-acp-src]. Cost:
main's `pane send` of "also update the docs" to a Gemini worker halfway through an edit throws the
edit away.

### 5.9 Instructions

The board rules, the worker brief and the report format go in by `--append-system-prompt`. Codex
takes `developer_instructions` per run [CX-ref]. Gemini can only replace its whole system prompt
[GM-system]; its `SessionStart` hook can add context [GM-hooks], which is the route to take. The
prompt text itself names Claude tools (section 2) and needs a per-runtime version.

### 5.10 Churn

The Agent SDK the app pins is 0.3.332 and moves weekly. Codex moved its docs to a new domain
(redirects from developers.openai.com) and deprecated custom prompts [CX-prompts]. OpenCode V2
broke V1 plugins, packages and config [OC-migrate]. Gemini's ACP flag changed name and its model
switch is `unstable_` [GM-acp]. Each runtime added is a second moving target the app follows.

## 6. Plan

Sizes are in the units this repo ships in: S is one card of a day, M a few cards, L a milestone.

| Stage | What | Size | What the user sees |
|---|---|---|---|
| 0 | Decide whether anyone needs a non-Claude worker. The only reasons found are cost and a second plan's limits; neither was measured | S | nothing |
| 1 | **Worker runtime seam, Claude only**: one module building a terminal worker's command, flags, hook settings and appended prompt (`shell.ts`, `dispatch.ts`, `worker-choice.ts`, `claude-resume.ts`), and one reading its hook input (`session-cli.ts`, `guard-program.ts`). Main, screens, review, usage untouched | M | nothing |
| 2 | Capabilities in the feature registry of 4b19fc41 (`needs` per feature, the per-session predicate) | S, after 4b19fc41 | nothing yet |
| 3 | **Codex terminal workers**: `workers.runtime` setting, `codex` flags, hooks via `.codex/hooks.json` in the worktree plus the trust step, skills to `~/.agents/skills`, the prompt's Codex version, guards adapted, `looksBusy` per runtime, resume by `codex resume` | L | `pane start --runtime codex`; a worker pane running Codex |
| 4 | Codex worker screens through the app-server: approvals as values, `turn/steer`, rate limits for the budget | L | Codex workers on a screen; the cap counts Codex |
| 5 | A third runtime (OpenCode for any model) | L | only if stage 3 shows real use |

Stage 1 is worth doing only with stage 3 behind it. Alone, it is an interface with one
implementation, shaped by Claude, and stage 3 rewrites it.

**Recommendation: no-go on "every place the app uses Claude Code goes through one interface".**
Main, the Claude screen, the review loop and the budget have no clean mapping, and moving them
buys nothing for a user whose main stays on Claude anyway. **Conditional go on stages 1 and 3
together**, workers only, Codex first, once stage 0 names a user who wants it. Codex is the pick:
every worker verb has a documented route and it has the fewest catches: hooks need trusting,
there is no `auto` mode (5.4), and plan rate limits come only from the app-server, stage 4 (5.3).
Guard with a reason, interrupt and resume work in stage 3; approvals as values and steering
wait for stage 4 too. Gemini drops a turn on `send` and OpenCode's API just changed under it.

Before stage 3, check three things by hand, since no source settles them:

1. Whether `codex -c` can set hooks for one run and skip the `/hooks` trust step.
2. What `codex` prints when a terminal worker's turn ends without a TTY reader.
3. Whether a Codex skill can be started by its `$name` in the initial prompt.

## Sources

Claude Code, under https://code.claude.com/docs/en/:

- [CC-cli] https://code.claude.com/docs/en/cli-reference
- [CC-headless] https://code.claude.com/docs/en/headless
- [CC-ts] https://code.claude.com/docs/en/agent-sdk/typescript
- [CC-stream] https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode
- [CC-sessions] https://code.claude.com/docs/en/agent-sdk/sessions
- [CC-hooks] https://code.claude.com/docs/en/hooks (read through a fetch summary of a truncated
  page: the 35-event count is not checked word for word)
- [CC-skills] https://code.claude.com/docs/en/agent-sdk/skills
- [CC-perm] https://code.claude.com/docs/en/permission-modes
- [CC-mcp] https://code.claude.com/docs/en/agent-sdk/mcp
- [CC-sub] https://code.claude.com/docs/en/sub-agents
- [CC-model] https://code.claude.com/docs/en/model-config
- [CC-status] https://code.claude.com/docs/en/statusline
- [CC-settings] https://code.claude.com/docs/en/settings
- [CC-prompt] https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts
- [CC-config] https://code.claude.com/docs/en/agent-sdk/configuration
- [CC-memory] https://code.claude.com/docs/en/memory
- [CC-gateway] https://code.claude.com/docs/en/llm-gateway
- [CC-overview] https://code.claude.com/docs/en/agent-sdk/overview
- [CC-legal] https://code.claude.com/docs/en/legal-and-compliance

Codex CLI (developers.openai.com/codex redirects to learn.chatgpt.com):

- [CX-cmd] https://learn.chatgpt.com/docs/developer-commands?surface=cli (first 100k characters;
  [CX-cmd2] is the same page past them)
- [CX-ni] https://learn.chatgpt.com/docs/non-interactive-mode.md
- [CX-hooks] https://learn.chatgpt.com/docs/hooks.md
- [CX-app] https://learn.chatgpt.com/docs/app-server.md (read in parts)
- [CX-ts] https://github.com/openai/codex/blob/main/sdk/typescript/README.md
- [CX-ref] https://learn.chatgpt.com/docs/config-file/config-reference.md
- [CX-adv] https://learn.chatgpt.com/docs/config-file/config-advanced.md
- [CX-agents] https://learn.chatgpt.com/docs/agent-configuration/agents-md.md
- [CX-sub] https://learn.chatgpt.com/docs/agent-configuration/subagents.md
- [CX-skills] https://learn.chatgpt.com/docs/build-skills.md
- [CX-prompts] https://learn.chatgpt.com/docs/custom-prompts.md
- [CX-mcp] https://learn.chatgpt.com/docs/extend/mcp.md

Gemini CLI, its repository at main (commit 9a31d7a1, 2026-12-11):

- [GM-cli] https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/cli-reference.md
- [GM-config] https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/configuration.md
- [GM-system] https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/system-prompt.md
- [GM-headless] https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/headless.md
- [GM-acp] https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/acp-mode.md
- [GM-acp-src] https://github.com/google-gemini/gemini-cli/blob/main/packages/cli/src/acp/acpSession.ts
  (source code, not docs)
- [GM-acp-readme] https://github.com/google-gemini/gemini-cli/blob/main/packages/cli/src/acp/README.md
- [GM-sessions] https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/session-management.md
- [GM-hooks] https://github.com/google-gemini/gemini-cli/blob/main/docs/hooks/reference.md
- [GM-hooks-index] https://github.com/google-gemini/gemini-cli/blob/main/docs/hooks/index.md
- [GM-policy] https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/policy-engine.md
- [GM-md] https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/gemini-md.md
- [GM-skills] https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/skills.md
- [GM-mcp] https://github.com/google-gemini/gemini-cli/blob/main/docs/tools/mcp-server.md
- [GM-sub] https://github.com/google-gemini/gemini-cli/blob/main/docs/core/subagents.md
- [GM-commands] https://github.com/google-gemini/gemini-cli/blob/main/docs/reference/commands.md
- [GM-faq] https://github.com/google-gemini/gemini-cli/blob/main/docs/resources/faq.md
- [GM-changelog] https://github.com/google-gemini/gemini-cli/blob/main/docs/changelogs/latest.md

OpenCode V2, under https://opencode.ai/docs/:

- [OC-migrate] https://opencode.ai/docs/migrate-v1/
- [OC-tui] https://opencode.ai/docs/cli/tui/
- [OC-cli] https://opencode.ai/docs/cli/commands/
- [OC-server] https://opencode.ai/docs/server/
- [OC-api] https://opencode.ai/docs/build/api/
- [OC-sdk] https://opencode.ai/docs/build/sdk/
- [OC-models] https://opencode.ai/docs/models/
- [OC-perm] https://opencode.ai/docs/permissions/
- [OC-plugins] https://opencode.ai/docs/build/plugins/server/
- [OC-instr] https://opencode.ai/docs/instructions/
- [OC-skills] https://opencode.ai/docs/skills/
- [OC-mcp] https://opencode.ai/docs/mcp-servers/
- [OC-agents] https://opencode.ai/docs/agents/
- [OC-compact] https://opencode.ai/docs/compaction/
- [OC-config] https://opencode.ai/docs/config/
- [OC-claude] https://opencode.ai/docs/claude-agent/

The Codex and Claude pages were read through a summarising fetch: quotes are close to the pages,
not checked character by character.
