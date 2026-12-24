---
id: 529a58b7-6507-405e-979e-3893fed26364
title: "v3 stage 0: trial of Claude over ACP inside the sandbox, go or stop"
column: Done
order: 755
priority: high
milestone: v3
parent: null
branch: v3-stage-0-trial-of-claude-over-acp-inside
pullRequest: 750
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-23T23:49:59.222Z
updatedAt: 2026-12-24T22:13:17.042Z
finishedAt: 2026-12-24T21:39:46.820Z
---

Stage 0 of v3: a throwaway trial that shows whether a whole agent can work inside the sandbox over ACP. The plan is docs/research/v3-plan.md; the parts under test are 4 (agents), 5 (protection) and 10 (stage 0) of docs/research/v3-plan-details.md. Read those first: they replace the older "Claude direct, the others over ACP" design this card used to hold.

## Scope, decided 2026-12-24

Claude only, on Linux, **over ACP** through claude-agent-acp, the same way any other agent will connect, and not over the direct Agent SDK connection. Antigravity, Codex, Gemini CLI, a local model and the Mac are not tried now. If Claude passes, v3 goes ahead as planned. This changes the plan's "stop if fewer than two of the three can do it": update that rule in both plan files in the same pull request, and list the untried agents and the Mac as unproven, each to be tried when its recipe is built.

## What Claude must do inside the sandbox

Use the sandbox-runtime library, the plan's open pick. Where it fails, try the same check with plain bubblewrap and record both.

1. Stay signed in with the existing sign-in, including across a restart.
2. Act as main in a conversation of several turns.
3. Reach a small stand-in for core with our kind of tools: an MCP tool and a command.
4. Start a worker through that stand-in, the worker being a second Claude in its own sandbox and git worktree.
5. Receive the worker's report while its own turn is running.
6. Be refused a write to another project, another worktree and the stand-in's records, by its edit tool and by a shell command.
7. Commit and push to a local bare repository; with `--no-verify` past hooks that fail; and be refused a change to git's hooks and config.
8. Run `pnpm install` in a copy of this project, whose `prepare` runs `git config`, and in a small project that uses Husky. `git config` exits 4 in the sandbox even when nothing would change: find the way past it.
9. Work with its settings files read-only and its session and sign-in folders open. Record what it tries to write by itself and what breaks.
10. Resume the same conversation after the agent and its sandbox were stopped.

Also record: whether a nested sandbox (Electron, Chromium) is a problem for this project's own checks, start time and memory per agent, and which of the calls below really work over ACP.

## Limits

- Never touch the running Dashboard app, its sockets or its records: use a stand-in for core.
- Never change the real `~/.claude`: check settings against a copy where a write could land. If the sign-in only works from the real folder, open only what that needs and check afterwards that the settings are unchanged.
- Test repositories are throwaway ones in a temporary folder, pushing only to a local bare repository.
- The prototype code is not merged.

## Deliver

One pull request, documents only: docs/research/v3-trial.md with a row in docs/research/README.md, and the plan files corrected where the trial proved them wrong. The report has a line per check above (passed, failed, passed with a change), how to repeat it, the sandbox settings that worked, library or bubblewrap with the reason, a draft of the shared message format as far as the trial showed it, and go or stop. No names of people and no private details: the repository is public.

If a check fails in a way that needs one of the plan's settled decisions changed, say so in the report and leave the decision to the user.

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

<!-- comment 2026-12-24T20:05:30.250Z -->

Trial done: go. Claude passed all ten checks in the sandbox over ACP on Linux; report in docs/research/v3-trial.md. Open: how a project with a git@ address pushes (keys and key agent are hidden). Not seen: a real sign-in renewal inside the sandbox.

<!-- comment 2026-12-24T20:05:42.026Z -->

Pull request #750 opened: docs: the v3 trial says go: Claude works in the sandbox over ACP https://github.com/naeemba/dashboard/pull/750

<!-- comment 2026-12-24T21:14:26.430Z -->

Review loop on #750 done, ready to merge: 6 rounds (the limit), 39 findings fixed, 0 rejected, final check accepted the last two fixes, CI green on b3e643c06. No full review followed round 6. Two round 6 threads are fixed but still marked open on GitHub. The loop tightened the sandbox design well past what the trial ran: no agent has run with the corrected settings yet. Still to decide before stage 2 ships: how an agent gets the right to push. Four ways out through git stay open and are listed in v3-plan.md.

<!-- comment 2026-12-24T21:39:46.653Z -->

Pull request #750 merged: docs: the v3 trial says go: Claude works in the sandbox over ACP https://github.com/naeemba/dashboard/pull/750

<!-- comment 2026-12-24T22:13:16.923Z -->

Pull request #750 merged: docs: the v3 trial says go: Claude works in the sandbox over ACP https://github.com/naeemba/dashboard/pull/750
