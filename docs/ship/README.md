# Ship

Moving a card into Ship makes a branch and a worktree for it and starts an
agent in one of the project's panes. The app starts no review of the pull
request: a Review column's instruction does, when it has one
([board](../board/README.md), ship-decision-12). Once the card is finished its worktree is removed.
The worktree list shows every git worktree of a project and removes them. Handing a card to its
agent moves it into Doing with its branch on it, and from then its pull request moves it
(board-decision-6).

## Files

Folders: `src/main/ship/`, `src/shared/ship/`, `src/renderer/ship/`.

- Ship: `ship.ts`, `ship-flow.ts`, `work-prompt.ts`, `card-brief.ts`, `ships-away.ts`,
  `attach-pane.ts`
- A finished card's worktree: `finished-worktree.ts`, `finished-worktree-sweep.ts`;
  the forge, GitHub or GitLab: `src/main/app/forge.ts`
- Worktrees: `worktree-store.ts`, `worktree-keeper.ts`, `worktree-channels.ts`, `git-worktrees.ts`,
  `worktree-scan.ts`, `worktree-sizes.ts`, `worktree-rows.ts`, `worktree-view.ts`,
  `worktree-removal.ts`, `worktrees.css`, `leftover-worktrees.ts`, `leftover-sweep.ts`. The
  manager's scan asks git nothing about a repository with no `.git/worktrees` folder: it has none

Started by the card.ship action (docs/actions), which is what a move into Ship and
`dashboard board ship` call. It starts through the pane pool's
pane.start: with `workers.cap` workers running in its project, or `workers.totalCap` in all, the
ship is queued, and its worktree is made only when it starts (workers-decision-11). The agent itself
is started by pane.dispatch: a Claude screen off Windows, Claude Code in the terminal
on it (workers-decision-8). When the rules name another agent for workers, a card's is that one, in
the sandbox: it gets the same text less what only a pane of the app needs (`agentWorkPrompt`),
installs the packages itself, and takes no `--model`, `--effort` or `--mode` (agents-decision-18).
It is refused for uncommitted changes and a base
that cannot be fetched as any ship is. Every worktree, a ship's or a throwaway's, is
made by worktree.make and removed by worktree.remove; the record naming a card's pane is written by
the keeper's `givePane`, whichever door started the agent. Once the worktree is added, worktree.make
runs the project's frozen install, picked by its lockfile (`pnpm install --frozen-lockfile`,
`npm ci`, and yarn's and bun's `install --frozen-lockfile`), on the PATH the login shell builds
(`src/main/app/shell-path.ts`), which every program main runs gets (`runProgramsOn` in `git.ts`), so
the agent can run the checks straight away. An install that fails, or runs past five minutes (logged
as `stopped after 5 minutes`), is a warning in the log, with ten lines of what the install printed
on stdout and stderr from the first that names an error (pnpm says why on stdout, npm at the top of
stderr above its help); the worktree stays.

The agent is told the work in plain words and no skill (`workPrompt`, skills-decision-7): read the
project's rules and what is in flight, work in small commits with a test, run the checks, push and
open a pull request, or change nothing and say why. In a project on GitLab the prompt says so and
gives the `glab mr create` line (`projectForge`, ship-decision-5). The version policy is the
project's `bumpVersion` in `projects.yaml` read at each ship: leave every version alone unless it
says `true` (projects-decision-1). A Claude is told more: that the worktree and its branch are made;
how to run a server; on GitHub, to open the pull request with `pr create` (command-decision-11); to
say on the card what stops it; and to wait on CI itself.

After a blank line the prompt carries the card's brief, read at the ship
(`card-brief.ts`): the card and each subtask as the `board show` command prints them, then every
other card in progress with a branch and the files that branch changes off
`<remote>/<base branch>` (the local branch, else the remote's; the first 15 named,
the rest counted; a branch not fetched here points at its pull request). The agent reads them
there rather than asking the board and git. A brief past 12,000 characters ends at the last whole
line that fits and names the commands that print the rest, each subtask's `board show`
included: on Windows the prompt rides PowerShell's command line, which stops at 32,767.
After the brief comes the project's preview recipe, `.dashboard/preview.md` read from its checkout
when it has one (`LONG_RUNS` is the background-run rule beside it)
(`previewRecipe` in `../workers/project-brief.ts`, ship-decision-11). Just before it the agent is
told to look at a change to what the app shows by it before opening the pull request, and to leave
what it copied in for the review (`LOOK_BY_RECIPE`). A recipe past 6,000
characters ends at its last whole line that fits and names the file that holds the rest. It is read
as the [worker brief](../workers/README.md) is: the same links are not
followed, and the agent is told of a file that is there and was not read.

The remote is not always origin: it is the one `project set --base
<remote>/<branch>` named (kept as `dashboard.remote` in the project's git config),
else origin when there is one, else the only remote, else the one the local main
(then master) tracks (`chosenRemote`). Never the checked-out branch's upstream,
so trying a branch from another remote does not move the board and the base
there. The base is that remote's `HEAD`, else main, else master (`baseBranch`).
A project whose base is none of those names it with `dashboard project set
<name> --base <branch>`, which sets `<remote>/HEAD`, or `--base
<remote>/<branch>` for a base on another remote. The worktree is cut from
`<remote>/<base>`, and the board's sync, the forge's pull request lookups and
`pr land`'s fast-forward use the same remote.

## Scenarios

- Given a card in Todo, when you move it into Ship, then a branch off origin's base and a worktree
  are made and an agent starts in a free pane, on a Claude screen off Windows.
- Given rules that name OpenCode for workers, when you move a card into Ship, then OpenCode starts
  on it in the card's worktree and its sandbox, and its report reaches main (`ship-flow.test.ts`).
- Given 4 of main's workers running, when you move a card into Ship, then the status bar says
  `queued q7, 1st`, the card waits in Ship with no worktree, and the ship runs, from a fresh base,
  once a worker is done.
- Given a ship, when it is done, then on main's board the card is back in its own row, with a new
  date and any edit made while the ship ran (`board.columns.test.ts`).
- Given a shipped card whose recorded pane has exited, when another pane's agent stands in its
  worktree (one `pane run --in` put there, or opened through a symlink), then shipping it again is
  refused naming that pane, as `pane run --card` and `--in` are: one
  question, `agentAtWorkIn` (`src/main/panes/agent-in-worktree.ts`), compared on real paths and
  worded by `worktreeHeld` in `session-requests.ts` (`ship-flow.test.ts`, `slot-panes.test.ts`).
- Given untracked files in the project's checkout, when you move a card into Ship, then it ships;
  given a changed tracked file there, the status bar names it and the card stays
  (ship-decision-10, `ship-flow.test.ts`).
- Given a project with a lockfile, when a worktree is made for it, then the frozen install its
  lockfile names has run there, and a failed one is logged with the worktree kept (`make.test.ts`).
- Given a card moved into Ship, when its ship makes the branch, then the branch has no commit of its
  own and its card file is origin's, so the merge never moves the card (ship-decision-3;
  `ship-flow.test.ts`).
- Given a project whose `projects.yaml` entry has no `bumpVersion`, when a card ships, then its
  agent's prompt says to leave every version alone, and it does.
- Given a project whose only remote is `gitlab`, when a card ships or `pane run --worktree` runs,
  then the worktree is cut from `gitlab/<base>` rather than refused for having no origin
  (`ship-flow.test.ts`, `make.test.ts`).
- Given a ship whose fetch of the base fails or stalls, when the card moves into Ship, then git is
  stopped after 60 seconds, as a throwaway's fetch is, and the ship stops before any worktree with
  the line naming why, so the project's queue is free for the next ship (`ship-flow.test.ts`).
- Given a pull request of a shipped card, when it opens and its agent stops, then the app starts
  nothing on it, whatever an older `settings.json` or `projects.yaml` says (ship-decision-12,
  `settings.test.ts`, `projects-file.test.ts`, `move.test.ts`).
- Given a card's agent ended its turn paused on its own background work (`pane list` says `paused,
  waiting on 1 background task`), when the sweep ticks, then its worktree is not taken until the
  pause ends or has lasted the 30-minute pause ceiling (`slot-panes.test.ts`,
  `worker-roster.test.ts`, `session-requests-stall.test.ts`).
- Given a `worktrees.json` that does not parse, when the app reads it, then it is moved aside as
  `worktrees.json.broken` (`worktrees.json.2.broken` and on if that name is taken) and the list
  opens empty (`worktree-store.test.ts`).
- Given a worktree with modified files, when you remove it from the list, then the app says so
  instead of git's raw `fatal:`; one whose only changes are to `.dashboard/board/` is removed
  without asking once origin's default branch holds them, its board a stale copy of origin's, and
  otherwise asks again naming the files origin lacks, a failed fetch counting as lacking
  (ship-decision-7, `ship.test.ts`, `remove.test.ts`, `worktree-keeper.test.ts`).
- Given a finished card whose worktree holds a board edit origin's default branch never held, when
  the sweep clears it, then the worktree is kept and the card's line names the files,
  `git restore` and `git clean -f` of `.dashboard/board` there, and the worktree list
  (ship-decision-7, `remove.test.ts`, `board-on-origin.test.ts`).
- Given a card whose pull request merged, when it reaches Done and nothing stands in its worktree,
  then the worktree is removed without a restart; a card moved back to work or cancelled keeps it
  (`finished-worktree-sweep.test.ts`).
- Given a worktree under `<project>.worktrees/`, or the project's `worktrees` folder, that the app
  has no record of and no throwaway marker (a record lost, or a throwaway older than the marker),
  when its branch's pull request merged, nothing past the merged commit is unpushed, nothing in it
  is uncommitted, and no process on the machine stands in it, then the leftover sweep removes it, a
  minute after launch and every half hour after, with the branch kept. A change or commit of
  `.dashboard/board/` alone counts as nothing once origin's default branch holds it after a fetch;
  one origin never held, or a fetch that fails, keeps it (ship-decision-7). Any other answer, or gh
  failing, keeps it; a detached one answers to the workflow agents' rule below
  (`leftover-worktrees.test.ts`).
- Given a leftover worktree that is locked (`git worktree lock`), then the sweep keeps it; given one
  git refuses to remove unforced (submodules), then the sweep does not ask again until the app
  restarts (`leftover-worktrees.test.ts`).
- Given a marked throwaway, then the leftover sweep leaves it to worktree.sweep and its pane
  (`leftover-worktrees.test.ts`).
- Given a workflow agent's worktree under `<project>/.claude/worktrees/wf_*`, when nothing in it is
  uncommitted or untracked, every commit HEAD reaches is on a remote, no process stands in it, and
  neither the folder nor git's index or HEAD for it changed in 24 hours, then the same sweep removes
  it. Anything else keeps it, and so does any other name there, such as a `claude --worktree`
  session's (`leftover-worktrees.test.ts`).

## Known limits

- An unreadable `worktrees.json` stops the launch instead of opening empty
  (errors-decision-2).
