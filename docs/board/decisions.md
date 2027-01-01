# Board: decisions

Settled questions. Read the entry before re-litigating it.

## board-decision-1: One file per card

**The board is `.dashboard/board/`: `columns.json` lists the columns in order,
and `cards/<id>.json` holds one card with its `column` and its `order`.** A card's file is
named and kept as board-decision-11 says; `cards/<id>.json` is read forever.
`board.json` was in 82 of 115 conflicted merges (`docs/review/2026-11-01.md`
W1): every card branch rewrote the one file, so two branches each moving their
own card conflicted on it. Now adding a card adds a file and moving one rewrites
that card's file, so two branches adding different cards, or moving different
cards, merge with nobody asked. `board-files.test.ts` proves both with real git
merges.

**Card order is an `order` number on the card, not an index file.** An index
listing every card's place would change on every move, and two moves would
conflict on it the way `board.json` did. A move gives only the moved card a new
number, between its new neighbours; every card already in order keeps its own
(`card-order.ts` keeps the longest such run). Ties — two branches both adding at
the top — read back by id, the same on every machine. When a gap runs out (about
fifty inserts into one spot) or a card goes between two tied ones, the column is
renumbered 0, 1, 2…, which rewrites its cards once. **Column order is
`columns.json`**, which changes only when a column is added, renamed or moved;
an empty column survives because it is listed there.

**`board.json` is read forever and written never.** Every project the app has
opened keeps one until its board is next written. That write puts every card in
its own file first and removes `board.json` last, so a write that stops half
way leaves both, and a read of both is the folder plus any card only
`board.json` has, at the bottom of its column: no card is lost. The same rule
covers a branch still editing `board.json` merged into one that has moved on.
Committing a board uses `BOARD_PATHSPECS` with `git add -A`, so the move, the
old file's removal included, is one commit.

**What the move costs, once per project:** two branches that each make the
first write of the same `board.json`, in parallel, both add every card file;
the merge is clean for every card neither changed and an add/add conflict on a
card both changed. Moving main first — the app's own write of the board on
screen — is what avoids it. A branch cut before main moved that still edits
`board.json` meets main's removal of it as a modify/delete conflict, once.
Neither answer keeps the branch's edits to a card main already has: the read
takes the folder's copy of any card both hold, and the next write removes
`board.json` with those edits in it. Keeping the branch's `board.json` keeps
only the cards new on the branch; dropping it (`git rm .dashboard/board.json`)
keeps none of them. Either way, redo the branch's moves with the `board`
command — a card the branch moved to Review in `board.json` reads back in
whatever column main's folder has it.

## board-decision-2: A move into Ship ships whatever made it

Superseded on 2026-12-31 by board-decision-39: Ship starts nothing for its name.

**Replaces the rule that a move into Ship had to come from a gesture**, which
lived in `landsInShip` in `board.ts`: only Shift+Right or a drop shipped, never
a move to the left and never `board move <id> Ship`, so a key that sent a card
straight to a column could not start a worktree by mistake. That made the
command a second, silent set of rules: an agent or a person typing
`dashboard board move <id> Ship` wrote the card into Ship and nothing shipped, with nothing saying
why. A command is as deliberate as a keystroke, so now a move into Ship from the command, a drop
from either side or Shift+Right goes through card.move and ships (actions-decision-1); so does a
move into Review, which starts the review loop, and so does Shift+Left. What it costs: walking a
card from Doing back to Todo ships it at the Ship step, and a card walked rightward through Review
starts its loop at that step. A card whose agent still works is refused, as a second ship always
was. A finished card cannot be walked back from Done by key at all (board-decision-3).

## board-decision-3: A card in Done moves only by dragging it

Done here is any column of the type `finished` (board-decision-21).

**Shift with an arrow on a card in Done is refused with an error naming the
card; a drag still moves it.** A finished card is merged, so a keystroke on it
is more likely the highlight on the wrong card than a decision, and under
board-decision-2 walking it left would start a review at Review and ship it
again at Ship. Picking the card up with the mouse is deliberate enough to
allow. `keyboardMoveRefusal` in `done-lock.ts` decides it, with its test. The
command (`dashboard board move`) is not a keystroke on a highlight and is not
refused.

## board-decision-4: A card that will not be done is cancelled, not deleted

Cancelled here is the first column of the type `cancelled` (board-decision-21).

**`d` moves a card into Cancelled, the last column, and deletes only a card
already there.** Deleting threw away the card's notes, trail and the record that
the idea was had and turned down; the user would rather keep it. Cancelling
asks nothing, because it is a move undo takes back; the delete in Cancelled
keeps the confirm. `deleteKeyOutcome` in `card-delete.ts` decides it, with its
test. Only the card moves: its subtasks keep their columns, as on any move.

**A card leaves Cancelled like any column, by key or drag, unlike Done's lock
(board-decision-3).** Done's lock stops a stray Shift+Left on a merged card from
starting a review and a ship again. A cancelled card was never merged, and
taking one back up is a decision as ordinary as moving a card out of Backlog:
Shift+Left from Cancelled lands in Done, and walking on past Review and Ship
starts them, as board-decision-2 says of any card.

**`d` on a card in Done deletes it after the confirm, rather than cancelling
it.** Moving a merged card to Cancelled by key is the stray keystroke
board-decision-3 stops; a card a stray `d` cancelled would also drop out of the
release notes' What's new. Refusing `d` there instead left no key that removes a
Done card, a duplicate say, and every action must be reachable by key
(conventions-rule-1). The confirm catches a stray `d`, so nothing moves or goes
unasked. Drag a Done card to Cancelled to keep it as cancelled.

**A cancelled card does not wait for review, wherever Cancelled sits.**
`needsWorktree` answers false for it by its type, so a board that already had a
Cancelled column in front of Review does not pull the card back into Review. The
sweep leaves a cancelled card's worktree alone, unlike a Done card's: the card
may be taken back up, and the worktree dialog removes it when it will not.

**Finished is decided by type, not position (board-decision-21).**
`isFinishedColumn` counts the columns of the types `finished` and `cancelled`;
the subtask bar used to count the last column. With two such columns, last no
longer says finished. The bar, the manager's counts and its stalled panes all
share this one rule.

## board-decision-9: A card's pull request glyph is read with its column and held in memory

**The glyph (checks running, failed, approved, mergeable, merged) comes from the
same `gh pr list` card.follow asks, with three more fields, and is never written
on the card.** A second lookup would be a second `gh` call per card per check.
Written on the card, a glyph that changes as each check finishes would be a
commit pushed to origin every minute a pull request is building. In memory, a
restart shows nothing until the next check, a minute at most; merged is the one
read from the card, from the merge line board-decision-6 writes, since a merged
card is never asked about again.

**One glyph, in this order: merged, a failed check, a running one, approved,
mergeable.** A failed check is what needs you first, and approved over
mergeable because an approval is news and mergeable alone is not. An open pull
request that is conflicting or waiting on a review shows none.

**Checked every minute, not two.** The glyph is worth reading only if it is near
the truth; the column's moves come sooner too, for one `gh` call per card in
flight per minute.

## board-decision-6: A card's column follows its pull request, and the app says so

Which columns these are is superseded on 2026-12-31 by board-decision-39: the settings say it, no
name.

**The app moves a shipped card: into Doing when its agent starts, into Review
when its pull request opens, into Done when it merges, back to Doing when it
closes unmerged; and writes one line on the card for each.** Before, agents were
told when to move a card, by two instructions that disagreed: the global one said
Done once the pull request was ready, board-rule-2 said Review, then Done after
the merge. Agents moved cards to Done on main before the merge, and kamandsystem
#19 then failed to merge while main said Done. Now no instruction has to say it.
This supersedes board-rule-2's ordering: the rule (Review while open, Done after
the merge) stands, and the app keeps it. Folds in card b0234b28's lookup (the
number found from the branch through `gh`); its glyph of check and review state
is board-decision-9.

**Each state moves the card when it differs from the last line about that pull
request, and the line on the card is the record of that.** A reopen counts as a
new open: a pull request closed and reopened was left in Doing with nothing to
send it back. Following the state every tick would undo a
person: a card dragged back to Doing for a fix while its pull request stays open
would jump to Review two minutes later. The one exception is Done with a pull
request open, which is moved back every time, since that card is the bug above.

**Asked when a worker reports, when the board is shown, and every two minutes
(every minute since board-decision-9);
never twice in 30 seconds.** Showing the board re-reads it after each write, the
app's own included, and asking `gh` on each read would be a call per card per
keystroke. A Done card is asked about for a day after it last changed, enough to
catch an early Done and few enough that the first run does not ask about every
card ever finished. What it costs: one `gh` call per card in flight per check,
and a merged pull request reaches Done up to a minute after the merge when
nobody reports and nobody looks.

**A report asks as main receives it, from main's prompt hook, not when main's
turn ends.** Until 2026-11-30 a report that started main's turn was heard on that
turn's `result`, so a `pr land` main ran on it was caught at once; a report main
read mid-turn was never heard. Now every report is heard, but before main acts
on it: main lands the pull request seconds later, the 30 seconds swallow any
other ask, and the card reaches Done on the next minute's timer or when the
board is shown.

**`gh` failing is silence, not a state.** Missing, logged out or offline, nothing
moves and nothing is written, and the log says so once per project until a check
goes through. A card with no branch is never asked about.

## board-decision-5: The board command keeps a git-tracked board in step with origin itself

**Every write to a board git tracks lands on origin's default branch, from the
screen or the command, from the project or a worktree, and the project's
checkout is fast-forwarded to it when nothing but the board is in the way.**
"Origin" here is the project's own remote, which is origin when there is one,
else the only remote, else the one the local main tracks (`chosenRemote`): a
GitLab project kept on a remote called `gitlab` has its board there. Since
`project set --base <remote>/<branch>`, the remote it named comes first.
Before, nothing did: the global instructions had agents push board commits from
temporary worktrees, nothing ever brought the project's checkout up, and a later
`board move` there wrote cards from a copy 19-32 commits old. On kamandsystem,
2026-11-09, that put cards 6f33a3ad, 8564d0c6 and aebb87c7 back without their
Done, branch, pull request and comments, and once (78442317) the stale copy was
the truer one: Review with a merge-refused comment while origin said Done for a
pull request still open.

**What goes up is origin's board with the edit replayed onto it, never a copy
written whole.** The checkout's uncommitted board is replayed as the difference
from the board it last published, or from its HEAD when there is none, so a
stale card it never touched stays as origin has it. Where
both sides changed one card, the newer `updatedAt` wins each field and the
trails are unioned (`rebaseBoardChange`, which the screen's save shares). The
union is what makes a replay safe to repeat: counting comments from the base
instead would add a pushed comment again every sync until the checkout caught up.

**A checkout that cannot be moved remembers what it published.** Its HEAD stays
old for as long as a code file is changed there. Measured from HEAD alone, as
every sync was until 2026-12-30, a card moved to Review and back to Doing read as
never moved, and origin kept Review; and a card moved once here and then on by a
worker went back to this checkout's column when somebody commented on it here.
The published board is kept in git's own folder for the checkout, for as long as
the board at HEAD is the one it was published from.

**A card git put back is not a move.** After `git stash` or `git checkout .` a card
is as HEAD has it, to the date, and measuring from the published board would undo
on origin every move and deletion made here since and delete the cards added.
Nothing is replayed of such a card. So a person's change has a new date every
time, an undo and a card coming home from Ship included. The cost is where main
refuses pushes: the board stays in the checkout there, so every finished ship
leaves its card's file modified, and a `git pull` that changes that card is
refused.

A column has no date. One that is as HEAD has it, its settings included, is taken
for git's doing, so a column added here is not taken off origin by a stash. The
same reading makes four things a person does stay as they were on origin while
the checkout cannot be moved: a card or a column added and then taken off again,
a column's settings changed and put back, and a column taken off and then put
back. The first two leave one too many, the smaller loss. The last leaves one too
few: origin stays without the column, and once the checkout can be moved it goes
from there too, until it is added again.
The order of the cards in a column has no date either and is left as it is: a
stash puts the old order back on origin too, and no card is lost by it.

**A card edited before the sync after a stash goes back on origin.** Move a card
to Review, `git stash`, then comment on it on the screen: it is in Todo again on
origin, and a card deleted here and commented on after the stash is back. The
comment gave it a new date, so it reads as one moved back by hand. Only the cards
edited in that gap are hit, and the board shows them where the stash put them. A
sync when the watcher sees git's change would close the gap and is not done: git
takes a file away before it writes the old one back, and a sync that read the
board in between would delete that card on origin.

**The commit is made with a scratch index and work tree of origin's tip, not a
`git worktree`.** It is the temporary worktree the card asked for in every way
that matters (only the board's files, the checkout untouched) without a full
checkout per write, and a program killed half way leaves a folder in the temp
folder rather than a worktree record that blocks the next `git worktree add`.

**The screen does not wait.** A sync is a fetch and a push, seconds on a slow
network, and the board answers every keystroke; the write is on disk first and
syncs behind it. Nor does the app stand still while the checkout is brought up
(board-decision-40).

**A change the command cannot get onto origin is refused in a worktree, not
written there.** The fallback that writes the board in place is safe in the
project's checkout, whose next sync replays the uncommitted edit. In a worktree
the card file is the branch's: it is committed with the work and merged onto
main with whatever column it had that day. On 2026-11-17, 2 of about 8 board
writes from one checkout failed with `cannot fetch origin/main`
(`Connection closed by <host> port 22`) and went through when run again, so the fallback is hit, not
hypothetical. A fetch or push whose connection dropped, and a push stopped on its timeout, is now
tried again a second later, three tries in all, before anything falls back. A failure that would
fail the same way again (no such repository, a refused key, an unknown host, a fetch that ran out of
time) is not, or a `board` command offline would take seconds more for nothing. Keeping a fallback
write out of the branch's commits instead (`skip-worktree`, a path the commit leaves out) was not
taken: the agent would read back a move origin never got, and the refusal says to run it again when
the connection dropped, which the retries above say usually works. A push whose connection dropped
or that ran out of time after origin took it is not pushed twice: each try looks on origin for every
commit an earlier try pushed and stops at one it finds, so a `comment` or an `add` is not made a
second time. Every one, not only the last: a push stopped on its timeout can move the ref after the
next try fetched. When the last try's push drops or runs out of time, nothing is left to look, so
the refusal says the push may have landed and to check the card before running it again, not to run
it again.
A throwaway worktree's base fetch does try a refused key again, for its own reason
(workers-decision-10).

**What it costs.** A commit on main per save. A fetch per `board` command, reads
included, about a second. A repository whose main refuses pushes keeps its
board in the checkout, uncommitted, with a warning, and refuses every board
change made from one of its worktrees; before this the review
landed Done through the branch, and now the app's move into Done lands in the checkout only. A ship
used to commit its Ship move on the new branch as well; it no longer writes the
branch's board at all (ship-decision-3).

## board-decision-7: A card with a pull request open sits in Review, and the app keeps it there

Which columns these are is superseded on 2026-12-31 by board-decision-39: the settings say it, no
name.

**A card with a pull request open sits in `Review`, not `Done`, and the app
puts it there** (board-decision-6). A column on `main` says what has been
merged; `Review` is the exception — a pull request open and nothing has checked
it. Otherwise the board says a feature is finished and checked while nobody has
looked at it, and `Review` sits empty in front of the person whose job it is to
look. This was board-rule-2, a line in `CLAUDE.md` that beat a global
instruction to move a card to Done once its pull request was ready; since the
app moves the card from the pull request's state, neither instruction is
anyone's to remember, and both are gone (board-decision-8). What follows is why
the order matters.

**The move into `Done` comes after the merge, and is the app's.** The review
pane merges and moves nothing. card.follow moves the card into Done once gh says
merged, and its write goes to origin's main through the same `syncBoard` the
`board` command uses (board-decision-5). A card moved to Done before the merge
is main saying Done for a pull request that may still be refused: kamandsystem
#19 sat in Done unmerged exactly like that.

Until 2026-11-16 the review prompt ended with `board move <card> Done` after the
merge, while the system prompt every session gets (`BOARD_INSTRUCTIONS`) told it
never to move a branch card. The follow already did the move, so the prompt's
was a second writer and a contradiction, and it went.

What this replaced: the move went on the branch first, so the merge would carry
it into main, then the app's board was moved after. A branch-only Done was the
only way to get Done onto main when nothing but a merge wrote main, and the
order mattered: moved after the merge, main went on committing `Review` for a
feature that shipped weeks ago, while the only copy saying `Done` was an
uncommitted change in one person's checkout. With the command writing main,
the branch's board carries nothing about the card, and the order is merge, then
move. `reviewPrompt` in `review.ts` asks for no move, only the merge when merging is
on (ship-decision-1), and
`review.test.ts` pins that it names no move.

## board-decision-8: The board is kept by a hook and the app's own instructions, not CLAUDE.md

**An agent cannot hand-edit the board: a PreToolUse hook refuses an Edit, Write
or NotebookEdit of a file under `.dashboard/board/` (or the older
`.dashboard/board.json`), and a shell command that writes one (a redirect, `tee`,
`sed -i`, an `mv` or `cp` over it, read by `shellWrites` in `hook-answer.ts`,
workflow-decision-16), with a message naming the board command.** Before, a line in the
global `CLAUDE.md` said to use the command and never edit the JSON; an agent
that forgot wrote a card missing a field, and the app repaired it silently on
the next read (board-rule-1). A hook holds whatever the agent read. A board
file read, or put back from git (`git checkout origin/main -- .dashboard/`, how
a conflict on the board is resolved), goes through. A script or an editor in a
pane still does: matching those means running them, and the guard is a guard
rail, not a sandbox.

**One decision, one command, three doors.** `board-guard.ts` decides from the
tool's name and input, with the test, and every door runs the same
`node "$HOME/.claude/dashboard/board.js" guard`: a terminal worker from its `--settings`, a Claude
screen (main's and a worker's, hosted or not) from the session's settings, and any other Claude from
`~/.claude/settings.json`. One string, so a session that has it from two of those runs it once:
Claude Code drops identical commands. A command hook rather than an SDK callback because a hosted
screen's hooks are told to the app, never asked, so a callback could not refuse anything there. It
names the board command as `$DASHBOARD_BOARD` inside a pane the app opened and as its own path
outside one. What it costs: a node start per Edit, Write and shell command, and a dev run's sessions
use the copy the installed app last put there.

**A Claude the app did not start gets it from `~/.claude/settings.json`.** At
each launch, once there is a Claude (skills-decision-6), the installed app copies its board
program to `~/.claude/dashboard/board.js` and adds one PreToolUse entry running
`node "$HOME/.claude/dashboard/board.js" guard`, only when no entry already runs that command.
Nothing else in the file is rewritten: every other key and hook stays as it was, the file keeps its
mode, a linked `settings.json` stays a link and the entry lands in the file it points at, and a file
that is not JSON, or whose hooks are not the shape Claude Code reads, is refused with one warning in
the log and left alone. `$HOME` rather than an absolute path, so a settings file shared between
machines through a dotfiles repo needs one entry, not one per machine. What it costs: removing the
entry by hand is undone at the next launch or Claude session; keep it out by keeping the app from
launching, or delete the hook's command file, which turns the entry into a non-blocking error.

**What an agent has to know is in the instructions the app gives it.**
`BOARD_INSTRUCTIONS` in `dispatch.ts` is appended to the system prompt of main
and of every worker, terminal or screen, resumed or not: the command exists and
prints its usage, a hand edit is refused, `board comment` records a finding
where `board set --notes` would replace the description, and the app moves a
card with a branch from its pull request, so an agent moves none and records no
pull request. The global `CLAUDE.md` section that said all this, and this
repo's board-rule-2, are deleted.

**The seeded `.dashboard/CLAUDE.md` names the command and stops.** It used to
spell out the card file field by field and quote the command's usage, which was
for an agent editing cards by hand; the guard now refuses that edit, so an agent
that read the format, edited a card and was refused lost a turn. It says what
the folder holds and to run `node "$DASHBOARD_BOARD"`, whose usage is the one
copy of the rest (`board-usage.ts`). What it costs: a person reading a card
file finds its fields described nowhere but the code (`board.ts`).

**The app rewrites both seeded files whenever they are older than its text.**
They were written once, when missing, so an edited copy stayed edited; that also
kept every older text, and 23 projects went on telling an agent to edit
board.json directly, an edit the guard refuses, so the agent lost a turn on
every board. Each file's first line now carries `SEEDED_DOCS_VERSION`, and each
board read writes `.dashboard/CLAUDE.md` and `.dashboard/README.md` again when
either is missing or carries a lower version or none, so a project with the old
text gets the new one the next time its board is read. Rewriting any text that
was not this build's own, as this first did, had two builds with different texts
push their own over each other on origin at every board write: merge a new text
while the installed app is still the old build, and its next card move put the
old text back on main. A version only ever goes up, so a build older than the
file leaves it alone, and so does every build for an edit to a file of its own
version. In a project that commits `.dashboard/`, the rewrite goes to origin's
default branch through the board's own sync, in the commit with the cards or in
one of its own when no card changed, and the checkout is fast-forwarded onto it,
so no project is left with a modified file nobody made. Only a file git already
tracks there is committed: a project that never committed `README.md` does not
get it pushed. Neither file is written through a symbolic link, the file's or
the `.dashboard` folder's. What it costs: a text change has to raise the version
(a test pins the two); an edit to a file with no version line, which every text
seeded before there was one is, is undone at the next board read; and a checkout
on another branch, such as a card's worktree made before the new text reached
main, keeps its old text until that branch merges main. A read there writes a
missing doc but never rewrites one that is there: rewritten in place it was a
change nobody committed, and in insta-experiences' card worktrees the worker's
`git merge` of the target branch refused over it and stalled mid-task. The board
guard refuses the hand edit the old text describes, so the branch's copy costs a
turn at most (`seeded-docs-checkout.ts`). A repository with no origin default
branch (no origin remote, or none of origin/HEAD, main and master) is treated
like a folder outside git and rewritten on any branch: no merge of main will
ever bring the new text there and the sync cannot push it, so left alone a
local-only repo would keep telling an agent to edit board.json for good. What an
agent should know about a project goes in the project's own `CLAUDE.md`.

**An agent records no pull request: the review starts from the one the app
found.** The sweep that hands a finished card to a reviewer used to learn the
agent was done only from the number it wrote on its worktree's board. It now
also takes the number card.follow wrote on the project's board, while the card
sits in Review or past it (`followedPullRequest` in `finished-worktree.ts`); in Done the
number is the one that merged, and the sweep needs it to clear that card's
worktree. Not before Review, nor in Cancelled: a card sent back to Doing when
its pull request closed unmerged keeps that number, and a fresh ship of it has
opened nothing yet. The project's number comes first, and on a card before
Review a worktree number equal to the project card's own is not counted: it
came in with the base, so it is that closed pull request. What it costs: the
review starts when card.follow next asks `gh`, up to two minutes after the pull
request opens, rather than the moment an agent writes the number.

## board-decision-10: Enter and a click open a card's window; t edits its title

**Enter on a card, and so a click on it (conventions-rule-1), opens the card's
window: its notes, parent, subtasks and comment trail. The title box has its own
key, t, on the board and in the window, and a click on a card's comment count
opens the window scrolled to the trail.** Enter used to open the title box with
the whole title selected, so it could be retyped in one go, and a click did the
same. The owner renamed a card twice by accident in one day: a click on the
card, then Shift+O for its window, and the title read `O`. The window was also
the only place the comments show, and nothing on the board led to it but a key
you had to know; the `1 comment` line did nothing when clicked. A title box
still comes up selected, but only from t, which asks for exactly that box, and
o, the window's old key, is gone so the window has one key. What it costs: a
rename is t, not Enter, and the window is one keystroke further from a rename
than the old box was.

Amended by board-decision-17: in the window a click on the title does edit it,
with nothing selected. On the board a click still only opens the window.

## board-decision-11: A card is a Markdown page named for its title, a finished one archived by month

Amends board-decision-1's `cards/<id>.json`. The research, with a source for
every claim about another project, is the first comment on card e7a4e63b.

**Where.** An open card is `cards/<id8>-<slug>.md`; a Done or Cancelled one is
`archive/<YYYY-MM>/<id8>-<slug>.md`, by the month it finished. `<id8>` is the
id's first eight characters, the short id people already type, so a name finds
by prefix. The card is the `id` in the file, never its name: a slug left stale
by a retitle is cosmetic. `cards/` was 625 files named by uuid, 613 of them
finished, unreadable as a GitHub listing and a month from its 1,000-file cap.

**What.** YAML front matter holding every field but the notes and the comments,
in a fixed order (id, title, column, order, priority, parent, branch,
pullRequest, createdAt, updatedAt, finishedAt, then any other by name), written by `yaml`
with `lineWidth: 0`: the same card is always the same bytes, so a write still
skips every unchanged card by comparing them. Then the notes, then each comment
under a line `<!-- comment <at> -->`, with one blank line either side. GitHub
draws the front matter as a table and hides the marker.

**The marker rule.** Notes and comments are text, never read as Markdown: only
a line that is exactly a marker splits them. A line of text that would read as
a marker, or as one escaped (any number of `\` before it), is written with one
`\` more and read with one fewer, so any text comes back as it was. An `at` that
is not a plain timestamp goes in as a JSON string with `>` escaped. The blank
lines are the writer's: it adds exactly one and the reader takes exactly one,
so a note that starts or ends blank keeps it. Text is kept byte for byte, `\r`
included. A file whose front matter opens with a CRLF line is one a Windows
checkout converted (`core.autocrlf`, in a project with no `.gitattributes` for
it), and is read as the LF file it was written as. A
`## Comments` heading, the research's first idea, was rejected: a note may hold
one. A lone UTF-16 surrogate, which is not text, is written as U+FFFD in a note
and kept escaped in the front matter.

**Two files, one id.** A write stopped between a card's new file and its old
one's removal, or a branch bringing back a file main replaced, leaves two. The
one with the later `updatedAt` is the card, as card merging judges (board-merge.ts);
on a tie the Markdown one, which a conversion writes before it removes the JSON;
then the first by path. The next write removes the other.

**The name.** The slug is the title's ASCII words, lower case, accents dropped,
cut at a word to at most 60 characters; a title with no ASCII letter gives the short
id alone. ASCII so the name is the same on every file system: macOS stores
accented names decomposed. Two cards sharing their first eight characters are
both named by the full id, so neither name depends on which card was written
first. A name another card already took, which only hand-written ids reach, is
the full id alone, then the full id and `.2`, `.3` until one is free. The name
is `card-file.mjs`'s, with the format.

**When it finished.** The archive month comes from `finishedAt`, which only the
card's file holds: the writer sets it for a card in Done or Cancelled, from the
file's own `finishedAt`, else the card's `updatedAt` (the move into Done stamps
it), else `createdAt`, else now, and drops it for an open card. So an edit to a
finished card, which ages `updatedAt`, leaves it in its month, and a card that
comes back out and finishes again files under its new month. A card finished
before the field existed gets its last change's month on conversion. The board
in memory never holds it, so a card taken out of Done cannot carry an old one
back in.

**One release reads before any writes.** The build that brings the reader
(card 77a09788) writes a new card as JSON and a card it found in Markdown back
as Markdown where it is, so it makes no file an older build cannot read and
never undoes a newer build's conversion. The next (card ba6b402a) writes every
card as Markdown at its path on every write, so its first write converts the
whole board in one commit, through the same publish to origin's main as any
board change, and removes the JSON after the Markdown is written. A branch cut
before it holds the JSON unchanged, and merges with the conversion either way
with no conflict. The format is `card-file.mjs`, plain JavaScript, because the
release notes read cards at the last tag with the same code (`cards-at.mjs`): a
second copy of the parser would drift, and the first release after the move
would list every Done card as new. The release reads them in a job of its own,
read-only and with no token, installing packages with `--ignore-scripts`: no
package's code runs where the push does.

**Not taken.** A folder per column: every move would be a rename, many times a
day, and renaming a column would rename every card in it. A generated index
page: a whole-board file again, the thing board-decision-1 removed; it is safe
only written on origin's tip, a main that refuses pushes would keep it
uncommitted, and the slugged `cards/` listing already reads as a list. A
sequential number in the name: two branches take the same one (Backlog.md,
kanban-md and log4brains all pay for it). One file per comment: three times the
files, and comments already merge through `rebaseBoardChange`, not git.

**Speed.** Parsing YAML for 635 cards took a read 65 ms, against 6 ms for the
same cards as JSON, and writing them all as YAML a write about as long. So
`board-files.ts` keeps each file's parsed card while the file stays the same
(board-decision-30), and each card's page while its fields stay the same, for the folders
board-decision-29 names: a read in the app is back to 5 ms and a write that
changes one card to 11 ms. A `board` command, a new process, pays the cold cost once. The release
notes read a ref's cards with one `git show` per card, 1.2 s for 635 cards in a job that runs twice
per release: left as it is.

## board-decision-12: A card names who works it, kept when it lands; another person's ship is refused

The refusal of a move into Ship is superseded on 2026-12-31 by board-decision-39: such a move is
made, and only `board ship` refuses.

**A card carries `assignee`, the person whose Dashboard took it (the checkout's
git `user.name`), and `agent`, the pane working it there, written when the app
hands the card to an agent and kept when the card lands. A ship of a card whose
person is not this Dashboard's is refused unless it comes out of Done or
Cancelled.** The board is shared through the repository, and two people's
Dashboards each ship from it: nothing said which cards the other's agents had,
so the same card could be shipped twice and one of the two worktrees thrown
away. Git's own name is what both machines already have, per repository when
one is set apart, so there is no setting of the app's own. Two flat fields
rather than one record, so the card merge and the "nothing changed" checks
compare them the way they compare a branch. A review's pane does not take the
card over: the reviewer is not whose card it is. Kept on landing, since only
the Dashboard whose sweep moves the card would clear it and a Done card that
says who did it is worth reading; a finished card is therefore exempt from the
refusal, or a stale name would block a reopened card for good. Only a move
straight out of Done or Cancelled is exempt: a card moved back to Todo is open
work again under that name, which may be its person taking it up again, so
whoever reopens another person's card for themselves clears the name. The column
judged is the one a move into Ship took the card out of, and the move is refused
before it is written: the move is what changes the card under the other person.
Only a ship refuses; `pane run --card` and a restore take the card over, as a person
asking for that pane by name means to.

**Not taken.** A warning rather than a refusal: by the time it is read, the
second agent is already working. A force flag on `board ship`: clearing the
assignee with `a` or `board set --assignee ""` is the same step, and it leaves
the card saying the name changed. Clearing on landing: Done would forget who
did each card, for no gain the exemption does not already give.

## board-decision-13: A milestone is only a name a card carries

**A card's milestone is a free name in its header, and nothing else: no list of
milestones, no dates, no tie to a version, tag or branch. The milestone shown
and the closed milestones are the app's, per machine, in the window's storage.**
A project runs the version out and the next one at once, and the board could not
say which cards were which, so the person could not see how the next one went
and agents took cards from the wrong one. The board keeps out of the project's
release process: one project names a milestone after a version, another after a
phase, and a release script or a tag the board knew of would be one more thing
to keep in step. A name is readable in the card's Markdown without the app, and
dropping the app leaves only that line. A milestone is there while a card names
it, so there is no file of milestones to add, rename or delete. Closing one is
a view of it, by hand, and its cards stay where they are; keeping the closed
list and the shown view in the window adds nothing to the project, at the cost
of each machine closing its own and the board command not knowing which one a
person's board shows.

## board-decision-14: One slash nests a milestone, one level deep

**`v3/beta` is a child of `v3`; a name with two slashes, or an empty side, is
refused. A parent shows and counts its children's cards with its own.** A
version run in steps (alpha, beta, phase 1) is asked about as a whole, how v3
goes, and step by step. One level answers both; a tree as deep as you like would
make the switcher a tree to walk for a question nobody asked. The slash is the
only syntax, typed the same in the app and the command, and the spaces around it
are tidied so `v3 / beta` is the same milestone as `v3/beta`.


## board-decision-15: One sort for the whole board, and it orders the drawing only

**The sort menu (and s) picks one order for every column: own order, priority,
last changed or created. The file keeps the cards in their own order whatever
is picked.** A sort written into the file, as the old `s` on one column did,
throws away the order you built with drags and Shift with an arrow, and every
branch that sorted rewrote every card in the column. Drawn only, a sort costs
nothing to try and own order is always there to go back to. Under any other
sort, Shift with Up or Down and a drag within a column are refused with a word,
since the new order would be written and nothing on screen would move. Done and
Cancelled always draw the newest first, the card wanted there being a recent
one, so a reorder there is refused under every sort.

## board-decision-16: Done and Cancelled show the last 14 days until you search or filter

**A finished card shows in Done or Cancelled for 14 days after it finished, by
its last change, the stamp the move into Done set; a card with no date stays.
A filter that is on, and the search, reach every card, archived ones too.**
About 700 finished cards buried the few a board is read for. The cut is by age,
not by the last release, because the board knows nothing of a project's
releases (board-decision-13). It is a fixed window rather than a key that shows
everything, since a filter on any field already shows everything it matches,
and a card the search picks stays drawn until you step off it. Editing a
finished card brings it back for another 14 days, which is when you want it.

## board-decision-17: In a card's window a click edits the field it lands on

**In the window a click on the title or the description turns it into a text box
in place, a click on the column, priority, milestone or who works it opens a
short list beside it, and Enter on the same row does the same. On the board a
click still opens the window (board-decision-10).** A click there opened a box
with the title selected, so a stray key replaced it; here nothing is selected, so
a stray key adds one letter and replaces nothing. In the title the caret goes
where you clicked. In the description it goes to the end, which can be out of
sight in a long one: what you click is the rendered text, and a place in it does
not map back onto the Markdown. Only t, which asks for that box, selects the
title.

A click outside a box saves, as Enter does in a title and Ctrl+Enter in either;
Escape cancels. The board's own boxes save on Escape and stay as they are. As a
click can save, a blank title is refused rather than dropping the card, and a
box nothing was typed in writes nothing, so leaving one open over a description
an agent has just written does not put the old text back.
`card-window-edit.ts` decides these, with its test.

A column picked from the list is the move a drag makes, Ship and Review
included. Done keeps its lock (board-decision-3): its Column row says so and
opens no list. The comment trail stays append-only: its Add a comment row opens
the board's comment box, as c does. The branch and the pull request number are
the app's to write, so a click copies one and opens the other, and b and r go
out to their boxes on the board.

## board-decision-18: Only the cards on screen are laid out

**A card off screen is skipped by `content-visibility: auto`, and a board on a hidden page or view
is `display: none`.** Every card used to be laid out wherever it was, so arriving on a board of 790
froze for half a second, and one drawer toggle with six boards drawn froze for ten: each pane's fit
measures itself, which lays out every board again. The other views stay laid out while hidden
because their terminals are measured; a board holds none.

A skipped card has a guessed height, 150px, about what a card with a description takes. Its real one
comes only once it is near the screen, which moves the cards beside it. So the scroll to the
selected card runs twice, the second time after that layout and before the paint. Scrolled once, a
dropped card sat 69px past the foot of its column.

Drawing only the rows on screen by hand was the other way. It needs its own scroll bar arithmetic
and its own answer for a drag over cards that are not there; the browser does both here.

## board-decision-19: In the v3 look the card reads on the left and its fields stand on the right

The setting and the second drawing are superseded on 2026-12-31 by conventions-decision-3: this is
the one way the window is drawn, by `card-window-look.ts`.

**With `appearance.v3` on, the card's window has two columns: title, description, subtasks and
activity, and beside them the fields, each a glyph and a value with no label, in named groups.** The
owner approved it as a mockup on 2026-12-23 (card a8c7f3db, comments 3 and 4), after Linear. The
fields stay in sight while a long description or trail scrolls.

It is a second drawing and not a second window. `board-detail.ts` keeps the arrows, the clicks, the
boxes and the writes, and hands a look what to draw (`card-window-look.ts`):
`card-window-classic.ts` with the setting off, `card-window-v3.ts` with it on. So board-decision-17
holds in both, and the classic one is deleted in one file when the new look ships.

The arrows walk title, fields, description, subtasks, trail, the order they had when the fields sat
above the description: the column would otherwise be past every comment on the card. The rows are
the base parts' buttons but never hold the keyboard, or the Page keys would scroll the fields
instead of the card.

The title and the description are not the base part `editableText`: there Escape saves, and here it
cancels.

## board-decision-20: One choice of fields for the whole board, under a Display button

**The Display button on the top row picks which of eight fields every card draws, in every column,
and the choice is this machine's.** The owner confirmed one choice for the whole board on 2026-12-23
(card 73983fd0, comment 1), and a labelled button, as Linear has, over the eye icon the card first
asked for (comment 2). It is kept as the milestone shown is (board-decision-13), so two people
sharing a board each see the fields they picked.

As shipped a card draws what it drew before there was a choice; a milestone and an age, which no
card showed, are there to turn on. The title is always drawn, and so are the description, the parent
and the line of a card in flight on this machine, which the owner's list does not name.

Hiding a field changes the drawing only. Its key still opens its box on the card, and sorts, filters
and `/` still read it.

## board-decision-21: A column has a type, kept in a file older apps do not touch

**Every column is not started, in progress, finished or cancelled, and the app asks that, never the
column's name.** With Done and Cancelled known by name, a board with Shipped in place of Done never
had a finished card. The owner approved the four types on 2026-12-29
([spec](column-workflows-spec.md), requirements 1, 3, 21, 22, 25, 29 and 31). The name is read in
one place, `typeFromName` in `column-type.ts`, for a column with nothing saved about it. Ship,
Review, Doing and the column a merged pull request goes to are still found by name, until a column
can say what it does; so is Backlog, for a card given no column.

**The types are in `column-settings.json`, not in `columns.json`.** An app from before them reads
`columns.json` as a list of names and writes it whole at every save. Types kept in it would be gone
after the first card a colleague on that version moved, and a list of objects would show that
colleague no columns at all. It leaves a file it does not know alone, and commits it with the board.
It does put empty columns back; board-decision-22 says how those are told and left out.

**An older app moves the cards of a finished column of another name.** It knows a finished card by
Done and Cancelled alone. Each save by a colleague on one moves every card in Shipped from
`archive/<month>/` back to `cards/` and drops its `finishedAt`; the next save by this version files
them again by `updatedAt`, so a card finished in November and commented on in December is now under
December. With 200 shipped cards that is 200 renamed files each way, until everyone who saves the
board has updated. Nothing here can change the older app: update everyone before renaming Done on a
shared board.

**A file that cannot be read stays where it is.** A damaged card file is set aside as `.broken`,
because the rest of the board does without it. Set a column file aside, and the next write would put
one made of guesses in its place: every type gone over a missing comma. So the write keeps the
bytes, and a finished card's file stays in the archive while its column's type is unknown.

**While a type is unknown the app leaves the card be.** `canceled` for `cancelled` reads as in
progress, and a card right of Review that is not cancelled has been reviewed: the review sweep would
remove the worktree a cancelled card keeps (board-decision-4). It waits for the mend instead
(`columnUnclear` in `finished-worktree.ts`).

**A field the app does not know is a mistake.** A misspelt one would otherwise do nothing in
silence. One from a newer app asks for something this one cannot do, and a column that starts
nothing is safer than one that starts the wrong thing.

**A sync carries a column or a type written by hand**, field by field, over what the remote holds
(`mergedColumns` in `board-merge.ts`). The types the app fills in from names are not a change of
yours, so they never go over one a colleague chose. A column taken out goes too (board-decision-22).

## board-decision-22: A board has the columns it says, and an unknown one is shown but not kept

**The app adds no column to a board.** It used to put Ship, Review, Backlog and Cancelled back on
every read, so a board with Ideas, Building and Shipped had seven columns. The owner approved any
columns on 2026-12-29 ([spec](column-workflows-spec.md), requirements 2, 6, 26 and 31). A board that
names no column at all still gets the seven of before (board-decision-35): there is nothing to
respect yet.

**A card naming a column the board does not have is in an unlisted column: shown, in progress,
starting nothing.** `Column.unlisted` marks it, and neither column file is given its name. Written
down, a Ship taken off the board while one card was in it would be a Ship that starts agents from
the next save on. No command moves or adds a card into one, or it would never go: an agent has only
the name, perhaps from a brief written while that Ship still started work, and is told the columns
there are. The screen takes the card. A person sees the column they put it in, and undo takes it
out again, so a refusal there would only be one more thing to explain. Its type is not
read from its name either. A finished card in one keeps its place in the archive: take Done off with
700 cards in it and their files stay where they are, dates and all.

**A column taken off is taken off by the sync as well.** `mergedColumns` compares the board the save
started from with the board saved: a column only the first has goes from the one on origin. A card a
colleague put there meanwhile keeps it on screen, unlisted. The writer drops the settings entry of a
column the board does not hold, or that entry would bring the column back at the next read.

**An older app's four columns are told by three signs together** (`boardColumnNames`
in `column-files.ts`): all four are listed, as after each of its saves; the one left out has no
settings and no card; and every other column does have settings, as after any save of this app's.
Any sign alone is wrong for somebody. A settings file begun by hand names Building and Shipped, as
the README's example does, and says nothing of Ideas: its empty Ship must stay. A Review added by
hand to `columns.json` on a board with no Ship is a wish, not a leftover. Two cases it gets wrong: a
Review added in `columns.json` alone to a board that has the other three, and a settings file
written by hand with an entry for every column but these four. The README says to give each one an
entry. The other way round, a column added by hand to `columns.json` beside the older app's four
shows all four until each is taken off: empty columns to remove, never one lost. A mark of our own
in the file would settle that too, but every save by an older app would strip it from
`columns.json`, and adding it to the settings file rewrites one laid out by hand.

**What an older app cannot be stopped from.** Its own sync puts origin's column files back over an
edit of them not committed yet, in the checkout it runs in. Commit and push a change made by hand,
or make it with this version open. A card a colleague on an older app moves into a column it put
back keeps that column: the card is not lost, and the column is the board's again until it is taken
off.

## board-decision-23: A column's instruction starts one agent, and only its command ends the run

**A column can say what an agent does with a card that enters it, and where the card goes on pass
and on fail.** Ship and Review were the only columns that started anything, both by name. The owner
approved it on 2026-12-29 ([spec](column-workflows-spec.md), requirements 4, 5, 7 to 11 and 13).
`columnEntry` answers `run` for such a column before it looks at the name, so a Review with an
instruction runs that and not the review loop.

**Only `board result` moves the card.** An agent that ends its turn with "all tests pass" may have
run none, or be quoting the card. So its messages are never read for a result, and one that stops
without the command is asked for it once, after a turn the person typed too: left alone then, the
card waited and nobody was told. Once, because a model that ignored it twice would be asked for
ever, holding a place in the queue.

**The run is started by the move, never by finding a card in the column.** A sweep that looked for
cards without a run would start one for a card a colleague moved, on both machines, after a pull. A
card is on a run because this app moved it.

**The queue holds a run, not the runs themselves.** A run waits in the pane pool as a ship does, so
one limit covers both. Two more things hold it: an agent at work on the card, and files nobody
committed. A second agent would test the first one's half-written files and pass work that is on no
branch.

**The result is the agent's last step, whoever typed the turn it came in.** Its pane closes and the
next run starts, so a card never waits for you to let go of a pane. The conversation goes with the
pane, so the prompt has the agent put what the next one needs on the card before it reports. A
comment from a card's worktree is written to the checkout's board as well as to origin: the next
prompt is made from the checkout's, which stays behind while it has changed files.

**A ship waits for the run that sent the card to Ship to be over.** The run reports in the middle of
its agent's turn, and a ship begun then would be refused because that agent is still on the card.

**The runs and the marks are kept on this machine, not on the card.** An agent runs here, and a mark
on a card would put "QA passed" on a colleague's board for a run they cannot see. The comment is
what travels. The mark goes when the card leaves the column.

**An agent in the sandbox reports too, and its reason is dropped where it may not push.** The board
is committed to origin, so the reason would carry text out of a sandbox that is closed. The card
moves and says that a reason was left out. What stays on this computer has the real words: the line
on the card, the question, and the two reasons of a second fail.

**A sandboxed branch is not given to an agent outside the sandbox.** Files a sandboxed agent wrote
would run with the person's rights. Such branches are remembered past their worktrees, or removing
the folder would lift the refusal. Such a run is put in the sandbox by itself (board-decision-24).

## board-decision-24: An instruction runs only once the person at this computer has read it

2026-12-29. The board comes by git, so pulling a colleague's branch could change what an agent does
with your rights. The owner approved asking once ([spec](column-workflows-spec.md), requirements 27
and 28).

**What is remembered is the text, for one project.** Not the column: renaming it changes nothing
that runs. Not the text alone either: `/deploy` is another skill in another project. It is kept in
the app's records on this computer, since a file in the repository could say of itself that it was
read.

**The run waits in the queue, started by nothing but your yes.** The queue already keeps a start
over a restart, gives it up when the card leaves the column, and says why it waits.

**Only the screen can agree.** The action has a channel and no word of the `board` command. It names
the text you were shown and is refused when the file says something else by then. An agent outside
the sandbox has your rights and could write the app's records, so this holds back text, not such an
agent.

**Characters that draw nothing are written out.** An agent reads them, and you would agree to words
you could not see. The two joiners and U+FE0F stay, since Persian text and emoji need them.

**Enter agrees only to a text you had in front of you.** Not while there is more below, not in the
first half second, not with a key held down, and the text does not open by itself once you pressed
another key: an Enter meant for the board would agree to it for good.

**A text you wrote into the file by hand is shown too.** The app cannot tell your editor from an
agent's. One written in the column's form counts as read (board-decision-33).

**A run follows its branch into the sandbox, and waits for you when nothing would hold it there.**
Whether it would is asked before the start: with `bwrap` missing or the profile's sandbox off, an
agent still starts, only unheld. Your yes is a move into the column by hand, as for a review
(workers-decision-26), and it is to the branch as it was when you moved the card. The agent is the
one `pane start --agent` gives, so with no rule for workers it is the first that is ready.

## board-decision-25: A question keeps its agent, and a card that keeps failing waits for you

2026-12-29. The owner approved both ([spec](column-workflows-spec.md), requirements 12 and 14).

**The answer is typed in the agent's pane.** Needs you shows the question and Enter goes there. A
box for the answer on the manager would be a second place to talk to the same agent, without what it
said before the question.

**A question belongs to the run, not to the card's mark.** A mark goes when the card moves on, while
the agent still waits. Where the card then waits for you in its new column, that is shown first: it
is what holds the card. A run of that column takes the question's place only once it has started or
closed the agent: a start refused before that left an agent at work whose result was then refused.

**Only what you type counts as the answer.** A finished job's result, the app's `continue` or a
message from another agent starts a turn as well, and the question would be gone unread. A screen's
message box says itself that you sent something: the prompt hook's `source`, which says so for a
terminal, can be missing (in the SDK's own types: "Payloads may omit it while the field rolls out").
When main passes your words on with `pane send`, the agent goes on, but the question stays listed
until it reports. A `continue` is the app's only when the app has just sent one to that pane: the
same word typed by you is your answer.

**The question is kept until the turn of your answer ends.** A turn you interrupt runs no Stop hook,
so the card would wait with nothing shown. The question is shown again rather than the agent asked
for a result: you may be typing the answer anew, or the turn may have ended on the usage limit.

**The counts are per card and column, and start over on your move. A pass there clears only the
fail.** The limit on runs is for two columns that pass a card back and forth, and every run of such
a loop is a pass: a count that a pass cleared would never get to six. Your move is one saved by the
board on a screen. A `board move` does not count: an agent that moved its card back to QA itself
would start its own limit over. A run you moved the card away from no longer counts, nor does its
fail.

**A run with no result counts as a run, not as a fail.** So a card whose agent dies each time is
stopped by the six runs.

## board-decision-26: A card says one thing of its run, and Shift+R runs its column again

2026-12-29. The owner approved both ([spec](column-workflows-spec.md), requirement 15).

**One line, and what waits for you first.** A card can have a run at work, another in the queue and
a mark at the same time. The line shows the mark or the question, else the run that is on, else the
one that waits. A run on another column stays on the card when it is moved on: its agent still
works.

**The state is main's, sent with the board and kept apart from the marks.** Everything that has a
mark is in what needs you, and a run at work needs nobody. Why a start waits is what the queue's
last look found: asking again at every read of the board would run git each time.

**Running again is not a move.** A move into the column a card is already in starts nothing
(board-decision-23), so a reorder can't start an agent. This is its own action, `card.run`, with a
key and a click and no word of the `board` command: an agent that could ask for it would get past
the limits on its own runs. It starts the counts over, as your move does: you were asked, and this
is your answer.

**Only the words `Run QA again` start it, not the whole line.** A click on a card opens it, and one
on a long reason would otherwise start an agent nobody asked for.

**A run that is on is not run again.** Its agent would be closed in the middle of its work, or, with
a question open, before you answered. To drop such a run, move the card out and back.

**After a restart the agent is told to finish first.** Its turn can end with the app, and the first
thing it heard was the request for a missing result: it would report on half the work. The request
also comes again to an agent that had it before the restart. A start the app closed on had left the
queue and was in no record, so the card sat there with nothing on it: the saved queue now keeps a
column's run until its agent is up, and starts it again as you first asked for it.

## board-decision-27: Moving a card while its run works asks what becomes of the run

2026-12-30. The owner approved the question ([spec](column-workflows-spec.md), requirement 20).

**The question comes before the move, on the screen.** The board writes its own move, so main could
only ask after it. Every move of yours asks, undo included: undo takes a card out of the column you
just put it in, whose run may be at work by then. While you are asked the run can end and move the
card itself. The card is looked up again, and one that left its column is not moved.

**Letting it finish is first, where the highlight starts.** Enter pressed without reading then
closes nobody's work.

**A run whose card you moved is left to finish unless you stop it.** Main marks it so as it saves
the move, not on a message of its own: with a screen that showed the card a moment late, nobody was
asked, and the result would still have moved a card you put elsewhere and back.

**The new run waits for the whole of it, its question too.** Its agent is idle while it asks, and a
new run would close it. If you no longer want the answer, move the card again: that lets go of it,
as moving a card past an open question always did (board-decision-25).

**A run that only starts is not asked about.** It looks for its card up to the moment its agent is
put in a pane, and finding it gone gets none, so there is nothing to stop. An agent already on its
way by then cannot be called off: that run is left to finish.

**A command is refused, not asked.** An agent has nobody to ask, and one that moved its own card
would take it from under its run. Most `board move`s edit the files themselves and work with the app
closed, so those first ask the app whether a run is on, and never start it for that. No answer, or
an older app's, lets the move through: refusing then would stop every move over SSH.

**Stopping has no word of the command**, like `card.run`: an agent could end the run that is to
check its own work.

## board-decision-28: Columns say where pull requests bring cards, and a run's own result wins

A board with no setting is superseded on 2026-12-31 by board-decision-39: a pull request moves
nothing.

2026-12-30. The owner approved it ([spec](column-workflows-spec.md), requirements 6, 8 and 16 to
19).

**Any one of the three settings turns the names off for the whole board.** Mixing them would send a
merged card to Done on a board that only said where open ones go, and nobody could say "a merge
moves nothing". A board with none keeps the names until its owner has set it up.

**A mistake in them stops every pull request's move, not one column's.** A state moves its card
once. Going by the names while the file is broken would spend that move on the wrong column, and
mending the file would not bring the card back.

**While a run is on, an open or closed pull request is not even said on the card.** The line is the
record that the move was made, so without it the next check after the run still moves the card. A
result that moves the card is remembered until the forge has answered once more: the agent often
opens its pull request seconds before it reports, and the check that finds it comes after. The forge
is asked at that moment, so only what happened before the move is overruled. A run that waits in the
queue holds too, or a card you put in QA would be taken to Review with QA never run.

**An open pull request still takes its card out of a finished column, also after a run's result.**
Finished says merged, as in board-decision-6. A merge leaves a card in a finished column alone, as
before: you moved it further than the merge would.

**A merge ends the run in the middle of its turn, and another worker only between turns.** The run's
result has nothing left to decide. A review that has just merged is still writing its report, so any
other worker is kept as `pr land` keeps one (workers-decision-1). One with background work running
is kept as well, which `pr land` would close: the app cannot tell which pane merged, and closing the
one whose `pr land` it was would leave the checkout behind the merge and the report unwritten. A
worker is closed at the merge the app sees and never by a later check: one kept, or found merged at
launch, can have new work. A run is closed with its background work too, or its card would wait on
work that decides nothing: a column whose instruction runs `pr land` can leave the checkout behind
the merge until the next ship or land.

**The merge's line and its move are one write, before the run is ended.** The line says never to ask
about the card again, and closing the run's pane takes seconds: an app that quit in between would
leave the card in QA for good. What the new column starts still waits for the run to end.

**Waiting cards and queued starts go by the line that says merged, with its time.** Merged cards may
sit in a column in progress for weeks, so its type cannot say that the work is in. A start queued
before that time was for work now merged; one queued after is the merged column's own. A merged card
moved back before the column for merged ones is at work again, so `--after` waits for it: only its
place says so, since its line stays.
`board comment` and the board's comment box refuse such a line, or an agent's words would end a run.
An edit of the card's file still can.

**The app with the worktree makes a move that starts a run, and another waits five minutes.** Both
see the merge. The one without would make the worktree again and run there. It cannot give up for
good: `pr land` can remove the worktree before the merge is seen, and then nobody has it. For
somebody else's card it does give up, or their agent's work would run on your computer. The cost:
that card waits until their app is open.

**The app's review stays with the name Review.** It is one of the things still done by name. On a
board with these settings the sweep makes no move of its own, and a card's place says nothing about
being past review: only a merge or a finished column does, and a merge no longer once the card is
moved back to work, so the worktree of its new work stays.

## board-decision-29: The parsed boards of the folders in use are kept, not a number of them

2026-12-30. **Main keeps the parsed cards of the manager's board, every open project's and every
recorded worktree's, however many, and lets one go once it is none of these.** It kept the 8 folders
read last. The manager and the review sweep read their boards in rounds, so from the ninth folder on
each read dropped the one needed next, and every board was parsed again every 5 seconds. You
switched project during such a round and the window hung for half a second or more.

One round over folders of this repository's board (853 cards), median of 7, at a load of 10 to 14 on
16 threads:

| Folders | Before | After |
|---|---|---|
| 8 | 114 ms | 119 ms |
| 9 | 906 ms | 110 ms |
| 16 | 1,799 ms | 214 ms |

What was left is reading the files, which board-decision-30 ends. A folder of this board holds about
4 MB of main's memory.

**Not by time since the last read.** It needs no list, but the board of an open project left alone
for longer than the limit would be parsed from nothing when you come back to it.

**A folder leaves on the next read of any board**, not at the close of a project or the removal of a
worktree: main names the folders in one place, so no door that closes one can forget to say so.

**The 8 read last stay the limit for a folder nobody names**: a sync's scratch checkout, which is
read and then written, and every folder of a `board` command, which has no list of open projects.

**Since board-decision-36 a worktree's board is not among the kept ones**: the sweep reads one card
there, so nothing reads those boards in rounds any more.

## board-decision-30: A card file is read again only when its stamp changed

2026-12-30. **Main reads a card file again only when its inode, size, modification time or change
time is not what it was.** It read every card file on every look and compared the bytes. With four
cards in flight in two projects that was about 5,100 files every 5 seconds with nothing changed, and
a key pressed meanwhile waited for them.

Four cards standing still in two projects with this repository's board (853 cards), counted from
inside main over 11 s, six runs of each build in turns at a load of 3 to 24 on 16 threads:

| | Before | After |
|---|---|---|
| Card files read | 8,530-10,236 | 0 |
| Card files read in the 5 s after one comment | 6,824-7,677 | under 10 |
| One sweep, from a profile | 82-88 ms | 27-31 ms |
| Longest hold of main, median | 86 ms | 52 ms |
| Longest hold of main, each run | 72, 80, 85, 86, 93, 233 ms | 0, 0, 45, 59, 63, 110 ms |

233 and 110 ms are the runs at a load of 20 and more. One of the six runs after the change read the
853 cards of a worktree once more, most likely one first read within 2 seconds of being made
(below).

- **Every look still asks the file system about every card**, so a change by the `board` command, by
  git or by another app is seen as soon as before. There is no list of changes to miss one from.
- **The change time is in the stamp** because a program can set the modification time back, and an
  edit that also keeps the size would then never show on the board.
- **A file changed less than 2 seconds before it was read has no stamp**, and the next look reads it
  again. Two edits in one tick of the file system's clock can leave the same stamp, and the board
  would show the first for good. Git does the same for its index.

**Not by the folder watch.** It could spare the look itself, but the app watches the folders of open
projects and not the worktrees', and a platform can refuse a watch: the board would then stay old
with nothing said.

**The hash behind the ids of cards written without one is made when such a card is met.** It ran
over the whole board on every read, and took as long as reading the files.

## board-decision-31: A launch opens every project before it reads a board

2026-12-30. **Main reads a project's board, which the first move made outside the app is compared
with, once the window says every saved project is open (`session:restored`), and then one board for
each turn of its event loop. The manager asks for no board, worktree
scan or budget until then either.** Main read each board
as its project opened, and the manager, in front until the restore ends, asked for the first one
too. You started the app and waited for five boards to be read before the fifth project was there.

Five projects, each with this repository's board, two rounds of four launches of each build taken in
turns, at a load of 14 to 22 on 16 threads, median:

| From launch to | Before | After |
|---|---|---|
| All five projects open | 1,677 ms | 880 ms |
| The first long conversation drawn | 1,878 ms | 893 ms |

**A card moved outside the app before its board is read is not in the log**: there is no board yet
to compare it with. The board itself shows the move. That is about the first second or two of a
launch, and closing it would take the read this puts off.

## board-decision-32: A card can sit in another column while its run works, and a column names its agent

2026-12-30. The owner approved both fields ([spec](column-workflows-spec.md), requirement 4). How
they work was left open.

**A card sits there only while the run works.** Once the agent is up it moves, and when the run ends
without moving it on, it goes back to the run's column. It could have stayed in Doing with the mark,
but then `Shift+R` on a failed card of Ship would run Doing. It does not move before the agent is
up: a card whose start failed would sit in Doing with nobody on it.

**When it cannot be put back, main is told.** A file of the board does not parse, say, or Ship is
renamed. The card then stays in Doing with no mark, and looks like work under way.

**The move is `card.sit` and not `card.move`,** since entering a column is what starts its
instruction. The result is asked of card.move as a move from the run's own column. Without that a QA
that sits in Doing and fails to Doing would leave the card there and start nothing.

**A merge does not put it back.** The pull request says where the card goes then
(board-decision-28).

**Another app leaves a sitting card's pull request alone for five minutes, not for good.** A card in
a column with an instruction may be on a run only the other app sees, and is left for good. Doing is
also where cards are worked with no run, and those would never follow their pull request. The cost:
with your card at work on your other computer for longer than that, this one can move it to Review
in the middle of the run. The run's result then moves nothing. Ship passes, the card stays in
Review, and the check in QA is skipped. Its comment says that Ship passed, and the main session on
the computer of the run is told that the pass went nowhere. Had QA passed to Review instead, the
card would be where the pass sends it, and nobody is told.

**The column chooses the agent and never how it is held.** Its rights and its sandbox are what the
person's rules say of workers, as for an agent picked on the screen. So Claude named by a column
runs in the sandbox where workers do: a board pulled from git could otherwise take a worker out of
it, onto a screen with all your rights.

**The agent and model are read by the person with the instruction** (board-decision-24). They say
who gets the project's code: a pull that puts QA on another host's model would otherwise send it
there unasked.

**A model needs its agent.** The project's own agent differs from one computer to the next, and
`opus` means nothing to another one.

**An agent that cannot start is told on the card, with no other in its place.** QA is given to
another agent so that it is not the one that built the thing.

## board-decision-33: A column's form is saved as a whole

2026-12-30. The owner approved a form with every field ([spec](column-workflows-spec.md),
requirement 23). How it saves was left open.

**Nothing is written until you save.** Everywhere else the board and the settings screen save each
change as you make it. Here a column is live between two changes: you write QA's instruction, a card
passes into QA before you reach the agent's row, and the run starts on the wrong agent. One write is
also one undo.

**A save lays only what you changed over the column as it is then.** The form can be open for
minutes. An agent or a sync that writes the column meanwhile keeps its change. The agent and model
count as one field, or your new model could land on somebody else's agent. The merge every board
write goes through keeps the two together as well (`changedSettings`), a sync's too.

**What counts as read is what you wrote.** Changing only where a pass goes agrees to nothing, or
opening a colleague's column to set its fail would let their text run unread. A new agent for a text
counts only when main knows that the text was read. A text with characters the box draws nothing for
is shown before its first run all the same, with those written out (board-decision-24). Main
compares the text with the file after the write, so one that changed in between is not agreed to.

**Turning a pull request setting on takes it from the column that has it.** Only one can have it.
Refusing would send you to the other column's form first, and saving both would put both columns in
red.

**The gear is on every column's heading.** The key alone would leave the form for those who read the
help.

## board-decision-34: A rename is told from the cards, and a column is changed in its form

What it says of names that work and of ships on their way home is superseded on 2026-12-31 by
board-decision-39: only Backlog still works by name, and a shipped card stays in its column.

2026-12-30. The owner approved adding, renaming, moving and deleting columns in the app
([spec](column-workflows-spec.md), requirement 24).

**No file says that a column was renamed.** `columnRenames` in `column-changes.ts` compares two
boards. A column that is gone was renamed to the new one that has most of those of its cards that
are in a new column; a card in a column that was there already says nothing of the name. One without
cards was renamed when it alone went and one alone came. An id per column would say it outright, but
the settings file is keyed by name so that people can write it by hand, and an older app would drop
the ids. Told from the boards, one rule serves the save, the sync, undo, and a rename a colleague
made that arrives from git. What it gets wrong: take an empty column off and add another in one
sync, and what was written to the first meanwhile lands on the second. Delete a column with one of
its cards put in a new column and the rest in old ones, and that new column counts as its new name.

**A rename moves no card.** Every card's file is rewritten with the new name, but its date stays, no
move is logged, and no run starts or loses its card. Taken for moves, renaming QA would have counted
each run in it as one you moved the card away from, and its pass would have moved nothing.

**What holds a column's name outside the board follows**: the runs, their marks and counts, the
queued starts, and the ships on their way home. The app hears of a rename where it hears of moves
(`board-changes.ts`), and in each board the queue reads, which can come before the watcher. One that
arrives from git while the app is closed is not heard: a run left from before then ends with its
card where it is. And a rename that was published and is then undone, in a checkout the sync cannot
move, stays on origin: `editsBase` takes it for git putting the old board back.

**Everything is in the column's one form.** Its name, place and delete are rows of it, so there is
one key and one button to learn, and a rename and a setting are one write and one undo. Not chosen:
a key each for rename, move and delete, or a list of the columns with keys of its own. Dragging a
heading was left out: the Place row does it by mouse.

**The form says what a name does.** Ship, Review, Doing, Done and Backlog still work by name until
the last step of the spec. Rename Review without that word, and the next pull request's card would
sit in Doing with nothing to say why.

## board-decision-35: A new board is four columns, and a new column starts from an example

2026-12-30. The owner approved both ([spec](column-workflows-spec.md), requirement 32). How an
example is chosen, and what it fills in, was left open.

**A board of before keeps its columns.** Only a project with no board at all gets the four. A folder
with cards whose files name no column still gets the seven of before: its cards were filed under
those, and with the four, one in Review would be in a column the board does not have. A new board's
types are written with it, since To do is no name the app reads a type from.

**The example is chosen before the form opens.** It fills in a form nobody has typed in yet, so
there is nothing to overwrite. Not chosen: a row in the form, which would have to ask what becomes
of an instruction already typed. It costs one Enter for an empty column, which is first in the list.

**Its text is copied, and nothing remembers where it came from.** An example that stayed linked
would change what runs on somebody's board with an update of the app.

**It fills in the name and the instruction only.** A pass and a fail name other columns, which
differ from board to board, and a wrong one starts nothing until it is mended. A pull request
setting would end what Review, Done and Doing do by name on the whole board (board-decision-28).

**It counts as read once you add the column.** The whole text is beside the list before you choose
it, and in the form after. It is the app's own, not one that came by git.

## board-decision-36: The review sweep reads one card in a worktree, and a board when its folder changed

2026-12-30. **The sweep finds a card's file in a worktree by its name and reads only that one. It
reads a project's board again only when the board's folders, column files or `board.json` have a new
stamp.** It asked the file system about every card of every such board every 5 seconds, 5,166
times for four cards in two projects, to learn one pull request number for each. The numbers are in
[the performance history](../performance/history.md).

**A card file saved in place is not seen by the sweep** until something else on that board changes,
or the sweep is about to act on a card and finds it moved. The app, the `board` command and git
replace the file, which changes its folder. Move a card to Done by hand in an editor that writes
over the file, and its worktree stays until the next change to the board. The board screen still
shows the move, as it asks about every card (board-decision-30).

**Before it removes a worktree or moves a card into Review, the sweep reads the board itself**, and
does neither when the card is in another column by then. It also lets go of the board it kept, so
the next sweep acts on the new column. Change a card's file back from Done to Doing in such an
editor while a terminal stands in its worktree, and closing the terminal would otherwise remove the
worktree of a card at work.

**Not by the folder watch**, for the reason in board-decision-30: a platform can refuse one.

## board-decision-37: A card parsed in one folder is known in every other

2026-12-30. **A card file with the same path and the same text as one in any folder main keeps is
not parsed again, and a card with the same fields is not turned into a page again.** A sync reads
origin's board in a new scratch folder each time, where no file was known. You moved one card, and
the app stood still while all 863 were parsed and written out as text again. The numbers are in
[performance](../performance/history.md).

**By the whole text, not git's id of the file.** The scratch folder's files are read anyway, so
comparing them costs next to nothing, needs no second git call, and cannot take one card for
another. A card wrongly taken as known would be pushed for everyone.

**The first sync after a launch still makes every page**, as main has parsed the cards by then but
written none. A `board` command, a new process, parses each card once instead of once per folder.

## board-decision-38: Main sets up a column by command, and that is not reading it

2026-12-31. The person asked to tell main "add /review-pull-request to the code-review column" and
have it done.

**The command lays its fields on the form's own draft** (`column-draft.ts`), so both write and
refuse the same. What the form keeps you from by its lists, the command refuses by the same lists.

**An instruction set this way is still shown once before its first run** (board-decision-24). Saving
the form counts as reading because you wrote the text there. Here main wrote it, and an agent would
otherwise run words you never saw.

**A worker is refused.** The person decided it. A worker on a card could otherwise change what runs
on every card after its own. It is told by its pane, or in the sandbox by its role. A command typed
in a terminal outside the app is yours.

## board-decision-39: No column does anything for its name

2026-12-31. **A card that enters a column with no instruction starts nothing, one named Ship or
Review too, a pull request moves a card only to the columns set up for it, and starting an agent on
a card leaves it in its column.** It replaces what board-decision-2, 6, 7, 12, 28 and 34 say
of the names Ship, Review, Doing and Done: with them, a column named Ship for what has shipped would
start an agent on every card put there. The settings do all the names did.

**Nothing is written into a board of today.** Its columns get a type from their names and no rule,
so until a person sets them up a merged card stays where it is. The app could have written the old
rules in as settings, but the owner wanted none that nobody asked for (the spec's 29).

**Backlog keeps its name's work**: a new card with no column waits there. It starts nothing.

**A shipped card no longer walks home.** The screen moved it back out of Ship once the ship worked.
A run's `working` column and its result place the card now.

## board-decision-40: The checkout is brought up a step at a time, its board first

2026-12-31. **The remote's board, with the checkout's own edits on it, is put in the checkout's
files before the fast-forward, which then leaves those files alone.** It was one blocking step, so
that no save landed between putting the files back to HEAD and laying the edits over the new one.
You moved a card, and with 860 cards on the board the app stood still for about 0.1 s, and longer on
a busy machine.

**A save made meanwhile is kept, from the screen or another process.** The board is worked out in a
scratch folder in git's own folder, on the same disk, and its files are renamed into place in one
step, only when none of those they replace has changed since it was read; else it is worked out
again. Another process can still write one between that look and the rename, well under a
millisecond.

**Before the fast-forward, not after it.** With the new HEAD over the old board, a `board` command
running then would read the difference as edits made here, and take the newer changes off the
remote.

**A fast-forward that fails puts the board back.** With an untracked file in its way, the screen can
show the remote's newer cards for a moment first. A save made in that moment is kept, and the
remote's newer comments may stay beside it. When another process has moved HEAD meanwhile, the files
are left as they are: the board going back would be older than HEAD, and the next sync would push
it.

**A card file that does not parse stops the update, and stays.** Read without it, its card would
look deleted, and the file would go from the checkout and then from the remote.

## board-decision-41: A card's priority is a glyph on its last row, not a stripe down its edge

2027-01-01. **Priority is the filling bars of the base parts, among the card's other chips, and the
stripe is gone.** The owner approved the board's mockup, after Linear. The stripe told high from
medium by colour alone, and shared the card's edge with the selection and the dashed mark: on a
selected card of medium priority both were the same blue. The bars differ by shape. The colours stay
as `--priority` in `board.css`, for the search list's priority tag.

**The subtask bar is a count, 2/3, and the columns have no fill or border.** What the bar said of
subtasks under way is read on the parent's window now.

**What the mockup left out and a card already said stays**: the parent, the shipped line, the run
with its reason in full, the branch, the pull request's glyph and the agent. Initials alone would
make every card of one person read NB, so the agent is a chip and the whole label a tooltip.

**A switch in the filter dialog is a drawing.** The dialog holds the keyboard and takes Tab, so a
base row that presses itself would be pressed twice. A value the left and right arrows change stands
in `valueControl`: `selectControl` promises a menu there is none of.
