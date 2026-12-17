# Skills

The Claude Code skills the installed app writes under `~/.claude/skills` at every launch, so an
upgrade reaches every Claude session on the machine with no step of its own. A file is rewritten
only when this build's copy differs (`replaceFileIfChanged`), and a skill that cannot be written
logs one warning line and costs only that skill. A dev run (`pnpm start`) installs nothing.

| Skill | What it does | Where it is documented |
|---|---|---|
| `/create-task` | Files one card on the project's board, on its default branch | [board](../board/README.md#create-task) |
| `/adopt-docs` | Moves a repository's docs into the `docs/<feature>/` pattern and opens one pull request | below |
| `/start-task` | Starts any ticket by proving it, planning it and only then building it | below |
| `/work-card` | Works a shipped card start to finish in its worktree and opens its pull request | below |
| `dashboard-browser` | Sends any page read, check or screenshot to the project's browser | [browser](../browser/README.md#the-browser-command) |

The same launch puts the board guard under `~/.claude/dashboard/` and adds its hook to
`~/.claude/settings.json` when it is missing, touching nothing else there
([board](../board/README.md#agents-and-the-board), board-decision-8).

## /adopt-docs

Run inside any repository, `/adopt-docs` reads the code, the existing docs and the merged pull
requests, and writes the pattern this repository uses:

- `docs/<feature>/README.md`: what it is, its files, its scenarios, open questions
- `docs/<feature>/hard-rules.md`: rules whose breaking was seen, with ids `<feature>-rule-N`
- `docs/<feature>/decisions.md`: settled questions with dates and pull requests, ids
  `<feature>-decision-N`
- `docs/<feature>/history.md`: one dated line per merged change, written in the change's commit
  before its pull request opens, so a new line names no pull request number
- `docs/README.md`: the index
- the docs rule near the top of `CLAUDE.md` (created if missing), and each existing rule's id
- `docs/**/history.md merge=union` in `.gitattributes` (created if missing), so two pull requests
  appending to one `history.md` merge locally without a conflict. GitHub ignores the driver and
  still reads them `CONFLICTING`; `pr land` and `pr wait` then push git's clean merge themselves,
  which needs the line in the repository (workflow-decision-2)

It moves existing docs into the right feature without dropping any text, never deletes a doc it
cannot place, and lists those docs (and any source file no feature claims) in the pull request. It
works in a worktree of `origin/<default branch>` on a `docs/adopt-docs` branch, at
`<repository root>/.adopt-docs`, a fixed path every later command names in full and that is excluded
from the starting checkout's `git status`, so the checkout it starts in is left as it was, and
changes only Markdown and that `.gitattributes` line. A repository whose default branch is already
in the pattern (an index of feature folders and the docs rule in `CLAUDE.md`), or that already has a
`docs/adopt-docs` branch from an earlier run, is skipped with no pull request. Started in a
subfolder rather than the repository's top level, it stops, since the worktree would sit outside the
session's working directory and its `cd` into it would not carry over. It never merges
(skills-decision-1).

The skill's text is `ADOPT_DOCS_SKILL`, written from this repository's own `docs/` as the worked
example. A change to the pattern here (the index's wording, the id scheme, the CLAUDE.md rule)
changes that text in the same pull request; `CLAUDE.md` says so beside the docs rule
(skills-decision-2). `adopt-docs-skill.test.ts` fails when the docs rule in `CLAUDE.md` or the
preamble of `docs/README.md` is no longer in that text, word for word (line breaks and indent
aside), and when the `docs/**/history.md` line of `.gitattributes` is not.

## /start-task

`/start-task <ticket>` starts work on a Jira key, a Notion link, a GitHub or GitLab issue, a board
card id or pasted text, in any repository, in a Dashboard pane or not. It fetches the ticket with
whatever the session has (an Atlassian or Notion connector, `gh`, `glab`, `board show`), else asks
for the text; no tracker is required.

Its plan, `TICKET_METHOD` in `ticket-method.ts`, makes each question end in an artifact rather than
an answer: the ticket restated with its comments, subtasks and links; a bug reproduced first, by a
failing test where the repository can test it; the line a bug goes wrong at and, when the history
shows it, the commit that brought it in; every caller and sibling of the faulty function, one fix
where they share a root and a follow-up ticket where they do not; a feature's spec table, each item
with its file and test; the helpers searched for and used; two approaches and why one wins; and a
refactor the change needs as its own first commit. Typed by hand it stops after the plan for the
person's go. In a pane whose prompt names a main to report to it goes on, unless the ticket is
invalid or unclear, and then reports why. The build follows the plan in small commits, and the pull
request's description carries it: what and why, the spec table or the cause, how it was tested.
Commit and pull request style is left to the person's own rules.

It is user-invoked (`disable-model-invocation`), so its description sits in no session's context.
`/work-card` carries the same method from the same constant (skills-decision-4).

## /work-card

What a shipped card's agent is started on: `/work-card <card id> bump-version|keep-version <base
branch> <remote> review-loop|no-review-loop`, then the card's brief ([ship](../ship/README.md)). It
reads the card and its subtasks from the brief (from `board show` when typed by hand with none) and
the project's `CLAUDE.md`, plans it with `/start-task`'s method once the in-flight check is done
(typed by hand, it stops there for the person's go), does the work,
runs the project's checks and opens the pull request: with `glab mr create` when `<remote>`'s host
does not name github (ship-decision-5), where it lists open work with `glab mr list`. Its first look
at the code is a literal `codegraph explore` command run from the project's checkout (whose source
can lag the worktree, so it reads a file before changing it). Before writing code it reads the Doing
and Review cards' branches and files from the brief (with none, it lists them itself, a card's files
from its branch's diff), always lists the open pull requests, since one with no card is in no brief,
and reads the files of a near one or of a card the brief says is not fetched here; when one
covers the same files or area it comments on the card. With a main named in its prompt it then ends
its turn with a report naming the overlap (the cards or pull requests and the files) and waits for
main to answer go on or stop in its pane; with none it goes on. In a project with `docs/<feature>/`
it updates docs by grep, writes the card's `history.md` line in the card's commit, with no pull
request number, and asks a new docs id its number with `docs next-id`, free on `<remote>/<base
branch>` and in the open pull requests' diffs, before writing it, then checks it again right before
pushing (skills-decision-3). The docs rule `/adopt-docs` writes into `CLAUDE.md` says the same.
Screenshots of the project's own app, for a card that changes what it shows, come the way the
project's `CLAUDE.md` or workflow docs name, never from the running app (here
`scripts/performance/screenshot.mjs`). A change to what a person runs or sees updates README.md in
the same pull request. The checks are the ones `CLAUDE.md` names, else the project's test,
type-check and lint scripts; a `check` script that runs them all and prints a summary is run once,
its log read for a failure. Each is registered with the job queue (`job run`), and the worker ends
its turn until the result is typed in (jobs-decision-1). When no type error shows after its edits
and they changed a type, a signature or an import, it registers the type-check alone once, before
the tests, not after each edit (workers-decision-17). Each changed file `pnpm check`'s coverage line
lists gets a test for what it leaves unrun, or a line in the pull request's body saying why not
(workflow-decision-13): workers that left them there handed the review loop the tests to write. Each
new test file is run on its own, then the type-check and lint registered once. It opens the pull
request with `pr create`, never `gh pr create`, which a worker retried by hand after a 502 that had
opened it (command-decision-11). With `review-loop` (settings `review.autoLoop` on) it reports the
pull request's number to main once it opens and ends its turn, without waiting on CI: the review the
app starts waits on CI, and kills a wait the worker left running, with any report promised after it.
The review starts only once the worker's turn ends, so the worker cannot see it start: it leaves
`git status --short` empty, which would otherwise hold the review, and main confirms the start a few
minutes after the report (workers README); workers that ended on "the review loop will pick it up"
left three pull requests unreviewed for five hours. With `no-review-loop` nothing starts a review,
so it waits on CI itself, with `pr wait` in the background at the longest timeout and run again if
stopped there, and reports the verdict. The report is a template of at most five lines (outcome,
pull request, ids taken, caveats, a decision for the user), with the detail on the pull request,
since main reads one from every worker. A dev server, or anything else that can run past two minutes
and is no heavy run, goes in the background with the longest timeout, and a notice that one stopped
at its time limit sends the worker to its output file before a rerun: left at the 30-minute default,
a dev server died mid-session and checks were killed. `dashboard-browser` says the same of a dev
server for a page. The second word is the project's `bumpVersion` in `projects.yaml`
(projects-decision-1): `keep-version`, the default, tells the agent to leave every version alone;
`bump-version` tells it to bump last, from `<remote>/<base branch>` (the fourth and third words: the
remote, and the branch the worktree was cut from), with `npm version --no-git-tag-version`.

It does not repeat what every worker is already told or held to: the board's rules are
`BOARD_INSTRUCTIONS`, appended to every worker's system prompt, and the board guard's hook refuses
the board edits. Nor does it name the package manager: the package-manager guard refuses an install
through one the lockfile does not name (workflow-decision-9). It does say not to quit, kill, restart
or rebuild any running app: the running-app guard refuses only commands aimed at the Dashboard app,
and another project's app is not covered. A skill in `~/.claude/skills/` wins over a
`~/.claude/commands/` file of the same name ([Claude Code
skills](https://code.claude.com/docs/en/skills), "Resolve skills that share a name"), so an older
`~/.claude/commands/work-card.md` is shadowed by the app's copy, not run.

## Rolling /adopt-docs out to every project

The rollout is the manager's, run by hand from the manager session; nothing in the app starts it
(skills-decision-1).
For each project in `~/.dashboard/projects.yaml` other than `dashboard`:

    node "$DASHBOARD_COMMAND" pane start --project <name> '/adopt-docs'

The pane pool runs 4 at a time and queues the rest (workers-decision-11).

Each worker runs `/adopt-docs` in its project and ends on one of three lines: that project's pull
request URL, "already in the docs pattern", or "earlier run: docs/adopt-docs exists". Its hook tells
the manager when it is done; the manager reads that line from each pane, collects one pull request
link per project, and merges none of them.

## Files

Folders: `src/main/skills/`.

- Which skills are installed, and the warning lines: `install-skills.ts`, `install-skills.test.ts`
- The text of `/adopt-docs`, and the test that it carries this repository's docs rule and index
  preamble: `adopt-docs-skill.ts`, `adopt-docs-skill.test.ts`
- The text of `/start-task`: `start-task-skill.ts`; the method and pull request sentence it shares
  with `/work-card`: `ticket-method.ts`; `start-task-skill.test.ts` fails when either skill drops
  the method or its gate's words leave the line a dispatched worker's prompt ends on
- The text of `/work-card` and the words a ship passes it: `work-card-skill.ts`; `ship-flow.test.ts`
  pins that a ship asks about the project's path and passes its base, `card-brief.test.ts` the brief
- The text of `dashboard-browser`, built from the browser tools, the read limit and the browser
  key it names: `dashboard-browser-skill.ts`; `dashboard-browser-skill.test.ts` fails on a tool
  or parameter name in it the server does not have
- Where a skill's folder and its SKILL.md are: `skill-folder.ts`
- Wired in `main.ts` at `ready`, after the window opens, in the packaged app only

## Scenarios

- Given an installed app, when it launches, then `~/.claude/skills/adopt-docs/SKILL.md`,
  `~/.claude/skills/dashboard-browser/SKILL.md`, `~/.claude/skills/start-task/SKILL.md`,
  `~/.claude/skills/work-card/SKILL.md` and the
  three `/create-task` files are written.
- Given a `~/.claude/commands/work-card.md`, when a ship starts `/work-card`, then the app's skill
  runs, not that file.
- Given a launch whose skill files already match this build, when it runs, then no file is
  rewritten.
- Given a build missing the `/create-task` program, when it launches, then `/adopt-docs` is still
  installed and one warning is logged.
- Given a repository whose main checkout is on a branch with uncommitted work, when `/adopt-docs`
  runs there, then the pull request is opened from its own worktree and the checkout is unchanged.
- Given a repository whose default branch is already in the pattern, when `/adopt-docs` runs from a
  checkout on an older branch, then it says "already in the docs pattern" and opens nothing.
- Given a repository with a `docs/adopt-docs` branch, when `/adopt-docs` runs, then it says "earlier
  run: docs/adopt-docs exists" and opens nothing.
- Given a change to the docs rule in `CLAUDE.md` or the preamble of `docs/README.md`, when
  `pnpm test` runs without the same change to `ADOPT_DOCS_SKILL`, then it fails naming the file that
  changed.
- Given a bug ticket that cannot be reproduced, when `/start-task` or `/work-card` plans it, then it
  stops before any fix and says why, with the evidence.
- Given `/start-task` typed by hand, when its plan is written, then it stops for the person's go;
  given it in a worker whose prompt names a main, then it builds and opens the pull request.
- Given `TICKET_METHOD` changed, when either skill is installed, then both carry the change.
