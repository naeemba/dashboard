# Manager: decisions

Settled questions. Read the entry before re-litigating it.

## manager-decision-1: One version line, not two

The card that added it asked for a version "in the manager tab and on the
app". It ships one: `v1.1.0` along the foot of the manager page, read from
`package.json` at build time (now with the build's commit; workflow-rule-3).
There is no second display inside a project's own view.

The manager page is the one screen every project sits under, open or not, so
it is the one place a version is guaranteed to be on screen already. A second
copy inside each project's view would need its own layout, would only be
visible while that project was open, and would say the same number the foot
line already says. Hold the foot line up against the last commit on `main` —
that is the comparison the card asked for, and it needs only the one line to
make it.

## manager-decision-2: Terminals in the slot no project has

The manager's terminals use the same slot-keyed machinery a project's do: the
same Claude screen, the same `session` socket, the same worker panes. Main
gives slot `MANAGER_SLOT` the folder `~/.dashboard` (`manager-terminals.ts`),
so the session sees `projects.yaml`.

`MANAGER_SLOT` moved from -1 to -2. Every slot lookup answers -1 for "no
project", and at -1 a `session claim` from the manager was refused as coming
from nowhere — or, read the other way, a folder in no project would have
opened panes on the manager.

Its sessions are `main-manager` and `manager-terminal-<n>`. The folder name
`.dashboard` would have slugged to `main-dashboard`, the name of a checkout
of this app's own main, and its workers' reports would have gone there.

In the terminals Alt+H and Alt+L are the terminals keys' left and right, as on a
project, so the section keys are not heard there; a move past the last pane goes
on along the strip instead (manager-decision-11).

The session file has no page for the manager, which has no folder to name
one by, so its workers' conversations are kept beside the pages, under
`manager`, and handed to the manager's restore filed under `~/.dashboard`,
the folder it asks by. Before 2026-11-16 that list did not exist, and a
restart brought back the manager's main but not its workers.

## manager-decision-3: A digit allows only a call the row shows

A digit on a Claude screen's row answers a permission prompt only when the
row prints the call: the tool's name and the command, path or URL it is about
to use (`chat-row-call.ts`). With the wrong row highlighted, a `1` would
otherwise allow a call nobody read. The session's own title is not printed in
its place, since it can say less than the call does, and a command's later
lines are joined onto the first with ⏎, so `echo ok` above `rm -rf ~` never
reads as `echo ok`. A call longer than the row's 160 characters is printed cut,
with an ellipsis, and takes no digit: in `cd x && <150 harmless characters> &&
rm -rf ~` the cut is the `rm`.

A plan, an agent's prompt or an MCP tool's arguments do not fit one line, so
their rows take no digit and they are answered on the screen. A single
question with one pick allows nothing beyond the answer, and stays one key.

## manager-decision-4: A snooze wakes on its need's own clock, kept in the app's records

The snooze key hides a Needs you row until its `since` moves or an hour
passes (`snooze.ts`). `since` is the one stamp every kind of need already
carries, and it moves on what the card asks to wake on: a pane printing, a
new question, a pull request's checks failing again after they ran. A row
whose need goes and comes back under the same key, say checks re-run and red
again, comes back with a new `since`, so it shows.

Every clock a `since` is read off starts again with the app: a failed pull
request is aged from when this run first saw it red. A snooze read back after
a restart is kept by its key and its hour, and the first `since` the new run
shows becomes the one a change is measured from; otherwise every snoozed
pull request would wake on every restart. The key names the project by its
path, not its slot: closing a project moves every later one down a slot at
the next launch. Only card and pull-request snoozes are kept across a restart;
a pane is a new process after one, and its index may be another pane's. A
change made while the app was closed is the one it misses. A snooze whose
need is not listed is kept until its hour is up, since the boards and pull
requests are read after launch.

The snoozes are in the app's records (records-decision-5), through a channel of
their own: a file per kind of state was too much for a choice about one screen,
a row beside the rest is not. They were in the window's `localStorage` before
2026-12-25, which only the window can read, so the window hands those over the
first time it finds none in the records. A second screen keeps its own.

## manager-decision-5: A project's row is a fleet line, not its panes' alerts

A project's row says its workers by state, its cards not started and in progress,
its open pull requests with their glyphs, its five-hour tokens and its last
event (`fleet-row.ts`), in fixed columns. It used to say `1 waiting` or
`nothing waiting`, a pill per column but Done, and three token figures.

What a pane wants is Needs you's, which lists it oldest first with what it
asks; saying it again on the row added nothing. The row counted Todo, Doing and
Review until 2026-12-29 and left Backlog out, as what nobody is doing. By name,
a board with Ideas and Building counted nothing, so it counts by type now, and
Backlog is in the not started count (board/column-workflows-spec.md, 6). The week and all time left
it: the status line says the week against the cap, which is what the fleet is steered by.

The roster's seven worker states fold into four glyphs, because a row read at a
glance tells four things apart, not seven: stalled is still working (Needs you
says it is stalled), limited is a pause, blocked is asking, done is idle. A
worker's pane ringing is asking before the roster's next sweep says so. Main
and a plain shell are not workers and are not counted.

## manager-decision-6: The away line counts from the last long look, by the page's own draws

`While you were away` counts from the end of the last time the manager page
was on screen for five minutes or more (`away.ts`). A look is a run of the
page's own draws with the window visible: the page is drawn at least every
half minute while it is in front, so a gap of 90 seconds ends one. The mark
moves on the first draw after the gap, to the last moment of the look before
it, and never during a look, so the counts do not reset under someone
reading them. Nothing tells the page it was left; a hook on every page change
would have been one more door to keep in step, where the draws already say it.

The mark and the look under way are kept in the window's `localStorage`, as
the snoozes are (manager-decision-4). A look the app quit in the middle of is
ended by the first draw after the restart, so the mark lands where it was
last seen, not where the app started.

The counts come from what the app already reads: a Done card's last change
for merged and Done, a pull request the sweep saw turn red for CI failed, a
pane still asking for asked. No history of events is kept, which is why a
question answered since is not counted.

## manager-decision-7: The selected line's detail is a preview column, not a block under the row

The general section's lists sit on the left and the selected line's detail in
a column on the right (`preview.ts`): a question with its numbered answers, a
card's column and flight line, the checks a red pull request failed on, a
pane's last lines, a project's waiting panes. It used to be a block of five
lines under each asking or dead pane's row, with Recent activity in the right
column.

The block was drawn under every alerting row at once, so two asking panes
pushed the projects below the fold, and a card or a pull request had no detail
at all. One column for one line costs a single read of one screen. Recent
activity went: the arrows never reached it, and each project's row already
says its last event.

Right goes into the preview only when it has answers to walk, so Up and Down
keep meaning the list everywhere else; a digit still answers from the list.

## manager-decision-8: The Queues section stays beside the status line's queue row

The status line's expandable row (`queue-fold.ts`) lists the starts waiting
and the jobs running or waiting, with why each waits: the live half of the
Queues section. The section stays, because the row is only that half. It
alone keeps the finished jobs, how each ended (`exit 2` in red), the log Enter
opens, and the withdraw key that unqueues a start or cancels a job of any
project. The row is read at a glance from the landing page and holds no
selection, so none of those fit on it without turning the status line into a
second list the arrows walk.

## manager-decision-9: A project's panes and worktrees are walked in the preview, not under its row

Enter on a project moves the keyboard into the preview, which lists the
project's terminals and then its worktrees (`projectMembers`); the walked one
takes Enter, a typed answer and the remove key as its row under the project
did. The project list is one line per project and nothing else. It used to
open a project's panes under its row, with every worktree always drawn under
it, open or shut.

Seven projects with their worktrees always drawn made the fleet table a tree
again, pushing the away line below the fold; and the preview column already
held one line's detail, so the rows under a project were a second place for
the same thing. The cost is the table's columns: a pane's line in the preview
is one string (name, state, age, tokens, memory), a worktree's its card and
whether it is dirty, with the branch and size moved to the status bar, and the
mouse's Remove button is gone; the remove key and the worktree dialog remain.
The keyboard is held on a pane or worktree by its key rather than its text,
because the line's age changes every half minute.


## manager-decision-10: Pages are Markdoc with Vega-Lite charts, and the old first section stays as Overview

The manager's pages are Markdoc files with Vega-Lite charts in a
` ```vega-lite ` fence, picked by research card 79ad12b7 and the user
(2026-12-23): Markdoc is Markdown first, holds no code, validates a page
against the app's own tags with line numbers, and renders to HTML without
React; Vega-Lite is a declarative JSON spec that runs without eval through
`vega-interpreter`. MDX, Obsidian's dataviewjs, Evidence, Observable and Quarto
run code from the page; Adaptive Cards, A2UI and the dashboard configs are JSON
or YAML with no prose. Every gap (task items, tick-to-ask, live blocks, progress,
stats, reminders, buttons, callouts) is a Markdoc node, annotation or tag, never
a syntax of the app's own.

General is the first page, and the list that was the first section is kept as
the second, named overview, rather than deleted: the next-thing key, answering
a pane from its row, the close key on a selection and the worktree remove key
all live in it, and nothing on a page replaces them yet. It sits under
More since the tabs were ordered (manager-decision-11).

## manager-decision-11: Terminal, browser, the pages, then More; command and notes gone

The person uses the manager mostly for its terminals and its browser, never used
the command and notes sections, and wants the feedback and the log reachable but
out of the way (2026-12-23, card 4a0750a8). So the strip is terminal, browser,
the pages, then More. They may want the pages first later: the order is the rows
of `TABS`, and the keys, the strip and the ends all follow it.

The card names queues, feedback and log for More and says nothing of the overview
and the board. Both are kept, under More too: the next-thing key, answering a pane
from its row and removing a worktree live in the overview, and the board key lands
on the board.

Every tab is walked by the same two keys, so the terminals and the browser, left
out of the walk before, are in it:

- In the terminals the pane keys keep Alt+H and Alt+L, and step on along the strip
  only when there is no pane that way. A second pair of keys for the tabs would be
  one more to learn, and taking the pair would leave no key between main and its
  workers.
- In the browser the web page gives up Alt+H, Alt+L, Alt+R and Alt+E, on the
  manager's browser only. A page that uses one of them as an access key loses it
  there; a project's browser keeps them all.

More is a tab with a list rather than a menu that floats: a list is walked like
the queues are, and going back to it needs no key of its own.

## manager-decision-12: In the v3 look the manager keeps what it says, over what the mockup left out

The mockup of the v3 look (card a8c7f3db) was drawn before some of what the manager now says, so
where the two differ the manager's words stay and the mockup gives only the look:

- A project's cards stay two figures, by column type (manager-decision-5), not the mockup's three
  circles. Each is the type's glyph and a number, the words its tooltip.
- The week's bar keeps green, red, grey and blue. The mockup's is grey, which here already says the
  reading is old: a healthy fleet would look like a stale one.
- The preview is a panel as tall as the screen, and shows a card as the card's window does: column,
  priority, person, project, branch, pull request and the checks that failed. They are rows to read.
  Pressable ones would add Tab stops and change what Right walks into.
