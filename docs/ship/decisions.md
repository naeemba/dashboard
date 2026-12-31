# Ship: decisions

Settled questions. Read the entry before re-litigating it.

## ship-decision-1: The review merges only when told to, and only on green CI

Superseded on 2026-12-31 by ship-decision-12: the app starts no review.

**The review worker lands its pull request only when merging is on: the
project's `autoMerge` in `projects.yaml` when its entry says one, settings
`review.autoMerge` otherwise, off by default. A missing `projects.yaml` follows
the setting, since no entry can be saying false; an unreadable one is off
whatever the setting says. Off, the worker stops once `/pr-loop` and CI are
done, merges nothing, moves nothing, says the ending on the card, and reports
the rounds, the fixes, what is open and the CI state to the project's main. On,
it runs `dashboard pr land`, which notes the head commit before the CI wait,
waits for CI to pass on it, and merges that commit only (`--match-head-commit`),
so a push during the wait is refused rather than merged.** The review used to
merge whenever the loop converged: #290 was landed that way on 2026-11-16 with
nobody's go-ahead, and two commits reached main with no review after them. A
merge cannot be taken back, so the default is the one where a person decides;
the CI wait is there because a fix pushed after the last review round had never
been checked when the old prompt merged it. The decision is `landsPullRequest`
in `projects-file.ts`, the prompt `reviewPrompt` in `review.ts`. (2026-11-16)

The merge went through `pr land` from 2026-11-17. The prompt had spelled the
steps out for the agent to run by hand, so a network error on `gh pr merge`
was a failure: #301 was reported failed though it had merged. The command
tries a network error once more and reads a failed merge call back from the
pull request (#304), and every review with merging on now gets that.

## ship-decision-2: The review waits on CI with one background watch

Superseded on 2026-12-31 by ship-decision-12: the app starts no review.

**`reviewPrompt` asks for `gh pr checks <n> --watch` run in the background, or
`pr land <n>` when merging is on, whose wait is that watch,
which wakes the agent when it exits, and for nothing else during the wait: no
`gh pr view` or `gh pr checks` by hand and no foreground `sleep`. A "no checks
reported" right after a push gets one more background
`sleep 60 && gh pr checks <n> --watch`; still none means the repository runs no CI. The watch asks
for the longest background limit, two hours, and one stopped at that limit is run again, not read as
a failed check.** The 2026-11-16 retro of thirty sessions found 166 hand polls of `gh pr view` and
`gh pr checks` in one new-crm manager session, and `sleep N; gh pr checks` refused six times,
because a foreground `sleep` is blocked. A ci-wait script was the other option and was not taken:
the prompt runs in every project's review worktree, where a script in this repository is not on
disk. A watch that hangs is covered by the worker's pause ceiling (docs/workers/decisions.md).
`/pr-loop` itself lives in the user's dotfiles and is not changed here. (2026-11-16)

## ship-decision-3: A ship writes no board on the branch

Its moves into Ship and Doing are superseded on 2026-12-31 by board-decision-39: a ship leaves the
card in its column. It still writes no board on the branch.

**A ship commits nothing to its branch. The card's column lives on origin's
main and only there: card.move puts it in Ship and publishes before the ship
cuts the branch, the agent's start moves it to Doing, and its pull request
moves it after that (board-decision-6).** Until 2026-11-17 every ship began its
branch with a `board: ship` commit setting the card's file to Ship. The pull
request carried that file, so its merge wrote the card back to Ship on main,
over the Doing or Review the app had moved it to, and a card in Ship is one the
app starts an agent for: #310 got a second agent for work already done, and
#317 and #318 carried the same commit that day. The first-ship and resumed-ship
tests in `ship-flow.test.ts` hold that the branch is left at origin's tip.
(2026-11-17)

## ship-decision-4: The app checks /pr-loop and does not bundle it

Superseded on 2026-12-31 by ship-decision-12: the app starts no review.

**`/pr-loop` stays in naeemba/claude-pr-loop, installed by its own `install.sh`;
the app only checks it. A review start with no `pr-loop.md` in
`~/.claude/commands` is refused with the install line, and a checkout that is
behind origin, a workflow copy that differs from the checkout's, a checkout file
`install.sh` links but `~/.claude` lacks, or a dangling link is a status-bar
notice saying what to run. Only `/pr-loop` is
checked: the `/mr-loop` a GitLab review runs (ship-decision-5) comes from the same
`install.sh`, and one it has not linked is an unlinked file the notice names.** Before 2026-11-17
nothing checked
it: a missing install sent a review worker into a command that did not exist,
and an out-of-date one ran old behaviour silently, most often after a
`git pull` in the checkout, which refreshes the linked commands but not the copied workflow.
Bundling the commands into the app was the other option and was not taken: the repository is used on
its own too, and a second copy would drift from it. The fetch runs at most once a day, read off the
checkout's `FETCH_HEAD`, so relaunching does not reach GitHub each time. `review-loop-install.ts`.
(2026-11-17)

## ship-decision-5: A project is on GitLab when its remote's host does not name github

Its review is superseded on 2026-12-31 by ship-decision-12: the app starts none on either forge.

**The forge is read from the URL of the remote the work goes to (chosenRemote): GitHub when its
host names github, GitLab otherwise. On GitLab the board follows `glab mr list`, read into gh's
shape so a merge request is recorded the way a pull request is; the review runs `/mr-loop`, notes
the head, waits with `glab ci status --wait` and merges with `glab mr merge --sha` on that head;
the agent opens it with `glab mr create`, a line its prompt carries
(`openMergeRequest`).** Before 2026-11-24 every step asked gh, so a card shipped on
insta-experiences (GitLab on `git.arr.lan`) was worked and pushed, then `gh pr create` answered that
no remote points to a GitHub host, and the card sat in Doing with nothing to review.
Matching "gitlab" in the host was the other rule and was not taken: `git.arr.lan` does not say it.
The host alone is read, so a GitLab path such as `acme/github-sync` stays GitLab. A GitHub
Enterprise host without "github" in its name would read as GitLab. `pr wait` and `pr land` stay
gh's. `forge.ts`, `merge-request.ts`. (2026-11-24)

## ship-decision-6: A GitHub review runs pr-loop.js, not /pr-loop

Superseded on 2026-12-31 by ship-decision-12: the app starts no review.

**On GitHub the review prompt calls `~/.claude/workflows/pr-loop.js` with the Workflow tool and does
`/pr-loop`'s closing steps itself: `Review loop finished: <status>`, the ready flag and the wait
or land chained in one background call after it. The opening steps are the app's: the draft flag
before the agent starts and `Review loop started` once it has (`review-mark.ts`, since
2026-12-03). `/pr-loop`'s install `cmp` is the review start's refusal (`reviewLoopMissing`).**
Through `/pr-loop` each of those steps was a turn: on 2026-11-26 twelve review workers ran the
same sequence by hand, about six turns a review past judging the rounds, and seven armed a
ScheduleWakeup nobody asked for. Changing `pr-loop.md` in claude-pr-loop was the other option and
was not taken here: that command is used on its own too, where nothing else marks the pull
request. The cost is a copy of its draft and comment steps in `review-mark.ts`, which has to
follow a change to them there; `review-finished.ts` already reads the finish heading. GitLab's
`/mr-loop` has no such steps and is run as it is. `review.ts`, `review-loop-install.ts`.
(2026-11-26)

## ship-decision-7: A worktree's board files are nothing to keep

Its review swap is superseded on 2026-12-31 by ship-decision-12: only a finished card's worktree
is removed by the app.

**A change or a commit that touches only `.dashboard/board/` does not keep a worktree once
origin's default branch holds it: not from the throwaway sweep (`unfinishedWork`) or the leftover
sweep, after a fetch (`boardNotOnOrigin`). A removal from the list forces git past those files
alone (`workChanges`, `removalChanges`, `unpushedWork`).** Every board write, from a worktree too,
lands on origin's default branch (board-decision-5), so the worktree's copy is stale. Until
2026-11-26 both sweeps counted any change or unpushed commit as work, and five worktrees sat in
dashboard.worktrees/ from 2026-11-16: two on an uncommitted edit of their own card file, two on an
unpushed `board: ship "…"` commit, one a detached HEAD already on origin/main, which now answers to
the agents' rule (a day quiet, nothing unpushed). The rest of `.dashboard/` (notes) still counts.
Held means origin's default branch has, at its tip or anywhere in its history, the worktree's
version of each board file it changed, so a card's Review that origin has since moved to Done
counts. A board write whose sync failed is never lost to a sweep: a version origin never held, or a
fetch that fails, keeps the worktree, and the throwaway sweep's reason names the files. The cost:
such a worktree stays until someone looks. `d` on one in the list asks the same question after
its first confirm. When origin lacks a file, a second confirm names it and removes the worktree
anyway (`removalOf`'s `boardChecked`). It is asked only when uncommitted board files are what git
is forced past, and only about those: an unforced remove of a clean one loses no commit, and a
forced one keeps the branch. A worktree that also holds a work change is asked about both: the
second confirm names the changed files and the board files origin lacks. The check fetches origin
inside the project's queue, so the second question can take up to `FETCH_TIMEOUT` to appear,
and a ship started meanwhile waits behind it. A review's removal, the swap and the clear after a
merge, asks the same: origin lacking a file keeps the worktree, and the card's line names the files
and the way out: once the edit is kept, `git restore .dashboard/board` and `git clean -f
.dashboard/board` in the worktree, an added card file being untracked, then `board review <id>`
for a swap or `d` in the worktree list for a clear, which is asked once a run (since 2026-11-26). A
review removal that work changes refuse anyway is not asked, so the swap's retry every tick does not
fetch origin each time. The `board` command has written nothing to a worktree
since 2026-11-17, so these are card files a script or tool wrote past it, or ones in an older
worktree. A locked worktree, or one a
process stands in, is still kept. `ship.ts`, `board-on-origin.ts`, `finished-work.ts`,
`leftover-worktrees.ts`, `remove.ts`. (2026-11-26)

## ship-decision-8: The review's swap carries untracked files across, and main hears of a long wait

Superseded on 2026-12-31 by ship-decision-12: the app starts no review.

**A review swap whose worktree holds only untracked files moves them into a folder beside it, takes
the worktree away, checks the branch out again and moves them back (`untracked-carry.ts`); a changed
tracked file still stops it, and a start stopped on one that long with its worker idle is told to
the project's main after `DIRTY_WAIT_MS` (5 minutes), once per spell of waiting, naming the
folder and the files (`dirty-wait.ts`).** On the night of 2026-11-28 three pull requests of one
project sat unreviewed for five hours: Next.js 16 writes an untracked AGENTS.md on every dev
server or build, git would not give the worktree up, the sweep retried every tick, and the card's
line, naming only the branch, reached nobody. Carried rather than deleted or ignored: an untracked
file can just as well be a new file the agent forgot to add, and moved across it is still there for
the review to find. Carried rather than only reported: no person or agent has anything to do about a
file a tool regenerates. The board's files stay the removal's question (ship-decision-7). The card's
line names the files now, up to five and a count, so a new line lands when the set changes, not on
each tick. The status is read with `-z`, so a non-ASCII name reaches `rename` as written, and a
move that throws part way puts back what it moved, each on its own; one that will not go back stays
in `<worktree>.untracked-*`, named in the error. The cost: a checkout that throws after the removal
leaves the files there too. A spell ends when the review starts
or fails for another reason, or when the agent is seen working again. `review-flow.ts`,
`untracked-carry.ts`, `dirty-wait.ts`. (2026-11-28)

## ship-decision-9: A pause holds its worktree up to the ceiling, even with its slot given back

**The review sweep counts a worker paused on its own background work as still at work until the
pause has lasted `PAUSE_CEILING_MS` (`pausedAtWork` in `worker-roster.ts`), whatever that work
is.** This answers differently from `holdsSlot` (`pane-pool.ts`) on purpose: a worker paused only
on `pr wait` gives its slot back (workers decisions, "A pause whose only background work is
waiting on CI gives its slot back"), so a queued card need not wait out its CI, but it still
holds its worktree, because the `pr wait` runs in that folder and the worker picks up there
when CI answers. Merging the two predicates, or having this one read `ciWaits`, brings back the
night of 2026-11-28: four times the sweep swapped out a worker mid-gates, once with six fix commits
not yet pushed. Past the ceiling main is told anyway (`stop-notices.ts`), so a pause nothing wakes
does not hold the worktree forever. `worker-roster.ts`, `slot-panes.ts`. (2026-11-28)

## ship-decision-10: An untracked file stops no ship, and a refusal names what does

**A ship, a board sync's fast-forward and `pr land`'s fast-forward of the checkout are stopped
only by a changed tracked file outside `.dashboard/` (`blockingChanges`), and every line about
uncommitted files names them, up to five and a count (`namedFiles` in
`src/shared/ship/named-files.ts`).** At 15:03 on 2026-11-28 five ships in one project were refused
with `2 uncommitted files — commit or stash them first`: two research workers' report and
screenshot folder, untracked in the checkout, where the dispatch text sends research. The ships
waited ten minutes, and main had to run `git status` to find out what the two were. Untracked files
let through rather than research sent to `--worktree`: nothing in a ship can lose or trip on one,
since the worktree is cut from the remote and the checkout is only fast-forwarded, which leaves an
untracked file alone and refuses rather than write over one; the board sync had settled the same
for its own fast-forward. A line telling main where research goes holds only for as long as main
reads it, and an exemption of `docs/research/` alone would still have stopped on the screenshots.
Named rather than counted: the count was kept short for the status bar, and a count is the one
thing nobody can act on. A worktree's removal still counts an untracked file as work
(`workChanges`), since there it is lost. One case is left to git: a commit coming in that adds a
path the checkout holds untracked, which git refuses to write over; all three fast-forwards then
name those files (`fastForwardFailure`) instead of passing on git's lines, the ship's in the app log
as it goes on from the remote. A fourth, a `--from` throwaway's (`worktree/make.ts`), reads its
refusal on one line instead: git has just added that worktree, so it holds no untracked file. Beside
another refusal in the same output, git's own lines are kept, so none is dropped. There is one
`merge --ff-only` of a checkout in `src/main`, `fastForwardWords` in `fast-forward-checkout.ts`, and
a test fails on a second: the ship's own copy had dropped git's output, so a ship left the checkout
behind and nobody learned which file stopped it. A ship and `pr land` both call
`fastForwardCheckout`, so a ship now fast-forwards whichever checkout is on the base branch, as a
land does, without a second fetch; the board sync runs the same words through its own git,
since it puts the remote's board in before the merge, and the old one back only when the merge
fails (board-decision-40). `ship.ts`, `ship-flow.ts`, `board-sync.ts`,
`fast-forward-checkout.ts`. (2026-11-28)

## ship-decision-11: A project's preview recipe is a file, handed to a card's worker and its review

**`.dashboard/preview.md`, when a project has one, is printed after the card's brief in the work
prompt and in the review prompt** (`previewRecipe` in `src/main/workers/project-brief.ts`). The
retro of 2.69.1 and 2.70.0 found ledger-cli-ui's worktrees with no `.env`, database or signed-in
session: three sessions built a stack by hand (docker Postgres, `.env`, `pnpm dev`, a magic-link
sign-in read from the server log, a journal import) in about 200 tool calls and 11 minutes, and 5
of 12 workers shipped a UI change nobody saw in a browser.

- **Prose the person writes, not projects.yaml fields**: copying files, the start command and the
  sign-in are steps an agent follows, and no app code reads them. Files the app should copy in
  every worktree go in `worktreeSetup`, which runs at the worktree's making.
- **In the card's prompts, not every worker's instructions**: `worker-brief.md` reaches every
  worker (workers-decision-24); most never run the app, and a recipe is long.
- **Read from the checkout at each ship and review start**, as the worker brief is, so an edit
  reaches the next one without a commit.
- **The worker's running preview is not kept for the review**: a server left running in the worker's
  pane holds the pane and the review's start (`LONG_RUNS`). The review runs in the same worktree, so
  what the recipe copied in is still there, and the prompt tells the worker, beside the recipe, to
  leave that and anything the recipe says to keep running (`LOOK_BY_RECIPE`).
- **The review is handed `LONG_RUNS` with the recipe**: the worker has it from its prompt, and a
  review that started the recipe's server at the default timeout lost it at 30 minutes, or left it
  running and its pane paused.
- **A recipe has its own limit, 6,000 characters** (`RECIPE_LIMIT`): it is joined after the brief's
  12,000 cut, and on Windows both ride PowerShell's 32,767-character command line.

## ship-decision-12: The app starts no review of its own

**No move, sweep, key or command starts a review: `/pr-loop` and `/mr-loop`, the check of their
install, `board review`, `review.autoLoop`, `review.autoMerge` and the `autoMerge` of
`projects.yaml` are gone. A Review column reviews when it has an instruction, which runs as any
column's does. An older settings file or `projects.yaml` that still has them opens, and they do
nothing. What stays is the sweep that removes a finished card's worktree.** A review was a process
of the app's that every project got whether it wanted it or not, in one person's tools, and a
column's instruction does the same in the project's own words. `finished-worktree-sweep.ts`,
`finished-worktree.ts`, `settings-schema.ts`, `projects-file.ts`. (2026-12-31)
