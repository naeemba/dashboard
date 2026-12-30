# Ship

Moving a card into Ship makes a branch and a worktree for it and starts an
agent in one of the project's panes. When the agent puts a pull request on the
card, a review takes the worktree and runs `/pr-loop` on the pull request, then
merges it on green CI only when merging is on (ship-decision-1). The
worktree list shows every git worktree of a project and removes them.
Handing a card to its agent moves it into Doing with its branch on it, and from
then its pull request moves it (board-decision-6).

## Files

Folders: `src/main/ship/`, `src/shared/ship/`, `src/renderer/ship/`.

- Ship: `ship.ts`, `ship-flow.ts`, `work-prompt.ts`, `card-brief.ts`, `ships-away.ts`,
  `attach-pane.ts`
- Review: `review.ts`, `review-flow.ts`, `review-finished.ts`, `review-restart.ts`,
  `pull-request-ended.ts`, `review-loop-install.ts`;
  the forge, GitHub or GitLab: `src/main/app/forge.ts`
- Worktrees: `worktree-store.ts`, `worktree-keeper.ts`, `worktree-channels.ts`, `git-worktrees.ts`,
  `worktree-scan.ts`, `worktree-sizes.ts`, `worktree-rows.ts`, `worktree-view.ts`,
  `worktree-removal.ts`, `worktrees.css`, `leftover-worktrees.ts`, `leftover-sweep.ts`. The
  manager's scan asks git nothing about a repository with no `.git/worktrees` folder: it has none

Started by the card.ship and card.review actions (docs/actions), which are what a move into Ship or
Review, and `dashboard board ship` and `review`, call. Both start through the pane pool's
pane.start: with `workers.cap` workers running in its project, or `workers.totalCap` in all, the
ship or review is queued, and its worktree is
made, or swapped for the review's, only when it starts (workers-decision-11). The agent itself, and
the review's, is started by pane.dispatch: a Claude screen off Windows, Claude Code in the terminal
on it (workers-decision-8). When the rules name another agent for workers, a card's is that one, in
the sandbox: it gets the same text less what only a pane of the app needs (`agentWorkPrompt`),
installs the packages itself, takes no `--model`, `--effort` or `--mode`, and only you start its
review (agents-decision-18, workers-decision-26). It is refused for uncommitted changes and a base
that cannot be fetched as any ship is. Every worktree, a ship's, a review's or a throwaway's, is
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
say on the card what stops it; and, by settings `review.autoLoop`, read at each ship, either to
report the number and end its turn, since the app's review waits on CI, or to wait on CI itself.

After a blank line the prompt carries the card's brief, read at the ship
(`card-brief.ts`): the card and each subtask as the `board show` command prints them, then every
other card in progress with a branch and the files that branch changes off
`<remote>/<base branch>` (the local branch, else the remote's; the first 15 named,
the rest counted; a branch not fetched here points at its pull request). The agent reads them
there rather than asking the board and git. A brief past 12,000 characters ends at the last whole
line that fits and names the commands that print the rest, each subtask's `board show`
included: on Windows the prompt rides PowerShell's command line, which stops at 32,767.
After the brief comes the project's preview recipe, `.dashboard/preview.md` read from its checkout
when it has one, and the review prompt carries it too with the background-run rule (`LONG_RUNS`)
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

The review agent is started on `reviewPrompt`. Whether it may merge is
`landsPullRequest`, read at each review start: the project's `autoMerge` in
`projects.yaml` when its entry says one, settings `review.autoMerge` (the
settings screen's Merge row under Review, off by default) otherwise or when
there is no file, and off when the file does not read. Off, it runs the loop,
waits for CI, says the ending on the card and reports to the project's main; on,
it lands the pull request with `dashboard pr land` ([command](../command/README.md)),
which merges the head commit whose checks it waited on (ship-decision-1).

On GitHub the prompt runs `~/.claude/workflows/pr-loop.js` straight from the
Workflow tool rather than through `/pr-loop`. That command's opening steps are
the app's (`review-mark.ts`), made after the worktree swap and outside the
project's worktree queue, so a slow GitHub holds no other ship: it marks the
pull request a draft (when it was ready) just before the agent starts, and the
prompt says what it found. A start that then fails marks it ready again, or the
next start would take it for a person's draft; one that works posts `Review
loop started`. The close is the worker's,
after the loop: `Review loop finished: <status>`, the ready mark and the wait or
land, all in one background call. The ready is `pr ready`, which refuses a pull
request that conflicts with its base as it runs, so the worker merges the base
while it is still a draft and runs the close again. Only a pull request the app
found a draft skips the wait or land: a flag gh could not read is read again at
the close, and only a second failed read is treated as ready.
The worker reads the card in that first message too, and
arms no wakeup: the Workflow tool says when the loop ends. GitLab's `/mr-loop`
has no such steps and runs as it is (ship-decision-6).

A review whose agent ends at work (killed for memory, crashed) before its loop
posts `Review loop finished:` is restarted once (`review-restart.ts`, its
notices in `review-notices.ts`), through the pane pool, in the worktree it had:
what the dead agent left uncommitted there is kept. The pull request is asked
how far the loop got since the review started: with the loop's threads on it (a
review on GitHub, a note on the diff on GitLab, posted by the account `gh` or
`glab` is signed in as; a teammate's does not count) the restart's first round
is a re-review (`startAt: "rereview"`), otherwise a review. It goes by the first
start's draft mark, and main hears `restarted after <ending>`. A second death in
the same review, or a restart refused, is told to main and nothing more starts.
A death after the finish comment is any worker's death.

`/pr-loop` is not the app's: it comes from a checkout of
naeemba/claude-pr-loop, whose `install.sh` links its commands into
`~/.claude/commands` and copies its workflow into `~/.claude/workflows`
(ship-decision-4). A review start with no `~/.claude/commands/pr-loop.md` (or one
linking to a checkout that has gone) is refused, on the card too, with the install
line, and so is one whose `~/.claude/workflows/pr-loop.js` is missing or differs
from its checkout's: the review calls that copy by path. At launch and at each
review start the app asks the checkout whether it is current, and says on the
status bar, until dismissed or a later check finds it fixed, what to run when it
is behind origin's default branch (fetched at most once a day), when an installed
workflow differs from the checkout's, when a file `install.sh` links (`commands/`,
`review/`, `scripts/`) has nothing in `~/.claude`, or when a link there points at
a file the checkout no longer has (`review-loop-install.ts`).

The CI wait is one command the agent runs in the background, woken when it exits,
never a poll by hand or a foreground `sleep` (ship-decision-2): `pr wait <n>` with merging off,
`pr land` with it on.

On a project whose remote's host does not name github the review is GitLab's (ship-decision-5,
`forge.ts`): `/mr-loop` on the merge request, `glab ci status --wait` for its pipeline, and with
merging on `glab mr merge <iid> --sha <head> --auto-merge=false` on the head noted before the wait.
Whether its loop already finished is read off the merge request's notes through `glab api`.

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
  worktree (one `pane run --in` put there, or opened through a symlink), then shipping it again or
  starting its review is refused naming that pane, as `pane run --card` and `--in` are: one
  question, `agentAtWorkIn` (`src/main/panes/agent-in-worktree.ts`), compared on real paths and
  worded by `worktreeHeld` in `session-requests.ts`. The review leaves out the card's own pane,
  which it asks only whether its agent is still working (`ship-flow.test.ts`,
  `review-flow.test.ts`, `slot-panes.test.ts`). A review the sweep started writes that refusal on
  the card and tells main once per holding pane, though the words change as that pane goes between
  at work and done, and starts on the tick after the other pane closes.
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
- Given a project whose remote is a GitLab host, when its card's merge request opens, then the
  review runs `/mr-loop` on it and waits and merges through glab, never `pr wait`, `pr land` or gh
  (`review.test.ts`, `review-finished.test.ts`).
- Given an agent set a pull request number, when the review cannot take the worktree yet for its
  uncommitted work changes, then it tries again instead of giving up, and the card's line names the
  files (`review-flow.test.ts`).
- Given a finished worktree whose only changes are untracked files (an AGENTS.md a build wrote),
  when the review starts, then they are moved out, the branch checked out again and they are put
  back, and the review runs (ship-decision-8, `untracked-carry.test.ts`, `review-flow.test.ts`).
- Given a review start stopped on a changed tracked file with its worker idle, when five minutes
  pass, then the project's main is told once, naming the folder and the files (ship-decision-8,
  `dirty-wait.test.ts`, `review-flow.test.ts`).
- Given a review starts, through any door (the sweep's move, `board review`, the key, a queued
  start), then the project's main is told
  `The review of "<title>" started on pull request #12 in pane 0:3.`,
  once: the pane queue leaves a review's start to it when that main queued it, and a review the
  manager or another page's main queued is also told to that main as `q2 started: …`
  (`review-notices.test.ts`, `queue.test.ts`). Both are information only: held for the next notice
  that wakes main, never a turn of their own (chat-decision-19).
- Given a card whose branch an agent in the sandbox worked on and `review.autoLoop` on, when its
  pull request opens and the agent has stopped, then the app starts no review, and tells main and
  the card how the person starts one, as information only (workers-decision-26,
  `review-flow-sandboxed.test.ts`).
- Given a card whose pull request number is of another branch than the card's, when the app would
  start its review, then it is held and says so (asked again when the forge does not answer); a
  start by hand goes on, unless an agent in the sandbox worked on the card
  (`review-flow-sandboxed.test.ts`).
- Given a finished card whose worker ended its turn but is paused on a background task it left
  running, when the sweep looks and a start follows the pause (`review.autoLoop` on, or a start by
  hand waiting on a dirty worktree, and the card not already tried), then main is told once that
  the review is held and on what (`waiting on 1 background task (pnpm dev)`), and `board review` is
  refused naming the pane and the same tasks; with no start to follow, main is told nothing and the
  refusal says to start the review again once the pause ends; any other hold of a start the
  sweep made is told to main once per reason too (`review-notices.test.ts`). A hold that ends by
  itself, an agent at work or paused, is information only (chat-decision-19); a missing `/pr-loop`
  or a failed swap wakes main.
- Given the sweep saw a card's agent stopped, when the review start finds it back at work (it
  stopped for its background agents), then nothing is marked and a later tick starts the review,
  after its pane closes too (#300, #313; `review-flow.test.ts`).
- Given a card's agent ended its turn paused on its own background work (`pane list` says `paused,
  waiting on 1 background task`), when the sweep ticks, then its worktree is not taken until the
  pause ends or has lasted the 30-minute pause ceiling (`slot-panes.test.ts`,
  `worker-roster.test.ts`, `session-requests-stall.test.ts`).
- Given merging is off and a card waits in Review after its loop posted `Review loop finished:` on
  the pull request, when the app restarts, then no second review starts unless the pull request
  carries a commit dated after that comment (its committer date, not when it was pushed). A merge
  of the base that leaves the branch's own diff as it was (line numbers, context lines and where git
  places an added block aside) is not such a commit, nor is keeping both sides where both only
  added lines; a resolution that drops or rewrites a line the branch removed or changed (taking
  the base's side, or keeping both where both edited the same line), or a merge of a branch that
  is not the base, is (`review-finished.ts`, `review-finished.test.ts`, `review-flow.test.ts`).
- Given a review's agent killed for memory after its loop posted threads but no finish comment,
  when it dies, then the review restarts once at re-review on the first start's draft mark and
  main hears `restarted after <ending>`; a second death tells main and starts nothing
  (`review-restart.test.ts`, `review-flow-restart.test.ts`, `review-finished.test.ts`).
- Given a card still in Review whose pull request merged or closed seconds ago, when any door
  starts its review (the sweep, `board review`, the MCP tool, a key), then the forge is asked at
  start time and nothing starts: `review-flow.ts`'s `review` is where every door lands, and a test
  pins the swap behind that check (`pull-request-ended.ts`, `review-flow-ended.test.ts`).
- Given a card's review starting in its pane, when text is sent to that pane from the swap until
  the new agent starts, then it is refused, and the pane takes text again once the start ends,
  started or not (`pane-handovers.ts`, `review-flow-handover.test.ts`).
- Given merging is off (the default), when the review loop and CI finish, then the review merges
  nothing, the card stays in Review with the ending in a comment on it, and the project's main hears
  the rounds, the fixes, what is open, the CI state, and whether a round changed what the card
  asked for or its design. The fixes come from each fix round's `findings` lines in the loop's
  result, or from `git show --stat` on its `commitShas` when a result has none (`review.ts`).
- Given settings `review.autoMerge` is on but the project's entry says `autoMerge: false`, when its
  card is reviewed, then nothing is merged; the entry wins either way, and a folder the file does
  not list follows the setting.
- Given merging is on and a fix was pushed after the last review round, when the loop ends, then the
  review runs `pr land`, which waits for CI on that commit and merges it with `--match-head-commit`;
  a failed check stops it with a comment on the card.
- Given merging is on and a round of the loop changed what the card asked for or its design, when
  the loop ends, then the review, having read the card, lands nothing, names the change on the card
  and to the project's main, and main asks the user (#339).
- Given merging is on and `gh pr merge` loses its answer to a network error after the merge went
  through, when `pr land` reads the pull request back, then the review reports it merged, not failed
  (#301).
- Given merging is on and the network drops while `pr land` waits on the checks, when it exits
  printing `nothing is merged, run it again`, then the review runs it once more instead of stopping.
- Given merging is on, when `pr land` exits printing `merged <n> at <sha>`, then the review takes
  that line as the merge and runs no `gh pr view` to confirm it.
- Given the review merged the pull request, when the app next asks gh about the card, then the app
  moves it to Done on origin's main and on screen; the review pane moves no card (board-decision-7).
- Given no `~/.claude/commands/pr-loop.md`, when a review would start, then it is refused with
  `git clone … && ./install.sh`, the line is on the card, and the worktree is left as it was
  (`review-flow.test.ts`).
- Given the claude-pr-loop checkout was pulled but `install.sh` not rerun, when the app starts or a
  review starts, then the status bar says the installed workflow differs and to run `./install.sh`
  in the checkout, and the review start is refused with that line (`review-loop-install.test.ts`).
- Given a GitHub review, when its pane is about to start, then the app marks the draft flag and
  posts the start comment once it starts, without waiting for it, or undoes the mark if the start
  fails, outside the worktree queue (`review-mark.test.ts`); the
  Workflow call and the card read go in one message, and the finish comment, the ready flag and
  the CI wait or land in one background call (`review.test.ts`).
- Given a `worktrees.json` that does not parse, when the app reads it, then it is moved aside as
  `worktrees.json.broken` (`worktrees.json.2.broken` and on if that name is taken) and the list
  opens empty (`worktree-store.test.ts`).
- Given a worktree with modified files, when you remove it from the list, then the app says so
  instead of git's raw `fatal:`; one whose only changes are to `.dashboard/board/` is removed
  without asking once origin's default branch holds them, its board a stale copy of origin's, and
  otherwise asks again naming the files origin lacks, a failed fetch counting as lacking
  (ship-decision-7, `ship.test.ts`, `remove.test.ts`, `worktree-keeper.test.ts`).
- Given a reviewed card whose worktree holds a board edit origin's default branch never held, when
  the review swaps or clears it, then the worktree is kept and the card's line names the files,
  `git restore` and `git clean -f` of `.dashboard/board` there, and `board review <id>` for a swap
  or the worktree list for a clear (ship-decision-7, `remove.test.ts`, `board-on-origin.test.ts`,
  `review-flow.test.ts`).
- Given a card whose review the sweep started, when the card reaches Done in the same run, then its
  worktree is removed without a restart (`review-flow-clearing.test.ts`).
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
