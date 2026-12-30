# Skills: decisions

Settled questions. Read the entry before re-litigating it.

## skills-decision-1: The rollout is run by hand, and nothing merges

`/adopt-docs` is rolled out to the other projects by the manager session, by hand, one worker pane
per project; nothing in the app starts it. Each run opens one pull request and never merges it: the
manager collects the links and merges none of them, so every project's new docs are read by a
person before they land. (2026-11-06, #225)

## skills-decision-2: The skill's text follows this repository's docs

`ADOPT_DOCS_SKILL` copies the index preamble from `docs/README.md` and the docs rule from
`CLAUDE.md` word for word, so this repository is the worked example every other project is moved
towards. A change to either, or to the id scheme, changes the skill's text in the same pull request;
`CLAUDE.md` carries that rule beside the docs rule, where someone rewording it will see it.
(2026-11-06, #225)

## skills-decision-3: A worker numbers a docs id before its commit, from main and open pull requests

Parallel pull requests that each took the next docs id when they wrote it collided four times in
one week. Main reserving a range per card would hold only if main started every card, and a card
shipped from the board reaches main only when its worker reports. So `/work-card` first wrote a
placeholder and numbered it after merging `origin/<base branch>` (2026-11-24). This repository's
commit check refuses a `-next` id, so one session had six commits refused, and the merge still
missed the open pull requests: one took `workers-decision-12` while another guessed it. Now it
numbers the id before the commit that adds it, from the ids on `origin/<base branch>` and those the
open pull requests' diffs add (200 at most, 100 on GitLab with `glab mr`), checks again right
before pushing, after the checks have run, so one opened meanwhile is seen, and names it in its
report; a later conflict on the id is the same step again. (2026-11-28)

Since skills-decision-7 (2026-12-30) no prompt asks for the second look before the push: the docs
rule in `CLAUDE.md` asks only for the id before writing it. Two pull requests open at once can take
one id; the markdown check fails on the pair once both are in one tree, and the later to merge moves
its own to the next one free.

## skills-decision-4: One /start-task for every ticket, worker facts in the app's prompt

Replaced by skills-decision-7 on 2026-12-30.

`/start-task <ticket>` is the one skill that starts a task, typed by a person for any ticket and
started by the app on a shipped card's id. Until 2026-12-18 a shipped card ran a second skill,
`/work-card`, that took its analysis from `/start-task`'s through a shared constant. The method
stayed in step, and the rest drifted anyway: finding the code, the in-flight check, the build,
commits, checks, the pull request and the report were two copies, and the sentence opening a pull
request already had to be pulled out into a shared constant of its own before review was over.

What only a dispatched worker needs is written into its prompt by the app (`workPrompt`), not
branched on in the skill: the worktree and branch already made, the base and its remote, whether the
project bumps its version and how, whether a review starts on the pull request, the card's brief and
the cards in flight, the card comment and the report line. The app knows each answer when it ships,
so the prompt carries the one that applies as plain words, where `/work-card` carried `$1` to `$4`
and a paragraph for each value, half of them never read. The skill keeps the rest, which a hand run
needs too, and keys one line on the prompt where a hand run takes the other answer: no base named
(the remote's default branch), no review named (it waits on CI itself), no main named (it stops
after the plan for the person's go).

Each plan step ends in an artifact (a failing test, a line and, when the history shows it, the
commit that brought it in, a spec table, two approaches and why one wins) because a question like
"is this the cleanest approach" is answered yes every time. The gate reads only the prompt's last
line, the report line every dispatched worker is handed; the prompt is the skill's last text, so the
same words inside a ticket are never read as a main. `/start-task` is user-invoked, so its
description costs no session context. Each launch removes the `/work-card` an earlier build wrote,
and only that. (2026-12-18)

## skills-decision-5: A skill is removed only while its text is one the app wrote

2026-12-25. A skill of a feature turned off stayed on disk from an earlier launch, so every agent
went on reading about it. The app removes its file, but the folder is the person's and they may have
edited the copy there, or have a skill of their own under the name.

So each skill written has its text's hash kept in userData's `skills-written.json`, and a file goes
only when its text is this build's or has that hash. A marker line in the skill was turned down: an
edited copy still carries it. A copy older than the record, with the feature off before this build
ever launched with it on, is left.

The folder serves every session on the machine, so the file stays while the feature is on for any
project. A session in a project it is off for is started with `skillOverrides` setting that skill to
`off`; one started outside the app reads it still.

## skills-decision-6: Nothing is written to `~/.claude` on a machine without Claude

2026-12-26. With no Claude on the machine every launch made `~/.claude`, with five skills, the board
guard and a `settings.json` that runs it. The app has to work without Claude and leave no trace of
it, so skills and guard wait for a folder of Claude's, which Claude makes as it runs or signs in, or
for a session of it to start.

A look for a `claude` program was turned down: the app brings its own, and one installed but never
run reads no skill yet. Who installs Claude and picks it on the welcome screen or in the settings'
Agent row gets the skills with that choice, anybody else as the app starts a Claude session or at
the next launch. A session's start does not look for the folder: its hooks run
`~/.claude/dashboard/board.js`, and with that missing Claude Code lets every call through.

The folder is `~/.claude` or the one `CLAUDE_CONFIG_DIR` names. With the second the files still go
to `~/.claude`, where the guard is run from, though a Claude with its folder elsewhere does not read
the skills there.

One limit. A folder an earlier build made on a machine with no Claude counts as Claude's, and goes
on being refreshed: delete it to be rid of it.

## skills-decision-7: The app says the work in plain words and names no skill

2026-12-30. A shipped card ran on `/start-task` and a conflict on `/pr-conflicts`: the first is one
person's way of working, the second a command of theirs the app does not install, and neither means
anything to an agent that is not Claude. So `/start-task` left the app, and what a worker or an
agent on a conflicting branch is told is the work itself. How to work comes from the project's own
rules, and an instruction the person wrote is passed on as written, skill names included.

The app's own review still runs `/pr-loop` and `/mr-loop`; that goes with the review
(`docs/board/column-workflows-spec.md`).
