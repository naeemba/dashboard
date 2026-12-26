# The plan for v3: the details

2026-12-24, for review. [The plan](v3-plan.md) is the short version, with the rules this follows.
It was written from [the feature list](v3-features.md), [what we have](v3-what-we-have.md), [what we
want](v3-what-we-want.md) and card 529a58b7, not from the source, so stage sizes are estimates.
Corrected the same day by [the trial of stage 0](v3-trial.md), which says go.
"**Open pick**" marks a choice nobody has confirmed yet.

Contents: [assumptions dropped](#1-assumptions-dropped), [parts](#2-the-parts),
[records](#3-the-concepts-and-where-they-are-kept), [agents](#4-the-agent-layer),
[protection](#5-protection), [features](#6-features-that-plug-in-and-turn-off),
[workflows](#7-workflows), [window](#8-the-window), [decisions](#9-main-decisions),
[stages](#10-the-stages), [feature map](#11-every-area-and-who-serves-it), [rules
check](#12-the-nine-rules-walked-through), [doubts](#13-least-sure-of).

## 1. Assumptions dropped

| In today's app because of | What it is | The general form |
|---|---|---|
| Claude | Guards are hooks added to `~/.claude/settings.json` | A sandbox by the operating system, plus checks in the app's own commands (part 5) |
| Claude | Five skills are written to `~/.claude/skills` at every launch | `dashboard guide <topic>`: any agent asks the app for the text. Nothing is written to an agent's home |
| Claude | Mains talk through Claude's SendMessage | The app's own mailbox |
| Claude | The warm-cache clock, `/btw`, moving a task to the background, Chrome tools | Extras an agent may declare. Absent means not drawn |
| Claude | Usage is read from Claude Code's logs | One usage source per agent, "not reported" where there is none |
| The owner | Ship and Review are built into columns | Workflows in the owner's files |
| The owner | Seven fixed columns | Columns are data. New boards get To do, Doing, Done, and hidden Cancelled |
| The owner | A card follows its pull request | A setting per column, "cards come here when a pull request opens / merges". On for boards that exist today, off for new ones |
| The owner | `/start-task`, `/adopt-docs`, `docs next-id`, the version bump | Leave the app. They become files or scripts in the owner's repositories |
| The owner | nvim | "Your editor": a command to run in a terminal pane. nvim is used when installed |
| The owner | Two calendars, Tether, gold | The markets feature, off for new users |

## 2. The parts

| Part | Owns | Process | After a quit | After a crash |
|---|---|---|---|---|
| **Core** | Projects, cards, queue, workflows, messages, budget, settings, records | The app's main process, in modules that import nothing from Electron | Gone; state is in SQLite | Restarts from SQLite, then asks the runner what is alive |
| **Shell** | Windows, browser pages, notices, updates | The app's main process | Gone | Restarts |
| **Window** | Drawing and keys; no state of its own beyond focus and scroll | Renderer | Gone | Reloads and asks core for everything |
| **Runner** | Agent processes, their sandboxes, job runs, permission answers while core is away | One separate process per app build | Lives while a turn or a job runs, then exits | Agents end with it; core marks them interrupted and offers to resume |
| **Shell host** | Plain terminals | The process that does it today | Lives as today | As today |
| **Command and tools** | `dashboard ...`, and the same verbs over MCP | Short-lived, started by the caller | Not running | Not running |

**How they talk**

- Window to core: one channel. Core sends a full picture, then changes. The window sends actions.
- Core to runner: a local socket. The runner writes each session's events to a plain append-only
  file (the *spool*) before passing them on. Core copies them into SQLite and marks how far it got.
- Agents to core: the `dashboard` command, or the MCP tools, over the machine's own loopback address
  with a secret made for that session. In the sandbox both go through its proxy, on purpose (part
  5). The secret decides who is calling and what they may do. ACP v1 requires every agent to accept
  MCP servers over stdio ([session
  setup](https://agentclientprotocol.com/protocol/v1/session-setup)), so the tools reach any agent.
  In v2 the agent declares it, with HTTP as the other choice.

**Why the spool.** After an update, an old runner may still be finishing work. It must not write to
a database whose layout just changed. A plain file with a version number in it has no such problem.

**Quit.** Core stops starting work, then asks: *let N running finish* or *stop everything*. With
"finish", every turn in progress runs to its end, main's too, and the runner exits after the last.
If an agent asks something meanwhile, the runner saves the question, stops that agent, and core
resumes it with the answer later. If the agent cannot resume, the answer goes to a new session with
a copy of the conversation. Agent verbs that only record (a comment, a report) go to the spool.
Verbs that need core answer "the app is closed; finish without it", and do not open the app. Test
runs in progress finish; queued ones wait.

**No service.** The runner is started by the app, never at login, and has no reason to live without
running work. A stuck turn ends at a time limit (**open pick**: two hours after the app closed).

## 3. The concepts and where they are kept

| Concept | Kept in | Written by |
|---|---|---|
| Card, comments, column order | `.dashboard/board/` in the repository, as today | Core only. The command writes through the same code when the app is closed |
| Column | `.dashboard/board/` | Core |
| Workflow definition | `.dashboard/workflows/*.yaml`, or `~/.dashboard/workflows/` for one person | A person, or an agent on request; used after approval |
| Project | `~/.dashboard/projects.yaml`, as today | Core or a person |
| Settings, keys, profiles and rules | `~/.config/dashboard/settings.json`, as today | Core or a person |
| Notes, manager pages | Files, as today | The person; agents for pages |
| Session: agent, its own session id, folder, purpose, card | SQLite | Core |
| Conversation as drawn | SQLite, copied from the spool | Core. The agent keeps its own copy |
| Workflow run, step tries, who holds a card | SQLite | Core |
| Queue, messages, notices, snoozes | SQLite | Core |
| Events: what happened, when, to which card | SQLite, only added to | Core |
| Usage readings, budget | SQLite | Core |
| Approvals: workflow files, folders outside the sandbox | SQLite | Core, on a person's yes |
| Agent sign-in | The agent's own folder or the system's key store | The agent. Never the app |

SQLite is Node's built-in module, one file per computer in `~/.dashboard`. It is copied before each
layout change. A card file is the truth about a card; SQLite never overrides it. If SQLite is lost,
cards, workflows and settings survive; running steps, history and usage do not, and a card stays in
its column with no holder.

## 4. The agent layer

### Connections

```
core -- shared messages -- runner -- ACP v2 ---- agents that answer with 2
                                  \- ACP v1 ---- agents that answer with 1
                                  \- direct ---- Claude's extras (one optional module)
```

The app asks for version 2, and an agent that only knows 1 answers with 1; both sides then use one
version for that connection ([migration
guide](https://agentclientprotocol.com/protocol/v2/migration)). Two facts shape this:

- v2 is a preview, "not frozen", and its authors suggest that clients keep it opt-in for users
  ([preview announcement](https://agentclientprotocol.com/announcements/acp-v2-preview)). **Open pick**:
  each known agent has a tested version in its recipe. Unknown agents get v1 unless the person turns
  v2 on.
- The TypeScript kit has v2 under an experimental path (same page), so both versions sit behind one
  module of ours.

An **agent recipe** is data, not code: how to find it, start it, sign in, which version, which
folders it must write, which files stay closed, which variables it needs, how to turn off its inner
fence. A few ship with the app. Others come from
the [ACP registry](https://agentclientprotocol.com/get-started/registry), or are typed in by hand.

**Gemini is two agents.** Since 2026-06-18 Gemini CLI no longer serves Google AI Pro, Ultra and free
personal accounts; it stays for paid API keys and enterprise licences
([Google](https://developers.googleblog.com/en/an-important-update-transitioning-gemini-cli-to-antigravity-cli/)).
Antigravity CLI replaces it and speaks ACP through `agy acp`, with sign-in by Google account or API
key, questions, resuming, forking, model and effort choice, our MCP servers, and messages into a
running turn ([guide](https://antigravity.google/docs/ide/extensions/acp)). The card's finding that
Gemini drops its turn on a new message was about Gemini CLI. Both get a recipe. Antigravity
documents ACP version 1 only ([its ACP page](https://antigravity.google/docs/cli/acp.md)), so
version 1 is needed from the first alpha. Its account quota comes from a `/usage` command as text,
which its recipe has to read. All of this is from its documentation; it is tried when its recipe is
built.

### The shared message format

It is ACP v2's model, stored by us. v2 is the better base because every message and tool call has an
id and is updated in place, and a turn's end is a state change rather than an answer to a request
(migration guide). v1 and the direct Claude line are translated into it.

| Record | Holds |
|---|---|
| `message` | id, who (person, agent, thinking, app), content, source session if sent by another |
| `tool call` | id, name, title, kind, state, content, file changes, output |
| `plan` | id, entries |
| `state` | running, idle, needs you, unknown; why it stopped; work left in the background |
| `question` | a permission or a form, its choices, the answer and who gave it |
| `child` | a subagent's session, linked to its parent |
| `usage` | context used and size, cost when given |
| `notice` | something the agent or the app says about the session |
| `terminal` | a command's output and end. A tool call points to it, and it can outlive the turn |
| `cursor` | a place the session can be forked from or taken back to |
| `extra` | a named addition from one agent. A screen that does not know it skips it |

An account's limits are kept per account, not in a session. A title, the options and the commands
are details of the session: only the latest counts.

The runner adds our own order number and time. Unknown kinds are kept, not dropped. What Claude sent
for each record is in [the trial](v3-trial.md#draft-of-the-shared-message-format).

### What an agent can do

The floor for any role is: start a session, take a prompt, send updates, be cancelled, and use our
tools. Everything else is declared, and the app decides *before* offering it.

| Missing | What the app does |
|---|---|
| Resume | Starts a new session and gives it the saved conversation as a file |
| A message during a turn | Holds it until the turn ends; "send now" cancels the turn first |
| Instructions at system level | Puts them at the top of the first message. ACP has a [field for them](https://agentclientprotocol.com/protocol/v1/session-setup) where declared |
| Permission requests | Works in the sandbox all the same; the "ask me first" profile is refused for that agent |
| Model or effort choice | Hides the picker |
| Fork | Hides branch and side question (C11, C13) |
| Rewinding files | Offers a restore from git: the app saves a hidden snapshot of a worktree before each turn |
| Usage | Shows "not reported" |

Core reads abilities, never an agent's name. A lint rule keeps agent names inside the recipes and
connection modules.

### Profiles and rules

- A **profile** is a name for agent, model, effort, permission level, sandbox, and a second choice.
- A **rule** gives a purpose a profile. Purposes that exist: main, manager, worker. Any other name
  ("research", "testing") is the person's own.
- The nearest wins: the dispatch, the card, the workflow step, the project, the person's default.
- First launch makes one profile from the first agent signed in, and every purpose uses it. One
  agent is therefore a complete setup.
- The second choice is used when the first reached its limit or cannot start (row 34). A running
  conversation never changes agent by itself. "Continue on another agent" starts a new session with
  a summary and the saved conversation.
- A model on the person's own machine (AG10) is a profile on an agent that can drive one.

**Permission levels**: *ask me*, *go ahead inside the sandbox*, *read only*. The app answers the
agent's requests by this level, using the choices ACP sends with each request. So a worker does not
wait all night, and no agent-specific "auto" mode is needed. Hiding an agent's own unsafe modes is
part of its recipe. Read only is held by the sandbox, not by the answers.

### Messages between agents

A `messages` table with sender, receiver, text, urgency and state. `dashboard message send` works
between any sessions, in or across projects; the sender comes from the secret, so it cannot be
faked. Delivery, in order: (1) into a running turn where the agent takes it; ACP v2 agents must not
refuse a prompt because work is active, though they may hold it ([prompt
lifecycle](https://agentclientprotocol.com/protocol/v2/prompt-lifecycle)); (2) appended to the
answer of the next `dashboard` verb the agent calls, which works on every agent; (3) when the turn
ends. A message is delivered once, marked before and after. Two agents that keep answering each
other are stopped after 10 messages without a person or a finished task between them (**open
pick**).

A worker's end is not left to the worker: the runner sees the turn end, and core writes the message
to main with the last text, the branch and the state.

### Usage per provider

Each account at a provider has its own limits, meters and cap. Sources, best first: the agent's
quota message; the direct Claude line; a small reader of the agent's own log; nothing. The ACP quota
message is still a draft, and its survey found that Gemini CLI knew its limits but sent nothing over
ACP ([proposal](https://agentclientprotocol.com/rfds/quotas-and-limits)). Codex's adapter already
sends limits in v1 and v2 ([codex-acp](https://github.com/agentclientprotocol/codex-acp)). For an
account that reports nothing, the weekly cap is hidden, and the person can set "at most N worker
starts a day". When one account is at its cap, only its starts wait.

## 5. Protection

### The sandbox

The runner starts the **whole agent** inside an operating-system sandbox, so its own edit tool, its
shell commands and their children all have the same limits. ACP says itself that an agent runs with
its process's permissions and that ACP does not sandbox it
([security](https://agentclientprotocol.com/protocol/v2/security)).

| | Worker | Main | Manager |
|---|---|---|---|
| May write | Its worktree, its temporary folder, git's shared data, the agent's session and sign-in folders, the person's package store, its own cache | The same, with the project folder instead, plus folders the person lists | Its own folder and the pages folder |
| May not write | Everything else, git's hooks and config, other worktrees, submodules' git data | Everything else, git's hooks and config, worktrees' and submodules' git data, the app's records | Any project |
| Can see other processes | No (Linux). On a Mac it cannot signal them | Same | Same |
| Network | Open; can be limited to a list | Same | Same |
| Hidden | Folders of keys and passwords in the recipe's list, the desktop's session bus, `/tmp`, Docker's socket until the person says yes for that project | Same | Same |

**Every limit here is a setting**, for all projects or for one, and [the
plan](v3-plan.md#protection) lists each with its first value. Limits that would block everyday work
start open: servers on this machine, `/tmp`, commits in submodules, pushing and the internet. So the
table and the list below describe a limit when it is on. The settings are in the app's records,
which agents cannot write. What each open one costs:

- *Servers on this machine.* An agent can change data in another project's local database. The
  library refuses these servers by design, and a server that an agent starts is probably out of
  reach of the person's browser too. Stage 2 finds the way, in both directions: through the
  library's allowed list and a forwarded port, or on the machine's own network with bubblewrap. The
  second also lets out programs that ignore the proxy, such as `fetch` in Node before 22.21.
- *`/tmp`.* Through a tmux socket there, an agent can run a command with the person's full rights.
- *Submodules.* An agent can leave a hook in one for the person's next commit there.

Six things the trial added to this table ([the exact
paths](v3-trial.md#settings-that-worked)):

- "Git's config" is also `config.worktree`, for main and for each worktree, the files that say where
  git's data is (`commondir`, `gitdir`, a worktree's `.git`), and each submodule's config and hooks.
  With one left open, an agent could still point git at a folder of hooks. A list of names made at
  the start misses worktrees added later. So a worker gets only `objects`, `refs`, `logs` and its
  own worktree's folder in `.git`, and main has all of `.git/worktrees` and `.git/modules` closed.
  `reftable` and `lfs` are opened too where the project uses them. The app deletes branches, prunes
  and runs git's clean-up for workers, in a sandbox with hooks off, and the runner turns off the git
  settings that would make `git fetch` and `git switch -c` fail there. Agents cannot
  commit in submodules while this limit is on.
- An agent can make a repository of its own in its folder and add it as a submodule. A `git status`
  outside the sandbox then runs a command from that repository's config. So the app's own calls skip
  what is inside submodules, or run in the agent's sandbox. For the person's terminal there is only
  a check after each turn ([open in the trial](v3-trial.md#open-after-the-trial)). The same check
  looks for links an agent put in `.git`, through which git would write to a file elsewhere.
- A file closed by name opens again when something outside replaces it, as `git config` does with
  `.git/config`. So the app writes into the existing file. What the person's own git does while main
  runs is [open in the trial](v3-trial.md#open-after-the-trial) too.
- Installs use the person's own package store, with pnpm's normal links. An edit in one project's
  `node_modules` can then change the same package in other projects. A store for each project was
  considered and left out: it costs disk and time, and any agent can cause this today. The trial ran
  with a store of the agents' own, so stage 2 tests an install with the person's.
  **Tested**: pnpm copies what an agent installs itself. The app installs a new worktree's packages
  outside the sandbox, with links ([sandbox-decision-3](../sandbox/decisions.md)).
- The app makes every closed path before the sandbox starts. The library puts a stand-in where one
  is missing, and Claude then refused to resume. `.git/commondir` has to hold a `.`, and a
  submodule that is not checked out has its empty folder closed instead. A file made in the
  project's root, such as `.mcp.json`, also goes into `.git/info/exclude`. All worktrees share that
  line, so it stays until the last agent has stopped and the empty files are gone. If the person
  puts content in the file before that, the app tells them git does not show it yet.
- The sign-in is opened as a folder, never as a single file: Claude replaces the file.

**What runs it.** Linux: bubblewrap. Mac: the system's `sandbox-exec`. **Open pick**: use the
[sandbox-runtime](https://github.com/anthropic-experimental/sandbox-runtime) library on both, behind
one function of ours, so it can be replaced. The trial used it on Linux and supports the pick. Plain
bubblewrap is the way out if it is dropped. It passed checks 2 to 7 of the ten; the install, the
read-only settings and the resume were not run there. It also needs more from us: an agent can
rename the folder above a closed file and put a writable copy in its place, unless we pin the
folders above each closed path, as the library does. The library wraps any process, is
Apache-licensed and needs no Claude. It calls itself a beta research preview, and on Linux needs
`bubblewrap`, `socat` and `ripgrep`. Our Linux packages list them as dependencies; on an AppImage
the app shows the one install line. Ubuntu 24.04 and later need a system permission for it as well
(same README).

**The pick decides the network.** With plain bubblewrap on the host's network, the loopback address
is the host's: our tools reach core there, and a worker reaches every other server on the machine.
The library does the reverse on Linux: "The network namespace of the sandboxed process is removed
entirely, so all network traffic must go through the proxies running on the host" (same README), and
the sandbox's loopback "is not the host's". The trial ran both. With the library:

- Our command and tools reach core when its address and port are on the allowed list and they use
  the proxy on purpose. The library tells programs not to use it for loopback.
- Every other server on the loopback address is refused, and the rest of the network can stay open.
  A server that listens on all addresses, as a container's published port does, also answers at the
  machine's other addresses. Our function that allows hosts refuses those too, and the containers'.
  It sees only names, so the same addresses go into the library's `network.deniedResolvedAddresses`,
  which refuses a name that leads to one.
- A program that ignores proxy settings does not get out. Node's `fetch` is one, until
  `NODE_USE_ENV_PROXY=1` is set, so the recipe sets it. That works [from Node 22.21 and
  24.0](https://nodejs.org/api/cli.html#node_use_env_proxy1). In a project on an older Node, `fetch`
  does not get out, and the app says so when the project's Node is older.
- Unix sockets are all on or all off. This project's tests need them on, so the folders that hold
  the desktop's sockets are hidden, and so are Docker's socket, `/run/docker.sock`, and all of
  `/tmp`. tmux has its socket there, and through it an agent could run commands as the person.
- Its built-in protection of git's hooks follows the folder the runner started in, not the agent's,
  so the runner lists those paths itself.

**Its known limits** (same README): inside it, nested sandboxes fail, among them Chromium's and
Electron's. This project's own checks do not need one: all of them pass in the sandbox. Starting
Electron does, and works with its own sandbox off, with ours still round it. "Allow nested
sandboxes" works too, but weakens the write rules. An agent's own fence may also fail inside ours,
so recipes switch it off. Codex has a documented mode for exactly this, `external-sandbox`
([permissions](https://github.com/agentclientprotocol/codex-acp/blob/main/docs/permissions.md)).
Antigravity's is off by default, but its `auto` mode needs it
([sandbox](https://antigravity.google/docs/sandbox/?tab=cli)), so we use `default` mode and answer
its requests ourselves.

**Signing in** happens outside the sandbox, in a run made only for that with the person present,
because it opens their web browser.

### What was tested

Before the trial, on this Linux machine (bubblewrap 0.13.1), with throwaway repositories, plain
bubblewrap and no agent. [The trial](v3-trial.md) then ran a real agent and the library. Still not
tested: any agent but Claude, and a Mac.

| In the sandbox | Result |
|---|---|
| Write and commit in its own worktree | Works |
| Write in the project's checkout, a card there, or the home folder | Refused |
| Add a git hook; kill a process outside | Refused |
| Start a command through the desktop's service manager | Refused |
| Reach a server on the loopback address | Works |
| Move the local `main` branch | **Works: not stopped** |
| Commit a changed card through git's internals, with card files read-only | **Works: not stopped** |
| Merge a base that changed a card, with card files read-only | **Fails, so read-only cards do not work for workers** |
| The same with card files left out of the worktree (sparse checkout) | Works, card correct |
| `git pull` in main's checkout, with card files read-only | **Fails half way and leaves other files changed**. The same with a changed `.claude` file |
| Replace one allowed file by renaming a new one over it | Refused: allow folders, not single files |
| `git push -u origin card`, with git's config read-only | **Pushes, prints that tracking is set, exits 0, and records no upstream** |
| `git config ...`, with git's config read-only | Refused with exit code 4, even when the value would not change |
| `git commit` and `git push` with `--no-verify`, past hooks that fail | Works |

**The upstream, given that result.** A later plain `git push` or `git pull` in that worktree fails
with "no upstream", and anything that reads the upstream to tell whether a branch is published is
told it is not. So the app's publish verb records the upstream itself, from outside the sandbox, and
the app reads "published" from its own record.

### Git hooks

A hook planted in `.git/hooks`, or a changed `core.hooksPath`, never shows in `git diff`, and it
would run with the person's full rights at their next commit in a plain terminal. So git's hooks and
config are read-only for main as well as for workers.

- **Skipping is allowed.** `git commit --no-verify` and `git push --no-verify` change no setting, so
  they work in the sandbox, for main and workers. An audit on push can fail with no fix released
  yet, and that must not stop the work. The app's publish verb takes the same option. The agent says
  in its report which hook it skipped and why; CI still runs its own checks.
- **Hooks run in the sandbox.** An agent's commit or push runs the project's hooks beside the agent,
  never outside: a worker can edit `.githooks/pre-push`. What the app does outside is record the
  upstream, which runs no hook.
- **The app turns hooks on.** Husky, and this project's own `prepare` script, set `core.hooksPath`
  during an install, which the sandbox refuses. The app asks the person once per project, "This
  project wants to turn on its git hooks from `.githooks`. Allow?", and sets it from outside. An
  install in the sandbox must then get past that step. This project's `prepare` is a plain `git
  config`, which exits 4 there even when hooks are already on. The way past it: for an install only,
  the helper on the path sets `GIT_CONFIG` to a temporary copy, so `git config` writes there and
  succeeds. It worked here and with Husky 8 and 9. Husky 8 says "Git hooks installed" with it and
  without it, and in the sandbox that is never true. Hooks are on only when the app set them, so the
  helper prints that after the install, for the agent to report.
- **The hooks folder is closed when git ignores it.** Husky 9 sets `core.hooksPath` to `.husky/_`,
  which git ignores, so a line added there shows nowhere. An install cannot write there then, so the
  app makes those files from outside when it turns the hooks on. `.git/info` is closed for main too,
  or a line in its `exclude` file would hide a new hook.
- **Not stopped:** editing the project's own hook files, such as `.husky/pre-commit`. An agent has
  several ways to keep that out of `git status` and `git diff`. So the app does not ask git: at the
  start and end of each turn, and when background work ends, it reads every file in the hooks folder
  from the disk. It compares them with what the person was last shown, kept in the app's records,
  and shows what changed ([rule 1](v3-trial.md#rules-the-trial-added)). Nor does it stop a change in
  what a hook calls ([below](#what-it-does-not-stop)).

### An agent's own settings

An agent's settings file can hold hooks, and they apply on every start with no sandbox. Three of
those are routine: the sign-in run, today's Claude connection through stage 2, which reads the same
`~/.claude/settings.json`, and the person's own agent in a plain terminal. A hook added there would
run with the person's full rights, in any project. So **an agent changes its settings only after the
person says yes**.

- The recipe lists the agent's settings files, in the home folder and in the project. They are
  read-only in the sandbox. The session and sign-in folders stay open, in the person's
  own `~/.claude` for Claude, as the trial ran. That folder also holds files which run as code, such
  as Claude's shell snapshots, and scripts the person's hooks may point at. A folder of the agents'
  own was considered and left out ([rule 4](v3-trial.md#rules-the-trial-added)).
- To change one, the agent calls the app's verb with the new content. The app shows the person the
  file and the lines that change, and asks. On a yes the app writes it, from outside the sandbox. On
  a no the agent is told so. If the file changed since the question was asked, it asks again.
- The app asks, not the agent: "the person agreed" from an agent is not an answer. With nobody there
  the question waits, and the agent goes on with its other work.
- Any git command that changes a closed file, such as `.claude/settings.json`, would fail half way
  or leave the old file behind. Known so far: `pull`, `merge`, `rebase`, `switch`, `checkout`,
  `reset --hard`, `cherry-pick` and `revert`. The `git` helper on the path sees it first and hands
  the update to the app, which asks in the same way. On a yes the app runs that command with git
  hooks off, in a sandbox of its own that may write the working folder and the parts of `.git` the
  agent has, and hides all that the agent's hides. Afterwards it checks that the closed files hold
  what the person agreed to, and that none has become a link, before it puts one back. An agent
  solves an ordinary conflict in its own sandbox ([rule 7](v3-trial.md#rules-the-trial-added)).
- An agent that writes its settings by itself, as when it remembers a choice, is refused. Claude
  does not break: an "always" answer then counts for that session only. Other agents are tried when
  their recipe is built.
- For Claude the list includes `~/.claude.json` and the project's `.mcp.json`. They can hold MCP
  servers, which are commands that run at every start. Claude worked with the first read-only; the
  second was not tried.

### Cards, given those results

- A worker's worktree does not contain the card files. It reads cards through the command.
- In main's checkout they stay writable, because git must update them. The app watches the folder. A
  change that did not come from the app and does not match a commit is put aside and the last good
  version restored, with a notice: "A card was edited by hand. Keep the edit?" A person who edited
  it presses one key. This works on every system and with every agent.
- When a branch is published through the app, a changed card on it is refused.
- When a pull request that changes cards is merged through the app, the app shows the person those
  changes and merges only on a yes.

### The other layers

1. **The app's own verbs.** The secret says who calls. No agent may quit or replace the app, approve
   a workflow or change another agent's profile. Workers may not merge unless a step allows it.
2. **Helpers on the path.** In agent sessions `npm`, `pnpm`, `pytest` and similar are small
   stand-ins. They refuse the wrong package manager for the project and make a whole test run take
   its turn in the job queue. If the turn comes within a minute the command simply runs; otherwise
   it answers "queued as job 12", and the result arrives as a message. This replaces hooks G3, G5
   and G6. The one for `git` hands an update of a closed file to the app (above). It is a
   convenience: an agent that calls the real program by its full path gets past it.
3. **Agent hooks**, where an agent has them, only to explain a refusal earlier. Nothing needs them.

### Where there is no sandbox

Windows, a Linux without the permission, or an agent that breaks inside. The worker **still runs**.
The person sees once, per project: "This agent is not protected. It can change any file you can."
The pane carries a mark. Cards are still put back, verbs still refuse, helpers still work, and the
agent's own fence is turned on if it has one.

Why no sandbox on Windows: the library's Windows support is alpha, needs an administrator's yes, and
runs the program as a separate account without the person's credential stores (its README). An agent
signed in as the person would not find its sign-in. Antigravity has its own fence from Windows 11
24H2 with the August 2026 update (sandbox page above).

### What it does not stop

- Bad code, deleting its own worktree, or damaging git's shared data. Local branches can be
  recovered from git's own log, and the app notes where each branch stood before a turn.
- Text that no review showed, in the project's folder or a new worktree. An agent can write over a
  file's stored content in git's shared data after it was pushed, and the next pull there writes the
  changed text, which runs if it is a hook or a script. The app closes the easier way,
  `git replace`, with a setting ([rule 1](v3-trial.md#rules-the-trial-added)).
- A push with the person's rights, straight to the main branch. Only the forge's branch rules do.
- A card changed without the app that arrives by a merge made on the forge's own page. A worker can
  commit one through git's internals and open the pull request itself; the app's merge verb asks
  first (above), but the forge's page does not. A project that wants that held adds a check in CI.
- An edit in `node_modules` that reaches other projects through pnpm's links, or a changed script in
  the open part of `~/.claude` that runs in the person's next session. Any agent can do both today.
- Sending out what it can read, while the network is open.
- Reaching other servers on the machine's loopback address, if the sandbox shares the host's
  network: a development database with no password, another project's server. With the library this
  is refused, at the machine's other addresses only as long as our lists have them all.
- Reaching programs through sockets the recipe leaves open, such as Docker, or one in a folder
  nobody listed. Docker access is as good as no sandbox, so it is a separate yes per project.
- A command hidden in a repository the agent made, if the person runs `git status` in that folder in
  a plain terminal before the app's check after the turn, or in spite of its warning.
- A link an agent put in `.git`, if the person commits in a plain terminal before that same check:
  git then writes to the file the link points at.
- A change of git's settings by main, once the person's own git has replaced `.git/config` while
  main runs, as `git push -u` does. The app would have to notice and restart main; that is not
  tried ([open point 7](v3-trial.md#open-after-the-trial)).
- Code of the project that the person runs, such as its tests or the tools a hook calls. It runs
  with the person's full rights, and an agent's change in `node_modules` shows in no `git diff`.
- Anything else in a plain terminal the person opens. A terminal can be opened "in the sandbox" on
  request, also for the project's own code.

## 6. Features that plug in and turn off

A feature is one entry in one list. Core cannot be turned off: projects, agents, terminals,
settings, keys, errors.

```
browser:
  needs: []            views: [browser]      actions: [browser.open, ...]
  verbs: [browser *]   guide: browser        settings: [browser.*]
  background: [...]    default for new users: on
```

Every door reads the list: tabs, keys, help, settings, the command, MCP tools, the text given to
agents, timers. A person's setting is the default, a project may differ. Off means:

- Its view, keys, help and tools are not there, and its timers do not run.
- A session that started earlier still has the tool. The verb answers "the browser is turned off for
  this project".
- Data stays and returns when it is turned on.
- A feature that others need says so first: turning workers off names workflows.

Optional: board, workers, workflows, browser, files, notes, editor, manager, jobs, usage, remote
host, markets. Only markets starts off for new users. The list is code in the app, not a plug-in
system for strangers; nobody asked for that.

## 7. Workflows

### Pieces

| Piece | Choices |
|---|---|
| Starts when | a card enters a column; a pull request opens; a check fails, a comment or a conflict arrives; a time; by hand |
| Place | the card's worktree, made if missing; a new worktree; the checkout, read only |
| Step: `agent` | a purpose, whose rule gives the profile (part 4), a task, a new session or the card's own worker, may it write |
| Step: `run` | a command, in the sandbox; `takes-a-turn` sends it through the job queue |
| Step: `wait` | for checks, a merge, a time |
| Step: `ask` | a question to the person, with choices |
| Next | a step per answer. Answers are `pass`, `fail`, `question`, and names of your own |
| Limits | `at-most` tries per step; a time limit; both end at the person |

If nothing is written, `fail` and `question` go to the person. That is a state on the card and a row
in "needs you", not a worker that waits. An agent ends its step with `dashboard step finish --answer
pass --note "..."`. If its turn ends without that, it is asked once, then the person is. The note
goes to the next step.

The form in the app and the file are the same thing. Agents may write a workflow. It runs only from
the project's main checkout or the person's own folder, and only after a person approved that exact
text.

### Runs and restarts

- A run keeps a copy of the definition it started with. An edit counts from the next run.
- One run holds a card at a time. A second trigger waits for the first run to end.
- Core writes "step 2, try 1, about to start" with a unique key *before* starting it. After a
  restart it asks the runner about that key:

| Found | Then |
|---|---|
| Still running | Attach and carry on |
| Ended while the app was away | Read the answer from the spool, go to the next step |
| Never started | Start it |
| Interrupted: agent step | Resume the session, else a new one with the saved conversation. Not a new try |
| Interrupted: command | Repeat only if marked `safe-to-repeat`, else ask |

- The app's own pull request verbs look first and act second, so a repeat after a crash finds the
  merged pull request instead of failing.
- With the app closed, a running step finishes. The next one waits.
- A merge outside the app ends the run and stops its agent. A pull request closed without merging
  asks the person. A person who moves a held card to any other column, Done and Cancelled included,
  is asked: stop the run, or let it finish. Today the card moves and its agent carries on.
- Finishing a step and creating the next is one database transaction, so a crash cannot lose the
  hand-over or make it twice.
- A step interrupted a second time goes to the person, so a step that crashes the runner cannot
  repeat for ever.
- A workflow that moves a card into a column starts that column's workflow. After six entries into
  the same column by workflow, it asks the person.
- Agents started by workflows use the same queue and caps as any worker.

### Example: the owner's shipping

The text of these files is the owner's. The verbs' exact spelling is illustrative.

```yaml
name: Ship a card
starts: { when: card-enters, column: Ship }
place: card-worktree
steps:
  build:
    agent: coding
    move-card-to: Doing
    at-most: 4
    task: |
      Do what the card asks, on this branch. Read the card and its comments with `dashboard`.
      Commit as you go and test what you touched. If the card is unclear, answer `question`.
    pass: check
  check:
    run: pnpm check
    takes-a-turn: true
    safe-to-repeat: true
    pass: open
    fail: build            # build gets the last lines of the output
  open:
    run: dashboard pr create --from-card
    safe-to-repeat: true
    move-card-to: Review
    pass: end
```

### Example: the owner's review loop

```yaml
name: Review a pull request
starts: { when: pull-request-opens }
place: card-worktree
steps:
  review:
    agent: review
    session: new           # fresh eyes each round
    may-write: false
    at-most: 6
    task: |
      Review the whole change for bugs, security, missing tests and needless code. On a later round,
      also check that each earlier comment is really fixed. Post each finding with
      `dashboard pr comment`. Answer `fix` if something must change, `nits` if only small things
      are left, `pass` if nothing is.
    answers: { pass: checks, nits: checks, fix: address }
  address:
    agent: coding
    session: card-worker
    task: |
      Fix each open comment, or reply why it is wrong. Push, then answer `pass`.
    pass: review
  checks:
    wait: pull-request-checks
    pass: allowed
    fail: address
  allowed:
    ask: "Checks pass and nothing must change. Merge it?"
    answers: { merge: merge, not yet: end }
  merge:
    run: dashboard pr merge --commit-that-was-checked
    safe-to-repeat: true
    move-card-to: Done
    pass: end
```

An owner who trusts the loop deletes `allowed`. Pointing the "review" purpose at a Gemini profile
gives a Gemini review of Codex's work. Round 7 goes to the person. Neither file names a skill of
anyone's. A changed base or a conflict is another start (`when: conflict`) with one `address` step.

### Day one

To do, Doing, Done; cards move by hand; main can still start a worker on a card if asked. The
Workflows page is empty, with "New" and "Ask main to write one". "Add from an example" offers one or
two general ones. Nothing runs until a person adds one, and from then on it is their file.

## 8. The window

- A project is a **frame**: main on the left, tabs on the right (workers and terminals, board,
  files, browser, notes, editor, workflows). Tabs come from the feature list. The frame owns the
  split, focus and what is restored.
- Main can collapse. **Open pick**: one state per project, not per view, so switching tabs never
  moves main. When both sides no longer fit, one side shows and the same key swaps them.
- A mode key pressed on the tab with focus goes to that tab, as today. From main it moves focus.
- The browser page is a native layer over the window. The frame tells it its size, so a drag of the
  split resizes it, and a floating layer hides it.
- The manager is the same frame: its agent on the left; overview, pages, boards, queues on the
  right.
- One session screen draws every agent from the shared format. An extra appears only if declared.
- Hidden tabs and folded workers get no drawing work (46, 49). The board draws only visible cards
  (44).
- The look changes last and touches drawing only: spacing, parts, colours. The behaviour in the
  approved mockup (model and usage in the message box, number keys, menu filter) is built with
  stages 3 and 4 in the old style.

## 9. Main decisions

| Decision | Rejected | Why |
|---|---|---|
| A sandbox round the whole agent | Hooks per agent | Not every agent has them; Codex runs one only once trusted (card 529a58b7) |
| | Containers | A second system to install and sign in to |
| ACP v2's model as our format | Claude's shapes; the smallest common set | The first bends every agent to Claude, the second loses what most have |
| Agent abilities checked ahead | Try and handle the failure | "You press Rewind and get an error" |
| A runner per app build, with a spool | One daemon | A daemon is a background service, and must understand every version |
| Core inside the app's process, free of Electron | A separate server now | Nobody asked for it yet. A lint rule that keeps Electron imports out of core keeps row 6 possible |
| Cards in files, all else in SQLite | Everything in SQLite, or run state in files | Rule 6; and run state in git would conflict between computers |
| Worktrees stay | A private clone per worker | A clone would protect other branches, but costs disk, and the person's own git would not see the work until fetched |
| No reviewer model for commands | A chosen model that approves what leaves the sandbox | Discussed and left out: more to build, and it only sees what an agent asks about |
| One workflow engine, no built-in Ship | Keep Ship and Review special | Two ways to do one thing, and only the owner would use them |
| Guides through a verb | Skills copied into each agent's home | Works with every agent, and nothing is left behind |
| Claude through ACP is complete, direct is extra | Direct is Claude's only way | Delete the direct module and a test still runs all roles on Claude |

## 10. The stages

Sizes are relative to each other: S, M, L, XL.

| | Stage | Needs | Size | Main risk | Assumes about today's app |
|---|---|---|---|---|---|
| 0 | Trial, thrown away (done: go) | | M | An agent cannot sign in or run for long inside the sandbox | Nothing |
| 1 | Groundwork: SQLite, Electron-free core, feature list | | L | A lost layout or queue on the first start | Actions already pass through one place (`main/actions`) |
| 2 | Any agent, first alpha | 0, 1 | XL | The new screen feels poorer than the Claude screen | The command and MCP verbs do not depend on who calls |
| 3 | Claude moves over | 2 | L | Losing small things people use daily | The 25 Claude calls on the card are all there are |
| 4 | Main on the left | 1 | M | Focus and the native browser layer | Only the terminals view holds main (what-we-want, row 12) |
| 5 | Workflows and columns | 2 | L | Two sources moving one card | Column entry is decided in one place |
| 6 | Finish, beta | 3, 4, 5 | L | A long tail | |
| 7 | The new look, 3.0 | 6 | L | Screens drawn twice while both looks exist | The shared parts of #744 |

**0, the trial.** Done on 2026-12-24, and the answer is **go**: [the report](v3-trial.md). It tried
Claude only, on Linux, over ACP, the way any other agent will connect. In the sandbox it had to stay
signed in, act as main, reach core with our tools through the library, start a worker with them, get
its report during a turn, be refused a write outside, install a project that sets up git hooks, work
with its settings files read-only and resume after a restart. The rule was: go if Claude does all of
it; if not, the sandbox goes around commands only, and parts 2 and 5 change.

Unproven, and each tried when its recipe is built: Antigravity, Codex, Gemini CLI with a key, a
local model, and the Mac. Not decided: what follows if one of them cannot work in the sandbox. Until
then it runs marked "not protected", as in part 5.

**1.** Old files are imported once and left in place, so the 2.x app still opens with its state from
that day. The feature list is wired to tabs, keys, help, verbs and tools, with the browser as the
first one that can be turned off.

**2.** Main, workers *and* the manager on any agent at once, since rule 1 asks for the first
version: runner, both ACP versions, recipes, first launch, profiles, sandbox, mailbox, neutral
instructions, guides, a session screen on the shared format. Today's Claude connection stays beside
it with its hook guards, off the base, for the owner's daily work; it gets the sandbox in stage 3.
Test on a clean machine image with no Claude, in CI, with a scripted stand-in agent for v1 and for
v2. Installing any part of the app stops writing to `~/.claude` when Claude is absent; today's Ship,
Review and hook guards are hidden there.

**3.** The direct line becomes a module that feeds the shared format: context breakdown, side
question, background, file rewind. The old Claude screen, its hooks and its skills go. Usage per
provider.

**4** can run beside 3. **5** deletes the ship and review code and the use of `/pr-loop`; the
owner's two files are written with the owner and tried on one real card first. Existing boards keep
their columns and pull request setting.

**6** covers off-switches for the rest, the open wishes and the faults in part 11. **7** is the
last: frame, session, board and card, settings, dialogs, manager, the rest. The old drawing is
deleted before 3.0, so each fix is made once.

Alphas come from stage 2, betas from stage 6. `2.x` gets fixes throughout.

## 11. Every area and who serves it

Existing features with no decision are kept. "Room" means nothing prevents it and nothing is
planned.

| Area | Rows | Served by | Stage |
|---|---|---|---|
| Agents | AG1, AG3 to AG6, AG8, AG9, AG11, AG12, AG14 | Runner, recipes, profiles, sandbox, mailbox, guides | 2 |
| | AG2 | Direct Claude module | 3 |
| | AG7 | The trial | 0 |
| | AG10 | A profile on an agent that drives a local model | 2 |
| | AG13 | The owner's review workflow | 5 |
| | AG15, AG16 | Fork where declared; git snapshots | 6 |
| New look | 7 to 11, 13, 15 to 17 | Window | 7 |
| Projects and window | P1 to P9, 74 | Core and shell. P9 gains its two choices with the runner, in stage 2. P7's version bump leaves the app (part 1), and its auto-merge becomes the review workflow's `allowed` step, in stage 5 | 1 |
| | 12 | Frame | 4 |
| | 3 | Feature list | 1, 6 |
| | 5 | Events table from stage 1, the timeline later | 6 |
| | 76 | Room: search over SQLite | |
| | 73 | The clean-machine test of stage 2, extended to focus and layout | 2 |
| Board | B1 to B7, B11 to B15 | Core, with today's files; B12 as a verb any agent calls | 1, 2 |
| | B8 to B10, 2, 19, 36 | Workflows, columns as data, `place` makes the worktree | 5 |
| | 18, 20, 21, 23, 24, 40, 44, 78, 79 | Core and window. 20, 78, 79 room | 6 |
| | 22 | Workflow start at a time | 5 |
| Workers | W1 to W8, W10 to W12, 37, 41, 57, 58, 66, 67 | Queue, runner, mailbox, brief. W11's Claude parts are in its recipe | 2 |
| | W9, 34 | Recipe tells errors apart where the agent says; else the turn is retried once, then asks | 3 |
| | W13, 32, 33, 35 | Workflow starts; `nits` answer; a diff comment is a message to the worker | 5 |
| | 38 | The owner's own instructions; the app only shows the overlap | 5 |
| | 46, 47 | Window; runner stops idle sessions the agent can resume | 6 |
| Session screens | C1 to C10, C12, C14, C19, C20 | The one session screen | 2 |
| | C11, C13, C15 to C18, C21 to C23 | Shown when declared; C17 also draws our workflows; C22, C23 Claude only | 3 |
| | 25, 26, 49 | "Needs you" from core; window | 6 |
| | 82, 83 | The app's own permission rules; the note is sent as a message after the yes | 6 |
| Terminals | T1 to T12, 42, 61 | Shell host, window, runner for T10 and T11 | 2 |
| | 75, 77, 80 | Room | |
| Manager | M1 | A session with the manager profile | 2 |
| | M2 to M11, 27 to 31, 45 | Core tables instead of re-reading boards; 29 is a cheap profile, off at first | 6 |
| Browser | BR1 to BR7, 48, 62, 63 | Browser feature. Google's sign-in block may not be ours to fix | 6 |
| Drawer, files | D1 to D6, 69 | Files feature; D3, D4 from the sessions table, any agent | 2, 6 |
| | 68, 81 | Room | |
| Notes, editor | N1 to N3 | Notes and editor features | 4 |
| Settings, keys | S1 to S9, 14, 51, 52 | Core and window; 14 reads the feature list | 6 |
| Jobs | J1 to J3, 70 | Runner and queue; helpers catch 70 by what the script runs | 2 |
| Usage | U1 to U3, 60 | Usage sources, cap per account | 3 |
| Updates | R1 to R5, 50, 53 | Shell and scripts. R3: an old runner finishes its work, new sessions use the new one | 2 |
| Remote host | H1, H2, 65 | Remote host feature on the core channel | 6 |
| | 6 | **Not served**: room only, through the Electron-free core | |
| Markets | K1, K2 | Markets feature | 6 |
| Guards | G1 to G7, 55 | Part 5. An agent without a sandbox is always marked so, never silently | 2 |
| | G8 to G10 | The runner knows the cap was hit and says so in the next message; guides; runner states | 2 |
| | 72 | **Dropped**: nothing reads shell text any more | |
| Skills | L3, L4 | Guides | 2 |
| | L1, L2 | The owner's files, outside the app | 5 |
| | 43, 64 | **Not served**: work in other repositories | |
| | 56 | **Dropped**: Claude-only, replaced by guides | |
| Command, MCP | A1 to A4, A6, 39, 59 | Command; new verbs are announced in the brief | 2, 5 |
| | A5 | **Leaves the app** for a script in this repository | 5 |
| Errors, feedback | E1 to E5, 71 | Core and window | 1, 6 |
| | 54 | Recipe's sign-in state, for any agent that reports it | 3 |
| | 84 | Docs work, any time | 1 |

## 12. The nine rules, walked through

The rules are numbered as in [the plan](v3-plan.md#the-rules-it-must-keep).

A machine with no Claude: no program, no `~/.claude`, no subscription.

| Step | What happens | What this check changed |
|---|---|---|
| Install | The package brings the app and names the sandbox tools. No Claude file is bundled as needed | The sandbox library comes from Anthropic; it must work with no Claude present. **Tested**: it does ([the clean machine](../workflow/README.md#the-clean-machine)) |
| First launch | No agent found; list from the registry. Antigravity is a plain download with a checksum there | Codex's adapter and Gemini CLI are listed as `npx` packages, which need Node. The app now says so instead of failing |
| Offline | The recipes in the app still list agents to install by hand | Added |
| Sign in | The agent opens the person's web browser | It would fail in the sandbox, so it now runs outside it |
| Main | Antigravity over ACP with our tools; the brief names no Claude tool | A brief that says "use the browser skill" would fail; now `dashboard guide browser` |
| Worker | Worktree, sandbox, report to main when the turn ends | An agent's own sandbox can fail inside ours; now part of its recipe |
| Workflow | One profile serves every purpose, so "review" with no rule uses the default | A missing profile stopped the run; now it falls back and says so on the step |
| Manager | Same agent, its own folder, page format from a guide | It relied on a skill in `~/.claude/skills`; now a guide |
| Usage | "Not reported"; no cap shown, starts per day offered | A cap that read zero would have held every start for ever |
| Rate limit | The step waits, or uses the second choice if there is one | |

| Rule | Holds because | Weak point |
|---|---|---|
| 1 No Claude needed | The table above; a CI machine without Claude from stage 2 | Ship and Review are absent there until stage 5 |
| 2 ACP is the base | Every role is tested over ACP, v1 and v2; the direct module can be deleted | v2 may still change |
| 3 No built-in workflow | No workflow on day one; the examples are added by hand, and Ship and Review are the owner's files | The owner's boards keep their pull request setting |
| 4 No personal script | Stage 5 ends `/pr-loop`; guides replace skills | Until then the owner's old review uses it, hidden from others |
| 5 Base first, look last | Stage 7 is last; the frame is stage 4 | Stage 2 to 4 screens will look plain |
| 6 SQLite, cards as files | Part 3 | Card files in main's checkout can be changed for a moment before being put back |
| 7 Closing the app | Part 2: finish or stop; the runner leaves after the last turn | A finished worker's next step waits for the next launch |
| 8 Sign-in by the agent | The app never stores it | The agent's sign-in folder is writable in the sandbox |
| 9 Not a rewrite | Each stage ships from `main` | Two connections for Claude exist during stages 2 and 3 |

## 13. Least sure of

1. **Whole agents in the sandbox.** Programs rename settings files into place, use the system's key
   store and keep helpers alive. The test showed that a single allowed file cannot be replaced that
   way. An agent that keeps settings directly in the home folder needs its folder moved or a wider
   opening. Hiding the desktop's session bus can also hide the key store. Claude is proven on Linux,
   except that nobody has seen it renew a real sign-in there. The other agents are not.
2. **`sandbox-exec` on a Mac.** Known from reading only; nothing was run there.
3. **Unattended work with *default* mode.** It depends on each agent sending sensible permission
   requests. An agent that asks for nothing is held by the sandbox alone. Claude's questions could
   all be answered by the app; a new session starts in its own "auto" mode, so its recipe sets
   `default`.
4. **Steering on v1.** No rule was found in v1 for a prompt sent during a turn. Codex has a
   [separate
   extension](https://github.com/agentclientprotocol/codex-acp/blob/main/docs/steering.md). So
   holding the message is the safe default there.
5. **Projects that need nested sandboxes.** The write rules are weaker there. In the trial five
   simple tries to undo one failed, but the library names a way that was not tried. This project can
   do without.
6. **The size of stage 2.** The card counts about 12,000 lines of chat code, tests included, that
   expect Claude's shapes. They were not read for this plan.
7. **Putting cards back.** Telling a person's edit, a merge in progress and an agent's edit apart is
   the kind of rule that has odd cases.
8. **Windows.** Row 66 assumes the runner can outlive the app there; that is untested. If anybody
   uses it daily, "not protected" may not be good enough. The next step would be running agents
   inside WSL, which is a Linux.
9. **Pushing from the sandbox.** Decided: main and workers push over SSH and HTTPS and open pull
   requests, with no question, and a project setting can switch that off. The keys, the key agent's
   socket, `~/.config/gh` and the key rings stay hidden. **Open pick** for how: the `git` helper on
   the path hands the push to the app. The app runs the project's push hook in the sandbox, unless
   the agent passed `--no-verify`, and then pushes from outside with hooks off. Pull requests go
   through the app in the same way. **Built since**, with one change: the agent's own git pushes in
   the sandbox, and only its connection is made outside
   ([the door](../sandbox/README.md#the-door), sandbox-decision-5).
