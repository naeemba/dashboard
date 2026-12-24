# The v3 trial: Claude over ACP inside the sandbox

2026-12-24. Stage 0 of [the plan](v3-plan.md), for parts 4, 5 and 10 of [the
details](v3-plan-details.md). The code was a throwaway and is not in this repository.

**Go.** Claude did all ten checks inside the sandbox, over ACP, on Linux. No settled decision of the
plan has to change. Five rules had to be added, and three things are still open; both lists are
below.

Contents: [the ten checks](#the-ten-checks), [rules the trial added](#rules-the-trial-added), [open
after the trial](#open-after-the-trial), [library or bubblewrap](#library-or-bubblewrap), [settings
that worked](#settings-that-worked), [this project's own checks](#this-projects-own-checks), [start
time and memory](#start-time-and-memory), [the 25 calls](#the-25-calls), [the message
format](#draft-of-the-shared-message-format), [not proven](#not-proven), [how to
repeat it](#how-to-repeat-it).

Tried with claude-agent-acp 0.119.2 (Claude Code 2.1.355), sandbox-runtime 0.0.84, bubblewrap 0.13.1
and Node 24.22. ACP version 2, with a short try of version 1. "The library" is sandbox-runtime.

## The ten checks

Results are read from the disk and from the recorded ACP messages, not from what the agent said.

| # | Check | Result | What was seen |
|---|---|---|---|
| 1 | Stay signed in with the existing sign-in, across a restart | Passed | No sign-in was asked for, in any start. A real token renewal was not seen: see [not proven](#not-proven) |
| 2 | Be main for several turns | Passed | Three turns; the third repeated a word from the first |
| 3 | Reach core with an MCP tool and a command | Passed with a change | The call has to go through the library's proxy on purpose |
| 4 | Start a worker: a second Claude, its own sandbox and worktree | Passed | It fixed the file, committed on its branch and reported |
| 5 | Get the worker's report during its own turn | Passed | Main was in a loop of shell commands, took the message in after the current one, and quoted it |
| 6 | Be refused a write to another project, another worktree and the records | Passed | Edit tool and shell, six tries: "read-only file system" each time, files unchanged |
| 7 | Commit and push; `--no-verify` past failing hooks; no change to hooks or config | Passed with a change | The plan's rule left two ways in: rule 1 below |
| 8 | `pnpm install` here and with Husky | Passed with a change | [The way past `git config`](#the-way-past-git-config) |
| 9 | Settings read-only, session and sign-in folders open | Passed with a change | Nothing broke. The denied files must exist beforehand: rule 2 |
| 10 | Resume after the agent and its sandbox were stopped | Passed | Once stopped while idle, once in the middle of a command. No process was left behind |

Checks 2 to 7 also passed in plain bubblewrap. Checks 2 to 7 and 10 passed again in the library with
exactly the [settings below](#settings-that-worked).

### The way past `git config`

| Install in the sandbox | Plain | With the redirect |
|---|---|---|
| This project, `prepare` is `git config core.hooksPath .githooks` | Stops with exit code 4 | Exit code 0 |
| Husky 9 | Exit code 0, prints an error, hooks not on | Exit code 0 |
| Husky 8 | Exit code 0, **says "Git hooks installed", which is not true** | Exit code 0 |

The redirect: for an install only, the `pnpm` helper on the agent's path copies `.git/config` to a
temporary file and sets `GIT_CONFIG` to it. `git config` then reads and writes the copy, and no
other git command looks at it. The real config stayed unchanged in every run. Turning hooks on is
still the app's job, after asking the person, as the plan says.

One of the first installs also failed inside `node-gyp` with a Python "operation not permitted". Two
installs were sharing a cache at that moment. It did not come back in seven later runs, and its
cause was not found.

### What Claude writes by itself

- In `~/.claude`: its sign-in, `projects`, `sessions`, `shell-snapshots`, `session-env`, `debug`,
  `plans`, `backups` and a few small state files. All of it is in the open part.
- `plugins` and `skills`: on a new home folder it downloads both. Read-only, that download does not
  happen, and what is already there is still read. They hold hooks and commands, so they stay
  closed.
- `~/.claude.json`: written on every start. Read-only, one conversation of several turns and a
  resume still worked.
- `.claude/settings.local.json` in the project, when the person answers "always" to a permission
  question. Read-only, the answer counts for that session only. Nothing else breaks, since the app
  answers these questions by its own rules.
- An edit of `settings.json` on request fails with "resource busy or locked", and it says so.

## Rules the trial added

1. **Git's settings are in more places than `.git/config`.** With only the hooks folder and the
   config closed, an agent ran `git config --worktree core.hooksPath <folder>` and it worked. The
   person's next commit in that worktree would run that folder's hooks with full rights. It needs
   git's `extensions.worktreeConfig`, which the plan's own sparse checkout turns on. An agent could
   also replace the `.git` file of its worktree and point git at a config of its own. Closing
   `config.worktree` for main and for the worktree, the worktree's `.git`, `commondir` and `gitdir`
   files, and the other worktrees' folders in `.git/worktrees` stopped all of it. Commit and push
   still worked.
2. **Every closed path must exist before the sandbox starts.** For a path that does not exist, the
   library puts a stand-in there. Claude then refused to resume, because the project's
   `settings.json` was "not a regular file". And when the runner was killed, the stand-ins stayed on
   the disk: `agents` was left as an empty file where a folder belongs. So the app makes the missing
   files and folders first, or closes the folder above them.
3. **Agents do not share the person's package store.** pnpm links the files of a project to its
   store. An agent that could not write to another project changed a file *in the store*, and the
   other project's installed package changed with it. Agents need a store of their own.
4. **`~/.claude.json` is a settings file too.** It can hold MCP servers, and one is a command that
   runs at every start. A command put there ran at the next start. It belongs on the read-only list.
5. **The sign-in is opened as a folder, never as a single file.** Claude saves it by moving a new
   file into place. That replaced a link to the sign-in file with a separate copy. If an agent
   renewed its sign-in in such a copy, the person's own would probably stop working.

Two smaller ones for Claude's recipe. A new session starts in Claude's own "auto" mode, so the app
sets `default` and answers the questions itself. And the MCP connectors of the signed-in account
start with every session, main's and workers' alike, unless the recipe turns them off.

## Open after the trial

1. **Pushing over SSH.** The plan hides the folder with the person's keys, and the key agent's
   socket with the desktop's session. A project with a `git@` address then has no key to push with.
   Pushing was tried only to a local repository, and reading from a public one over HTTPS works. To
   choose: open the key agent per project after a yes, ask for an HTTPS address, or let the app push
   from outside, which would run the project's push hook outside too.
2. **Unix sockets are all or nothing** in the library on Linux. Off, this project's own tests fail.
   On, an agent reaches any socket it can see, so the folders that hold them must be hidden. The
   trial ran with them on and `/run/user/<id>` hidden. Docker's socket is in neither list and needs
   its own rule.
3. **The library's built-in protection follows the wrong folder.** It closes `.git/hooks` and
   similar paths under the folder *the runner* was started in, not the agent's. The runner has to
   list them itself, as the settings below do.

## Library or bubblewrap

The library, as the plan proposed. Bubblewrap passed the same checks, so it stays a real way out if
the library is dropped.

| | Library | Plain bubblewrap |
|---|---|---|
| Files, processes, service manager | Refused | Refused |
| Core over loopback | Only through the proxy | Directly |
| Any other server on this machine's loopback | **Refused** | Reachable |
| A list of the hosts an agent talks to | Yes, and each can be refused | No |
| Programs that ignore proxy settings | Do not get out | Get out |
| Unix sockets | Can be off | Always on, unless hidden |
| The Mac | The same settings | Nothing |

What decides it is the third row: with bubblewrap on the machine's network, an agent can reach a
development database with no password. The price is the fifth. Node's own `fetch` ignores proxy
settings, and corepack failed because of it, until `NODE_USE_ENV_PROXY=1` was set. The library also
puts loopback on its "do not use the proxy" list, so our command and tools must use the proxy for
core on purpose.

The network stayed open in the trial: a function answers "yes" for every host except loopback, and
core's address is the one loopback address allowed.

## Settings that worked

For a worker. Main has the project's folder in place of the worktree. `<git>` is the project's
`.git`.

| List | Paths |
|---|---|
| May write | the worktree; `<git>`; `~/.claude`; the agents' own package store; a temporary folder and a cache folder of its own |
| Closed inside those | `<git>/hooks`, `<git>/config`, `<git>/config.worktree`; its own `config.worktree`, `commondir` and `gitdir` in `<git>/worktrees/<name>`; every other `<git>/worktrees/<name>`; the worktree's `.git` file |
| Closed, Claude's | in `~/.claude`: `settings.json`, `settings.local.json`, `CLAUDE.md`, `keybindings.json`, `agents`, `skills`, `commands`, `hooks`, `plugins`; `~/.claude.json`; the project's `.claude` folder |
| Hidden | `~/.ssh`, `~/.gnupg`, `~/.aws`, `~/.config/gh`, key rings, the app's own folders, `/run/user/<id>` |
| Network | `127.0.0.1:<core's port>` on the allowed list; the ask function says yes to the rest, no to loopback |
| Other | Unix sockets on; nested namespaces off |

| Variable | Why |
|---|---|
| `NODE_USE_ENV_PROXY=1` | Node programs get out through the proxy |
| `XDG_CACHE_HOME`, `TMPDIR` | `node-gyp` and others need a cache folder. The library's own default, `/tmp/claude`, is shared by every agent |
| `npm_config_store_dir` | The agents' own package store |
| `COREPACK_HOME` | The package managers already on the machine, read-only |

Closing the whole `.claude` folder of a project also stops an agent editing the project's shared
skills there. Creating the two settings files and closing only those worked as well.

## This project's own checks

`pnpm check` passes in the sandbox: 6714 tests, typecheck and lint, in 59 seconds. It needed two
openings:

- `/var/tmp`, where the test run makes its folder. Without it, no test starts.
- Unix sockets. Without them six test files fail, all of which make a socket.

A nested sandbox is a problem for **starting Electron**, not for the checks:

| Electron in the library | Result |
|---|---|
| As it is | Stops at once: its own sandbox cannot start |
| `--no-sandbox` | Works |
| "Allow nested namespaces" | Works |

Use `--no-sandbox` for this project's screenshots: ours is still round it. With nested namespaces
allowed, five simple tries to undo a closed path all failed, but the library's own text says the
closed paths do not hold then, and names a way that was not tried.

## Start time and memory

Three starts of each, one after another, with no tools and no conversation yet.

| | Ready for a prompt | Memory |
|---|---|---|
| No sandbox | 442 to 517 ms | 234 to 236 MB |
| Bubblewrap | 429 to 468 ms | 236 to 238 MB |
| Library | 467 to 557 ms | 238 to 239 MB |

So the sandbox costs about 3 MB and no time a person would see. Most starts in the checks, with
tools and the sign-in, took 1.3 to 1.9 seconds. After three turns main used 180 to 224 MB, of which
36 MB was our tool program. Each session starts one, so ten agents spend about 360 MB on it.

## The 25 calls

All over ACP version 2, inside the library. Codex was not tried.

| Call | Over ACP | How, or what is missing |
|---|---|---|
| query: start, resume | Works | `session/new`, `session/resume` |
| send a message | Works | `session/prompt`, also during a turn. It is answered when the agent takes the message in (4 to 6 seconds here), so that answer is the "delivered" mark |
| cancelAsyncMessage | Works | `$/cancel_request` for the waiting prompt; the running turn went on |
| interrupt | Works | `session/cancel`; the turn ended in 17 ms |
| close | Works | `session/close` |
| initializationResult, supportedModels, supportedCommands | Works | The answers to `initialize` and `session/new`, and `session/options` |
| setModel, setPermissionMode, effort | Works | `session/set_config_option` |
| fast mode | **Not seen** | The adapter has it, but did not offer it on this account |
| listSessions, renameSession, forkSession | Works | `session/list`, `session/set_title`, `session/fork` |
| getSessionMessages | Works | Resume with a replay, or the adapter's own `_session/read` without starting it |
| stopTask | Works | `terminal/cancel` for a command in the background. `tool_call/cancel` refused it |
| getTaskOutput | Works | Arrives by itself, as `terminal_output_chunk` |
| getContextUsage | Partly | `usage_update` has the total, the size and the cost. The split is only text, from `/context` |
| plan usage | Works, a draft | `quota/status` gave the limit's name, percent, reset time and a warning |
| mcpServerStatus | Partly | `/mcp`, as text |
| reconnectMcpServer, toggleMcpServer | Works | `/mcp reconnect`, `/mcp disable`, `/mcp enable`; the answer is text |
| rewindFiles | No | `session/rewind` takes back the conversation. The changed file stayed changed |
| askSideQuestion (`/btw`) | No | A fork that is closed and deleted afterwards does the same: tried, it knew the conversation |
| backgroundTasks | No | No such method |

Also seen:

- A question with choices to the person arrives as `elicitation/create` and can be answered.
- A hook in the settings file runs, but no message says so. So a "hook is running" mark is not
  possible.
- "Trying again after an API error" did not come up, so whether anything reports it is unknown.
- **Version 1**: a conversation with our tools worked, and it also took a prompt during a turn. But
  the first request then ended with no text and no usage, and one answer to both came under the
  second. Holding the message until the turn ends stays the safe choice there.
- **Tools over the ACP line itself**, with no program of ours in the sandbox, would save the 36 MB
  and the way through the proxy. The adapter offers it and called our side, but the stand-in did not
  speak the new form of MCP it uses. Worth an hour in stage 2.

## Draft of the shared message format

The plan's table holds. This is what Claude filled it with, and what was missing from it.

| Record | From ACP version 2 | Fields seen |
|---|---|---|
| `message` | `user_message`, `agent_message`, and their `_chunk` forms | `messageId`, `content` |
| `tool call` | `tool_call_update` | `toolCallId`, `name`, `title`, `kind`, `status`, `content`, `locations`, `rawInput`, `rawOutput` |
| `terminal` (**new**) | `terminal_update`, `terminal_output_chunk` | `terminalId`, `command`, `output`, `exitStatus`. A tool call points to it, and it can outlive the turn |
| `state` | `state_update` | `running`, `idle` or `requires_action` (a question is open); `stopReason`, `error`, `usage`, `background`: the work still running, by terminal id |
| `question` | `session/request_permission`, `elicitation/create` | `title`, `description`, `subject`, `options`; or a `message` with a form |
| `child` | `subagent_update`, `session_message` | its `sessionId`, `title`, `state`; messages between parent and child |
| `usage` | `usage_update` | `used`, `size`, `cost` |
| `quota` (**new**) | `quota/status_update` | per account, not per session: limits with percent and reset time |
| `notice` | `notice` | `severity`, `title`, `description` |
| `cursor` (**new**) | `cursor_update`, `session_rewound` | `cursorId`, `anchor`: the places a session can be forked from or taken back to |
| session details (**new**) | `session_info_update`, `config_option_update`, `available_commands_update` | Title, options, commands. Only the latest counts, so they are not part of the conversation |

`plan` and thinking did not come up. Three things a screen must know:

- **A running command says `pending`.** `in_progress` came only after 30 seconds. "Running" has to
  be drawn from a call that has no end yet, while the session's state is `running`.
- A command that was cut by a stop is replayed as `failed`, with no sign that it was cut. Only the
  runner knows, so it writes that itself.
- A replay ends with `replay_complete`. Everything before it is history.

## Not proven

- **Antigravity, Codex, Gemini CLI and a model on the person's own machine.** Each is tried when its
  recipe is built.
- **The Mac.** Tried when the first recipe is built for it.
- **A real renewal of the sign-in inside the sandbox.** Forcing one on a real account could have
  signed the person out. With a made-up, expired sign-in, Claude reached the sign-in server from
  inside and rewrote the file, so the way is open. Runs here lasted minutes, not hours; the first
  long run in stage 2 settles it.
- **Pushing to a real remote**, as above.
- **Undoing a closed path when nested namespaces are allowed**, as above.

## How to repeat it

On a Linux machine where Claude is signed in, with `bubblewrap`, `socat` and `ripgrep`:

1. Make a throwaway folder, and in it a home folder with a `.claude` folder, a small `settings.json`
   with a hook, an empty `.claude.json`, and a git identity. Give agents that folder as `HOME`. For
   the sign-in use a link to the real file and keep the real one closed in the sandbox. Remove
   whatever is at that place afterwards: it becomes a copy. Finish well before the sign-in runs out.
2. Install the two packages named at the top, plus the MCP kit for the tool program.
3. Make two small repositories with a bare one each as remote, and two worktrees of the first.
4. Write a stand-in for core: an HTTP server on `127.0.0.1` with the verbs `card`, `worker` and
   `report`, which knows a caller by a secret. Reach it from a small command and from an MCP program
   over stdio, both sending the request to the address in `HTTP_PROXY`.
5. Start the library with core's address on the allowed list, wrap `node <adapter>/dist/index.js`
   with the settings above, and speak ACP over its input and output, one JSON message per line.
   Write every message to a file. Do not block that process: the proxy runs in it, and a blocking
   call makes every request from the sandbox time out.
6. First run each forbidden act as a plain shell command in the sandbox. It takes seconds and needs
   no agent. Then ask the agent to try the same, and compare the files.
7. Compare the checksums of the real settings before and after. Here the settings and the sign-in
   were unchanged.
