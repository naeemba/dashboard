# Skills

The Claude Code skills the installed app writes under `~/.claude/skills` at every launch, so an
upgrade reaches every Claude session on the machine with no step of its own. A file is rewritten
only when this build's copy differs (`replaceFileIfChanged`), and a skill that cannot be written
logs one warning line and costs only that skill. A skill of a feature turned off for every project
([features](../features/README.md)) is not written, and the copy an earlier launch wrote is removed,
only while its text is one the app wrote (skills-decision-5); both happen again as the switch turns.
A dev run (`pnpm start`) installs nothing, and neither does a machine with no folder of
Claude's until a Claude session starts there (skills-decision-6).

| Skill | What it does | Where it is documented |
|---|---|---|
| `/create-task` | Files one card on the project's board, on its default branch | [board](../board/README.md#create-task) |
| `/adopt-docs` | Moves a repository's docs into the `docs/<feature>/` pattern and opens one pull request | below |
| `dashboard-browser` | Sends any page read, check or screenshot to the project's browser | [browser](../browser/README.md#the-browser-command) |
| `dashboard-pages` | Tells the manager's agent the page format, where pages live and how to check one | [manager](../manager/README.md#pages) |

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

## No skill starts a card

A worker is started on a card in plain words, never on a skill (skills-decision-7): `workPrompt` in
`ship/work-prompt.ts` ([ship](../ship/README.md)). No other text the app gives an agent names a
skill the app does not install, but for the app's own review.

Each launch removes the `/start-task` and `/work-card` skills an earlier build wrote, and their
folders when nothing else is in them. `/start-task` goes only while its text is the one the app last
wrote (skills-decision-5), so a copy you edited, or put back after it was removed, is left. So is
one from 2.x, which kept no record of what it wrote: delete `~/.claude/skills/start-task` by hand.
`/work-card` is older than that record and is known by its opening lines. A skill of the person's
own by one of those names, or a file beside the app's, is left.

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

- The text of `/adopt-docs`, and the test that it carries this repository's docs rule and index
  preamble: `adopt-docs-skill.ts`, `adopt-docs-skill.test.ts`
- Which skills are installed, the warning lines, and the retired ones removed:
  `install-skills.ts`, `install-skills.test.ts`
- Which skills a session is started without, their feature being off in its project:
  `hidden-skills.ts`
- What a ship tells its agent: `workPrompt` and its paragraphs in `ship/work-prompt.ts`, pinned
  by `work-prompt.test.ts`; `ship-flow.test.ts` pins that a ship asks about the project's path and
  passes its base, `card-brief.test.ts` the brief
- The text of `dashboard-browser`, built from the browser tools, the read limit and the browser
  key it names: `dashboard-browser-skill.ts`; `dashboard-browser-skill.test.ts` fails on a tool
  or parameter name in it the server does not have
- The text of `dashboard-pages`: `dashboard-pages-skill.ts` round `src/main/pages/page-guide.ts`,
  which `dashboard guide pages` prints too; `dashboard-pages-skill.test.ts` fails
  when its example page or a tag it lists does not pass `dashboard page check`
- Where a skill's folder and its SKILL.md are: `skill-folder.ts`
- Run at `ready`, after the window opens, and as a switch turns, in the packaged app only:
  `refresh-skills.ts`

## Scenarios

- Given an installed app, when it launches, then `~/.claude/skills/adopt-docs/SKILL.md`,
  `~/.claude/skills/dashboard-browser/SKILL.md`, `~/.claude/skills/dashboard-pages/SKILL.md`,
  and the three `/create-task` files are written.
- Given a `CLAUDE_CONFIG_DIR` elsewhere and no `~/.claude`, when the app launches, then
  `~/.claude/dashboard/board.js`, the guard its own Claude sessions run, is written.
- Given Claude installed while the app is open, when a worker is started on it, then the guard is
  written before its session starts.
- Given a `work-card` skill an earlier build wrote, or a `start-task` a 3.0 alpha wrote, when the
  app launches, then it and its folder are gone; given one of the person's own by that name, or a
  `start-task` they edited or 2.x wrote, then it is left.
- Given the browser off for every project, when the app launches or the switch turns, then the
  `dashboard-browser` skill it wrote is gone; given one you edited, then it is left.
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
- Given a card shipped with `review.autoLoop` off, when its pull request opens, then the agent waits
  on CI itself; on, it reports the number and ends its turn.
