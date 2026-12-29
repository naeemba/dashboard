# The plan for v3

2026-12-24. For review: nothing here is built yet, but [the trial](v3-trial.md) of stage 0 is done.
[The details](v3-plan-details.md) hold the sources, the test results and the example columns;
[the feature list](v3-features.md) has all 246 rows.

If you have ten minutes, read this page and answer [the questions at the
end](#what-we-would-like-you-to-check).

## Why

Dashboard today is built around Claude Code and one person's way of working. Without a Claude
subscription it is of little use, and its Ship and Review columns run that person's own scripts. v3
makes it a workplace for any coding agent, with workflows each person writes. It is not a rewrite:
every stage ships from `main`.

## The rules it must keep

1. The app works fully for someone with no Claude at all: main, workers and manager.
2. Agents connect over [ACP](https://agentclientprotocol.com), a shared protocol between apps and
   coding agents, from the first version. Any agent that speaks it can be used.
3. No workflow is built in. Workflows belong to the person who writes them.
4. Nothing depends on a script that exists on one person's machine, such as `/pr-loop`.
5. The base comes first and the new look last.
6. The app's own records are in SQLite. Cards stay files in the repository.
7. When the app closes, queued work waits. Running work finishes, or is stopped if you say so.
8. You sign in to the agent itself. The app never holds the login.
9. It is not a rewrite from scratch.

## The shape

```
      You
       |
  +----+-------------------- the window ------------------------+
  |  main (left)          |  board, files, browser, notes ...   |
  +----+--------------------------------------------------------+
       |
  the app: cards, queue, workflows, messages, limits, its records
       |
  the runner: keeps agents and test runs going after a quit
       |
  +----+---- a sandbox around each agent ----+
  | Antigravity   Codex   Claude   OpenCode  |    all connected over ACP
  +------------------------------------------+
```

- **The app** makes every decision. When it is closed, nothing new starts.
- **The runner** is a separate process that holds the agents. It finishes what is running after a
  quit, then exits. It is not a background service.
- **Claude** connects over ACP like the others. A second, direct connection adds the extras ACP
  cannot carry, such as rewinding files. Without it, Claude still works.

## Someone who uses only Gemini

They install the app and pick Antigravity, Google's agent. They sign in with Google in their own
browser, unless they already have. Main, the workers and the manager all run on it. Their board has
To do, Doing and Done, and dragging a card only moves it. Claude is just a name in the list of
agents they could add.

## Protection

Today some guards are Claude hooks: a check runs before a command and can refuse it. Other agents do
not run those hooks. In v3 the operating system does the job instead, by running each agent in a
sandbox.

| | Worker | Main |
|---|---|---|
| Can change | Its own worktree, git's shared data, its own sessions and caches, your package store | The same, with the project folder and any folders you add |
| Cannot change | Other projects, other worktrees, git's own hooks and settings, its agent's settings, the app's records | Other projects, git's own hooks and settings, its agent's settings, the app's records |
| Can stop the app | No | No |
| Internet | Yes | Yes |

**It does not stop** bad code, a push of main to any branch, reading most files and sending them
out, or deleting another local branch.

**Agents push freely**, over SSH and HTTPS, and open pull requests. The app never asks about it.
Main pushes to any branch, a worker only to the one it was started on.
Your keys and your GitHub sign-in stay hidden: the agent can use them to push, but not read or copy
them. A project can switch pushing off. How this works inside the sandbox is built and tried in
stage 2.

**An agent changes its own settings only after you say yes.** A hook in `~/.claude/settings.json`,
for example, would also run when you start that agent yourself, with no sandbox. So the app shows
you the lines that would change and writes them only when you agree.

**Agents may skip a project's git hooks** with `--no-verify`, for example when an audit on push
fails and no fix exists yet. They cannot point git at another folder of hooks, or change a
folder of hooks that git ignores. If one changes a hook of the project, the app finds that at the
end of the turn, or at the start of the next one if it happened in between, and shows you the
change, even when git does not. The app turns a project's own hooks on, after asking the person
once.

**Code of the project that you run yourself has your full rights**, such as its tests or the tools a
git hook calls. An agent can change those in `node_modules`, and that shows in no `git diff`. This
stays open, since an agent has to install packages. To be safe, run them in a terminal that the app
opens in the sandbox.

**Four ways out are not closed yet**, all through git outside the sandbox. The first two are open
while an agent works and until the app has checked its turn:

- An agent can make a git repository inside its folder that runs a command when you type `git
  status` there. The app checks for one after each turn and warns you.
- It can put a link in `.git`, and your next commit then writes to the file the link points at. The
  same check looks for these.
- If you change the project's git settings while main runs, as `git push -u` does, main can change
  them too from then on. The app would have to notice and restart main; that is not tried.
- It can change the stored copy of a file in git's shared data after pushing it. Your next pull, or
  a new worktree, then gets a text that no review showed, and it may be a script you run.

**Agents use your normal `~/.claude` and your normal package store.** So there is no second sign-in
and no second copy of packages. The price is two accidents that any agent can cause today: an edit
inside `node_modules` can change the same package in another project, and a changed script in
`~/.claude` can run the next time you use Claude yourself. Its settings files stay closed.

**Every limit of the sandbox is a switch in the settings**, for all projects or for one. What would
block everyday work starts open. An agent cannot change these switches.

| Switch | At first | The other way |
|---|---|---|
| Servers on your machine, such as a local database | Agents reach them | Refused |
| `/tmp` | The one you use | An empty one of its own |
| Commits inside submodules | Allowed | Refused |
| Pushing and pull requests | Allowed | Refused |
| A worker merging the pull request of its own branch | Refused | Allowed |
| Internet | Open | Only the sites you list |
| Agent settings, also when a `git pull` changes them | The app asks you | Changed without a question |
| Git's own hooks and settings | Closed | Open |
| A notice when an agent changes a project's hook | Shown | Not shown |
| Docker | The app asks once per project | Always or never |
| Your keys and passwords | Hidden | Readable |
| The whole sandbox | On | Off, and the agent is marked "not protected" |

Stage 2 builds and tries these. The trial ran with local servers refused, so opening them is new
work: [how it was done](../sandbox/decisions.md).

**On Windows there is no sandbox in v3.** Agents still run, marked "not protected". The same goes
for a Linux that forbids it, and for an agent that cannot run inside one. Running the app inside WSL
may give protection there; we have not tested it.

## Workflows

Corrected on 2026-12-29 by [the approved spec](../board/column-workflows-spec.md): a workflow is no
longer a file of steps. A board column says what happens to a card in it.

A column has a type (not started, in progress, finished or cancelled) and, if you want, an
instruction: text for an agent, which can name a skill or say the work in plain words. A card that
enters the column starts one fresh agent on it. The agent ends with pass, fail or a question, and
the app moves the card to the column you named for that. A QA column between Doing and Review:

| Setting | Value |
|---|---|
| Instruction | "Try the feature as a user would, and say what is broken" |
| On pass | Review |
| On fail | Doing, with the reason as a comment on the card |
| On a question | The card stays, and you are asked |

- A new board has To do, Doing, Done and Cancelled, and no instruction. A few examples can be added,
  and nothing runs until you add one.
- Boards of today get a type for each column and no instruction. Ship, Review and pull requests go
  on as today until the last step of stage 5; then a column does only what you set it to.
- If you move a card while its agent runs, the app asks whether to stop the run or let it finish.
  Today it moves the card and the agent carries on.
- After a second fail in the same column, the app asks you instead of moving the card.
- After a restart, a run goes on.

## Stages

| | Stage | At its end you can |
|---|---|---|
| 0 | **Trial**, thrown away afterwards. Done: go | See Claude run as main in the sandbox over ACP, with a worker of its own |
| 1 | **Groundwork**: records in SQLite, one list of features | See nothing new but an off-switch for the browser; a restart brings everything back |
| 2 | **Any agent**: main, workers, manager, sandbox, messages (first alpha) | Use the app all day without Claude |
| 3 | **Claude moves over**, with its extras and limits per provider | Work as today, with one agent screen |
| 4 | **Main on the left** of every view | Read the board with main beside it |
| 5 | **Workflows and columns** | Edit your own shipping and review; `/pr-loop` is no longer needed |
| 6 | **Finish**: switch features off, open wishes and faults (beta) | Turn any feature off, not only the browser, and see it leave the screen, keys and agents |
| 7 | **The new look**, then 3.0 | Use the redesigned app |

Until stage 3 Claude keeps today's connection and guards. Until stage 5 today's Ship and Review stay
for those who have them. Fixes for 2.x go out from the `2.x` branch throughout.

**The trial says go.** Claude ran as main and as a worker in the sandbox on Linux, connected the way
any other agent will be. It signed in, used our tools, got its worker's report during a turn, was
refused every write outside it was asked to try, and carried on after a restart. Ways out found
afterwards need a stricter list of git's files, which no agent has run with yet. [The
report](v3-trial.md) has each check and the rules it added.

**Not proven yet:** Antigravity, Codex, Gemini CLI, a model on your own machine, and the Mac. Each
is tried when its recipe is built. If one cannot work in the sandbox, it runs marked "not
protected", and what else follows is not decided yet.

## Settled, and why

| Decision | Instead of | Because |
|---|---|---|
| A sandbox around the whole agent | Hooks for each agent | Not every agent has hooks, and a script gets past them |
| Main is in a sandbox too, a wider one | Workers only | A confused main could otherwise change another project |
| No second model that approves commands | A reviewer agent | Simpler; the sandbox covers the main risk |
| Agents push without a question | A yes per project or per push | Pushing is everyday work, and any tool that pushes for you has the same risk |
| Every limit is a switch, open where it would block work | Fixed limits | Projects differ, and an agent that cannot reach the test database is no use |
| Agents share your `~/.claude` and package store | A folder and a store of their own | A second sign-in and more disk, against accidents that any agent can cause today |
| Workers keep git worktrees | A full clone each | Clones cost disk and work, for a rare problem |
| A column says what to run and where the card goes | A list of steps in a file | Steps repeat what skills already do, at several times the work |
| Example columns can be added | An empty form | They show what a column can do, and apply to nobody by default |
| The app asks when a card with a running agent is moved | The move stops the run | An accidental drag would throw work away |

## What we would like you to check

1. **Your agent.** Which would you use, on which system? Is anything you rely on missing?
2. **The sandbox.** What in your daily work would it break: Docker, a device, a submodule, a folder
   outside the project?
3. **Windows.** Is "runs, but not protected" good enough for you?
4. **Internet.** The sandbox leaves it open, so package installs work. An agent tricked by a web
   page could then send out files it can read. Would you rather have it closed by default?
5. **Changed instructions.** The app shows you a column's instruction that came from git or an agent
   once, before its first run, because an agent can run any command. Is that right, or a nuisance?
6. **Your own workflow.** Can you write yours with an instruction, pass and fail on each column? If
   not, what is missing?
7. **The order.** Is anything in the wrong stage?
