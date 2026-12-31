# Board

A project's kanban board under Ctrl+B, kept in `.dashboard/board/`, one file per
card: cards with priority, notes, subtasks, a comment trail, a branch and a pull
request, in To do, Doing, Done and Cancelled, or any other columns. The
`board` command writes the same files, so an agent can work its own card. A card file is a Markdown
page with YAML front matter, named by its short id and title: `cards/<id8>-<slug>.md` while open,
`archive/<YYYY-MM>/<id8>-<slug>.md` from the month it finished. An old `cards/<id>.json` is still
read, and the next write converts every one (board-decision-11). A project the app has not written
to since still keeps `.dashboard/board.json`; it is read as it is, and the next write moves it into
the folder (board-decision-1).

## On screen

What each screen does, in full. The help dialog keeps only a short
blurb for it; this is where the rest lives.

A kanban board kept in .dashboard/board inside the project, a file per card. Every change is
written straight to disk, so there is no save key and undo is the only way back.
A write carries only what you changed, laid over the file as it is at that
moment, so a card an agent moved a second ago stays where the agent put it.
The file is re-read each time you enter the board, and again while you are
looking at it if something else writes it — an agent running the board command,
or a hand edit — with your selection left on the card it was on and a box you
have open left open on that card, still holding what you have typed. If the
write took the card away, the box closes rather than moving your text onto its
neighbour. A card you have open follows the write too: its subtasks redraw as
they land, a subtask you are half-way through naming keeps what you have typed,
and the card closes if the write took it away.

A card can be a subtask of another card: it stays an ordinary card in whatever
column you put it in, shows a badge naming its parent, and counts towards the
bar on that parent. A card also carries the branch and pull request its work is
on, which you type in, and the dates it was written and last changed, which the
app keeps for you and shows when you open the card.

A card says who is working it: the person whose Dashboard took it and the agent
there, `naeemba on terminal 3`, on a line of its own on the card, as `Worked by`
in its window, and after the branch in `board list` and `board show`. The board
is shared through the repository, so this is how one person sees which cards the
other's agents have. Handing a card to an agent (a ship, `pane run --card`, a
restore) writes the checkout's git `user.name` as the person, cleared when git
has none, and the pane's name as the agent; a review's pane does not, since a
reviewer is not who the card belongs to. a edits the person on the board;
`board set <id> --assignee <person> --agent <name>` sets either, an empty one
clears it, and an agent of main's own work writes `--agent main`. The name stays
when the card lands, so Done says who did it. A ship of a card another person's
name is on is refused unless it comes out of a finished or cancelled column,
saying whose it is and that clearing its assignee lets it ship
(board-decision-12). The move to
Ship is refused with it, before it is written; a card the board itself moved
there goes back. `pane run --card` and a restore take another person's card
over without asking.

A card also keeps a comment trail. The description is the one field you edit in
place; everything said about the card as the work goes on is appended to the
trail instead, so an agent recording what it found cannot take out what you
wrote. The card says how many there are, opening it reads them oldest first, a
click on that count opens the card scrolled to them, and c writes one — from
the board or from the card. Text that starts like one of the app's own lines about a pull request,
such as "Pull request #12 merged", is refused there and by `board comment`: the app reads those
lines as its record. The box stays open with your text, and if you clicked away, c on that card
brings it back.

A card can be planned for a milestone, a free name such as `2.85`, where one slash makes a parent
and a child: `v3/alpha` and `v3/beta` under `v3`. It is one line in the card's header, `milestone:
v3/beta`, so it reads without the app, and the board knows nothing of versions, tags or branches: a
milestone is only a name (board-decision-13, board-decision-14). A card with none is unplanned. The
card window's Milestone row sets it from a list of the names already on the board, with a row for a
new one; X marks cards and G gives every marked card, or the selected one, a name at once, one
undo step, or takes it away when one of them has one; `board add` and
`board set <id> --milestone <name>` set it, an empty name clears it, and
`board list --milestone <name>` lists one milestone's cards, a parent's children's too. YAML reads a
hand-written `milestone: 2.80` as the number 2.8, so a name ending in 0 is quoted by hand.

The board's top row holds, on its left, the milestone switcher and the shown milestone's status
line, and on its right search, sort, filter and Display, each with its key, as the settings have it,
on its tooltip. A column is never narrower than 280px, so a card's text stays readable: with less
room, as beside main, the columns scroll sideways and follow the selection. A card
an agent changes leaves them where you scrolled them, unless it moved the selection to another
column. The columns show only the shown milestone's cards: each open milestone, a parent with its
children under it, then `unplanned` and `all`. M shows the next and Shift+M opens them as a list the
arrows walk, with each one's open cards counted; a click on the switcher opens it too. The status
line says how many of the milestone's cards are Done of all but Cancelled, how many need you (the
cards `needs me` keeps, below), and the next card, the top of the last not started column, To do on
a new board; a parent sums its children. Narrow windows cut the status line, never the switcher. `n`
under a milestone plans the new card for it, and a card that leaves the shown milestone says so, as
does a card key in a column with none of its cards. The list also closes the shown milestone, which
leaves the switcher, its children with a parent, and lists the closed ones to reopen; a closed
milestone's cards stay under `all`, `/` and `f`, whose text matches a milestone's name. A card
picked with `/` outside the shown milestone switches to its own, or to `all` for a closed one. The
view and the closed milestones are this machine's, remembered per project in the window's storage,
so nothing is added to the project; a remembered milestone no longer on the board shows `all`.

The board command puts a card in Backlog when it is not told a column, and on a board without one,
as a new one is, in the first not started column. On a board with Backlog and Todo, a card waits in
Backlog until somebody picks it, and Todo holds only what has been picked.

### Which columns a board has

Any, with any names (board-decision-22). A new board has the four above, with a type each and
nothing else, so moving a card on it starts nothing (board-decision-35). The app adds none to a
board that leaves some out. Shift+N, or the + after the last column, adds one,
[empty or from an example](#a-new-column-from-an-example), and a column's
[form](#a-columns-settings-in-a-form) renames, moves and deletes it (board-decision-34).

Until 2026-12-30 a new board had seven: Backlog, Todo, Ship, Doing, Review, Done and Cancelled. One
made then keeps them, and so does a board folder with cards in it whose files name no column.

`.dashboard/board/columns.json` names them in order. To take one off by hand, remove its name there
and its entry in `column-settings.json` (below): a name left in either file is still a column. The
next sync takes it off for everyone.

A card whose column the board does not have is shown all the same, in a column of that name after
the others. That column is in progress and starts nothing, even one named Ship or Review, is written
to neither file, and is gone once its last card has moved. So a column renamed by hand keeps its old
name beside it until its cards are moved over. The `board` command puts no card in such a column. On
the screen you can, and it then stays until that card has moved too.

What the app does by a column's name works on a board with that column, and not on one without:
moving a card into Ship starts an agent, a card in Review is reviewed, and a pull request moves its
card to Review, Done or Doing. On a board with Ideas, Building and Shipped a pull request moves
nothing, unless a column says that it does ([below](#columns-pull-requests-bring-cards-to)): every
agent is told so, and main moves the card into Shipped once it has merged.
`board review` refuses there, naming the missing column.

An app from before column types puts Backlog, Ship, Review and Cancelled back, empty, whenever it
saves. This one leaves them out again once every other column has an entry in
`column-settings.json`, as after any save of its own. So when you write an entry for each of your
own columns by hand, write one for each of those four you want to keep as well: listed in
`columns.json` alone, all four there and empty, they are taken for the older app's.

### What a column is

Every column has a type, and the app asks it wherever it treats a card as waiting, done or
cancelled; a column's name says nothing about that (board-decision-21):

| Type | A card in it |
|---|---|
| `not started` | Waits: the subtask bar draws it as not begun, and the manager counts it so. A milestone's next card is the first in the last of these |
| `in progress` | Is under way, and counted so by the manager |
| `finished` | Counts as finished in its parent's progress, its milestone and the manager, moves only by dragging, and is filed in the archive |
| `cancelled` | Will not be done, and counts in no milestone total |

A board with Ideas, Building and Shipped, Shipped of the type `finished`, so has finished cards.
On a shared board, update everyone's app before renaming Done: every save by one from before column
types takes the cards of a finished column of another name out of the archive, and they are filed
again by their last change, not the month they finished (board-decision-21).
The types are in `.dashboard/board/column-settings.json`, by the column's name:

    {
      "$schema": "https://raw.githubusercontent.com/naeemba/dashboard/main/docs/board/column-settings.schema.json",
      "columns": {
        "Building": { "type": "in progress" },
        "Shipped": { "type": "finished" }
      }
    }

Nobody has to write it: a column with no entry has the type its name says, Backlog and Todo
`not started`, Done `finished`, Cancelled `cancelled` and any other `in progress`, and the next
write of the board saves that. A column written only here is on the
board too, beside the ones it stands between here. An editor that knows JSON schemas marks a mistake
as you type it.

A mistake in one column, such as `"type": "finishd"`, is written in red over that column with the
file and the field, and the column keeps the type its name says. A card moved into it stays there
and starts nothing, a move into Ship or Review saying why, until the entry is mended. Until then the
app does not follow its cards' pull requests, start their reviews or remove their worktrees. When
this file or `columns.json` cannot be read at all, one line above the columns says so, and no column
starts anything. Neither is ever written over in that state, and the `board` command refuses to
change the board.

### A column's settings in a form

`O` on the board opens the settings of the column the selection is in, and so does the gear on a
column's heading (board-decision-33). The form has the column's name and place and every field this
page names below: the type, the instruction with its agent and model, where the card goes, and the
three pull request settings. Only the name and the type have to be set; every other field can be
empty. A new column has the same form, its name first.

| Key | Does |
|---|---|
| Up, Down | Walk the rows |
| Enter, Space or a click | Changes the row: a list, a switch, or the box for a text |
| Escape in the box | Ends the typing and keeps the text; so does Enter for the name, and for the instruction it starts a new line |
| `S`, or Save (Add for a new column) | Saves everything at once |
| Escape, or Cancel | Closes the form, asking first when something was changed |

- Nothing is written until you save. `u` on the board then takes the whole form back.
- An instruction you wrote in the form counts as read on this computer. So does a new agent or model
  for one you had read. A text with characters the box cannot show is still shown before its first
  run.
- A pull request setting that another column has says so on its row, and saving takes it from there.
- The agents are the ones the app knows, each with what stands in its way: not installed here, not
  signed in, cannot start, or still looking for its models. The one the column has is always listed.
- A model not in the list can be typed. Once the list of agents was open, the Model row says when
  the chosen agent starts nothing without one, and the list then offers no "the agent's own".
- Saving mends a value the column could not read, such as a misspelt type. A mistake that saving
  leaves, such as a field this version does not know, is in red over the form.
- What was written to the column while the form was open stays, but for the fields you changed.
- A column only a card names has no form, nor has the manager's own board, nor any column while one
  of the two files cannot be read.

#### Main sets up a column

Ask main for it: "add /review-pull-request to the code-review column". Main has one command, also
the MCP tool `board_column_set` (board-decision-38):

    board column set "code-review" --instruction "/review-pull-request" --pass QA --fail Doing

- It takes every field of the form: `board column --help` lists them. A field not named stays as it
  is. An empty value clears an instruction, agent, model or target column; a pull request switch
  takes `on` or `off`. A column the board does not have is added, last unless `--after` says where.
- It refuses what the form refuses, and a value the form's lists do not offer: a pass to a column
  the board does not have, say. A model is not checked, as in the form.
- It says whether the column was added, changed or already so: a misspelled name adds one.
- It answers with what the change ends or begins, in the form's words where it has them: what the
  old name did, an agent that needs a model, pull requests that no longer go by the columns' names,
  the column a pull request setting was taken from, and another column whose settings no longer
  hold, such as a While it works that names a column now finished.
- An instruction set this way is shown to you before its first run, unless you had read that text.
- `--project <name>` sets up another project's board.
- A worker is refused. You can run it in a terminal of your own.

#### A new column from an example

Shift+N, or the + after the last column, first lists what the column can start from
(board-decision-35). The arrows walk the list, with the text of each beside it, and Enter or a click
takes one. Escape adds nothing.

| Start from | Column | Its agent |
|---|---|---|
| Empty column | No name yet | None: cards are moved by hand |
| Building a card | Building | Builds what the card asks for, and opens a pull request |
| QA | QA | Tries the change as a person would, and changes no code |
| Review | Review | Reads the change for mistakes, and changes no code |

- The form then opens with the name and the instruction filled in, in progress, to the right of the
  selected column. Nothing is on the board until you press `S`.
- The text is yours: change it in the form, now or later. It names no skill and no agent, and says
  when to pass and when to fail. A later version of the app changes no column made from it.
- When the board has a column of that name, the name is left for you to type.
- An example sets nothing else. Say in the form where a pass and a fail send the card. Without that
  it stays, and is in what needs you, unless its pull request opened during the run and the board
  has [a column for those](#columns-pull-requests-bring-cards-to), such as Review: the card then
  goes there once the run ends, and a review can start. A card from Building does. One whose pull
  request was open before the run stays, as a card in QA usually does: name a pass column there.

#### Rename, move and delete a column

- **Name.** Its cards and every setting that names the column go along, and so does a run of it,
  queued or at work (board-decision-34). A name another column has, in any case, is refused.
- **Place** is the column it stands right of, or first.
- **Delete this column**, the last row, asks first and names the settings that point to it, which
  are cleared; the status line names them again after. Refused for a column with cards, those not
  shown counted, for one with a run whose card sits in another column, for one with a ship sent
  from this screen that is not back yet, and for the last column.
- What the app does by the names Ship, Review, Doing, Done and Backlog ends with another name, or
  with the column. The Name row and the question before a delete say so.
- `u` takes any of these back whole.
- A column renamed in the files by hand is not followed by its cards (above). Do it here.

### A column with an instruction

A column can say what an agent does with each card that enters it, and where the card goes after
(board-decision-23):

    "QA": {
      "type": "in progress",
      "instruction": "/qa Check that the change does what the card says.",
      "pass": "Review",
      "fail": "Doing"
    }

A card that enters QA starts a run: a new agent, on the card's branch in its worktree, both made if
missing. It gets the instruction, the card with its comments, and the command that reports its
result. It reports once, with `board result <id> <pass|fail|question> "<reason>"`. The reason goes
on the card as a comment, and the card goes to the column named for that result, which may start a
run of its own. What the agent writes in a message moves nothing.

- These fields are all optional. With no `instruction` the column starts nothing. With no column
  named for a result the card stays, marked passed or failed, and is in what needs you. A pull
  request opened during the run then takes it to
  [the column for those](#columns-pull-requests-bring-cards-to); one open before the run does not.
- An agent that stops without a result is asked for it once, after a turn you typed too. If it stops
  again, or its pane is gone, the run has ended: the card stays, marked, and main is told.
- A question ends nothing (board-decision-25). The card stays, and the question is in what needs
  you: Enter there goes to the agent's pane, where what you type is the answer. The same agent goes
  on and reports again. It waits as long as you take, over a restart too, and also when you move the
  card on, until a run of the new column takes its place. A run that cannot start leaves it there,
  unless it had closed the agent already. Interrupt the turn of your answer, and once the agent is
  idle, a minute after the answer at the earliest, the question is shown again.
- On its second fail in a column the card stays there and waits for you, with both reasons. Before a
  seventh run in a column it waits too, and nothing starts. A pass in that column
  clears its fail but still counts as a run. Your moving the card on the board starts both counts
  over. A `board move` does not: the app cannot tell yours from an agent's.
- The result is the agent's last step: its pane closes after the turn it reported in, even one you
  typed. The next agent sees nothing of that conversation, so the prompt has the agent first put on
  the card what it tried, what it saw and, on a fail, what has to change.
- The card's next run waits in the queue while an agent is at work on the card, or while its
  worktree has uncommitted files. A ship waits for the run to be over. `pane queue` says which it
  is.
- Any move made in this app starts a run: yours, an agent's `board move`, a pull request's, another
  run's result. Reordering inside the column starts none, and neither does a move that came from
  git, so on a shared board only the app the move was made in starts one.
- A run counts towards the worker limits and waits in the queue like any start
  ([workers](../workers/README.md)).
- Ship and Review run their instruction when they have one, in place of what their names start.
  A pull request that opens still moves its card to Review, once no run is on the card.
- A start from Ship, from the review or by `pane start --card` moves the card to Doing without
  running Doing's instruction: an agent is on the card already.

Three more fields say how the column's runs work, each optional too (board-decision-32):

    "Ship": {
      "type": "in progress",
      "instruction": "Build what the card says and open a pull request.",
      "working": "Doing",
      "agent": "claude",
      "model": "opus",
      "pass": "QA"
    }

- `working` is the column a card sits in while its run works. A card you drop in Ship moves to Doing
  once its agent is up, and Doing's own instruction does not run. The result still goes by Ship: a
  pass moves the card to QA. A run that ends without moving the card puts it back in Ship, marked
  there, or tells main why it could not. A merge does not: it leaves the card where its pull request
  puts it.
- A question leaves the card in Doing. While Ship's run is on, `Shift+R` there is refused.
- `working` cannot name a finished or cancelled column: its card would count as done, and its pane
  would be closed.
- `agent` is `claude`, `opencode` or `antigravity`, and `model` one of that agent's models, as the
  agent names it. With no `agent` the project's workers' own runs, and a `model` alone is a mistake.
- The agent is held as your rules hold a worker ([agents](../agents/README.md)): Claude runs on its
  screen where your workers do, and any other agent, or Claude where your workers run in the
  sandbox, runs in the sandbox. Your setting for every worker's model still wins over the column's
  for a Claude screen.
- An agent that cannot start, because it is not installed, not signed in or has no such model, is
  told on the card. No other agent takes its place.

A card says on one line which column's run it is in (board-decision-26): at work, starting, waiting
for a place with the limit it met, or waiting for something else, such as files nobody committed or
a card's agent that is still at work. What waits for you is in red: a question, a permission its
agent asks for in its pane, an instruction to read, or a run that ended here. A card moved on while
its run works still shows that run.

`Shift+R` runs the column again on the card, and so does a click on `Run QA again` on that line
(`Run QA` on a card with nothing to say of a run). A click anywhere else on the card opens it. The
run is a new one, through the same queue, and starts the counts of runs and fails over as your
moving the card does. It is refused, with the reason, while the column's run is on or waits in the
queue, while its agent waits for your answer, while a move of the card is still being finished, and
in a column with no instruction.

Moving a card to another column while its run is at work asks what becomes of the run
(board-decision-27), whether you move it by key, by dragging, in its window, with `d` or with undo.
The arrows and Enter, or a click, take an answer, and Escape leaves the card where it is.

- **Let it finish**: the card moves and the agent goes on. Its result is still a comment on the card
  and moves it no more, also when you put the card back meanwhile. The new column's run waits for
  it, a question of it included. Move the card once more to go past that question.
- **Stop it**: the card moves and the agent closes. Files it has not committed stay in the card's
  worktree, and the next run waits for them as it does for any.

A run that waits in the queue, is only starting or asks you something is not asked about. One that
is starting gets no agent once its card has left, and one whose agent was already on its way is left
to finish. A `board move` is refused while a run is starting or at work, and says so: its result
moves the card, or you do. Once a run was left to finish, the refusal says to move the card when it
is over.

After a restart a run goes on. Its agent comes back in its pane, and when the restart ended its turn
the app tells it to finish that work and then report. A run that waits in the queue still waits
there, and one whose agent was just being started is started again.

An instruction runs only once you have read it on this computer (board-decision-24). One that is new
here, from git, from an agent or from your own edit of the file, is shown once. One you write in the
[form](#a-columns-settings-in-a-form) is not:

- The first card that enters the column waits in the queue. The card says so, main is told, and the
  card is in what needs you. If you moved it yourself on the board, the text opens by itself, unless
  you pressed another key since: that key was meant for the board.
- `I` on the card, or a click on that line, opens the text. Enter lets it run on this computer from
  then on, for every card. While there is more below, Enter shows that first. Escape starts
  nothing, and the card goes on waiting.
- A changed text is a new one, and so is the same text in another project. The agent and model the
  column names are shown under the text and count as part of it.
- A character that draws nothing is written out, like `⟨U+200B⟩`, so what you read is what the agent
  gets.

A run on a branch that an agent in the sandbox worked on is in the sandbox too, whatever the
project's workers run on. If the sandbox can't hold it, for example with `bwrap` not installed, the
card waits and says why. Run the column again, or move the card out of it and back, to start it all
the same, outside the sandbox. A card another run or a pull request
moved there always waits.

### Columns pull requests bring cards to

Three settings of a column, each `true` on one column at most (board-decision-28):

| Setting | Cards come to the column when their pull request |
|---|---|
| `pullRequestOpened` | opens. A card in this column is in review |
| `pullRequestMerged` | merges |
| `pullRequestClosed` | is closed without merging |

    "Checking": { "type": "in progress", "pullRequestOpened": true },
    "Ready to release": { "type": "in progress", "pullRequestMerged": true },
    "Released": { "type": "finished" }

Here a merged card waits in Ready to release until you move it to Released. A board with any of the
three goes by them alone, and what no column has moves nothing: above, a closed pull request leaves
its card where it is. A board with none goes by the names Review, Done and Doing
([below](#the-column-follows-the-pull-request)). When a card moves, and that it moves once, is the
same for both.

- While a run is on the card, or waits in the queue, a pull request that opens or closes moves
  nothing. A run that ends without moving the card lets it move then. A result that moves the card
  is the only move: Doing passes to QA, and the card stays in QA though its pull request is open.
  Your moving the card past a run at work counts the same.
- A merge ends the card's run at once and closes its agent, wherever the card goes. The card's
  other worker closes too, or is kept for the reasons `pane landed` keeps one
  ([workers](../workers/README.md)), such as one in the middle of its turn. One with background work
  running is kept too: it may be the `pr land` that merged. What was queued on the card before the
  merge is dropped, and a card that waits for it with `--after` starts. Moved back before the column
  for merged ones, the card is at work again: its new worktree stays, and a card queued `--after` it
  then waits.
- With two people's apps on one board, the one with the card's worktree makes a move that starts a
  run. An app without it leaves the card for five minutes, and for good when somebody else is on the
  card. It also leaves an open or closed pull request of a card in a column with an instruction,
  which can be on a run the app cannot see. A card in a column that another one names as `working`
  it leaves for the five minutes, and for good when somebody else is on it. Moved after them, while
  its run still works, the card stays there: the result moves nothing, so a pass skips the column it
  goes to, and main is told.
- The app's own review starts only when the column for open pull requests is named Review and has no
  instruction. `board review` runs one where the card is, without moving it.
- The same setting on two columns, or a value that is not `true` or `false`, is written in red over
  the column, and no pull request moves a card of the board until it is mended. It then does.

### A card that will not be done

A card that will not be done is kept, in the cancelled column. `d` on a card moves it there, a move
like any other that undo takes back; only `d` on a card already in one, or on a board with no column
of that type, deletes it, with its subtasks, after the confirm. Its
subtasks stay where they are. Entering Cancelled starts nothing, from the board or from `board move
<id> Cancelled`, and a card leaves it like any column, by key too (board-decision-4). A cancelled
card is never pulled into Review, and its worktree stays, even once its agent has opened a pull
request, until the worktree dialog removes it. `d` on a card in Done asks and then deletes it, since
no key moves a card out of Done. Most of what treats Done as finished treats Cancelled the same: the
manager's column counts leave both out, the subtask bar counts both as finished, a pane working a
cancelled card is not stalled, and the release notes' What's new lists only Done.

A column named Ship starts work. A new board has none, and gets one when you add a column of that
name. Moving a card into it — Shift with either arrow, a drop from either side, or
`dashboard board move <id> Ship` — hands it to an agent, and
`dashboard board ship <id>` does the same without the move, taking `--model`, `--effort` and
`--mode` for the agent as `pane start` does ([workers](../workers/README.md)). The command answers
only once the project's packages are installed in the card's worktree, minutes for a cold `npm ci`,
so main gives it the Bash tool's longest timeout (`LONGEST_BASH_MS`) as it does
`pane run --worktree` ([workers](../workers/README.md)). `board review <id>` and a move into Review
wait for the same install, since a review makes the worktree again, and the board's usage says so. A
card in Done moves only by dragging it: Shift with an arrow on it is refused with an error naming
the card, since the highlight may be on the wrong one (board-decision-3). The app refuses, naming
the files, if the project has a tracked file changed outside .dashboard/ (an untracked one is no
matter, ship-decision-10), fetches and branches off the project's base branch, makes a worktree in a
folder beside the project, and starts an agent in a worker that is sitting at a prompt with nothing
running in it, or in a new worker when none is. The agent is a Claude screen in that pane, as a
worker main dispatches is, except on Windows, where it is Claude Code in the terminal; the review
pane below is the same (workers-decision-8). Main is never taken. A pane still standing in an
earlier card's worktree is taken last, since its transcript is still on screen.

Only what is in the foreground counts as running, and the pane it takes is
restarted in the worktree: a line you typed but never submitted goes with it,
and so does a job you put in the background — a pane where you ran npm run dev &
is a pane at a prompt as far as the ship can see. Leave a long job in the
foreground and the ship steps around it. That last part is unix only: on Windows
nothing about the foreground can be read, so a pane is held back only while an
agent is working in it and a job of yours in the foreground is taken like any
other.

A pane whose shell is still starting is free (docs/panes, its scenarios).

Nothing you have written on this board is touched — the branch gets its own copy
of the file. The card goes back to where it was once the ship works, carrying a
line naming its branch and its pane — a column here says what has been merged,
not what is in flight, and the work stays on its own branch until the pull
request lands. It goes back to its own row with a new date, which the git sync
needs to tell the move from git putting the file back; where the board cannot be
synced, the card's file is then left changed (board-decision-5). A
card already in flight cannot be shipped again; its badge says where the first
one went.

A column named Review takes the cards whose pull request is open, wherever it
stands, unless the board has
[pull request settings](#columns-pull-requests-bring-cards-to). A new board has no Review column,
and gets one when you add it; without one the card stays where it is when its pull request opens.
Review is the one place a column here is not about what has merged. Once an agent has written a pull
request number onto its card and gone quiet — the number alone is not enough, since it keeps working
after it pushes that, and taking its folder away mid-run would take the work with it — the card
lands in Review, the worktree the work was written in is thrown away, and a fresh one is cut from
the same branch in the same folder with a pane that reviews the pull request and merges it. The
badge reads reviewing while that runs, and the card reaches Done when the pull request is merged.

Once it is in Done and no pane has a shell left in it — opened there, moved
there with cd, or running a program it started there — the worktree is removed
and the branch kept. An editor opened on a file in it from another folder does
not count, so save it before the last pane leaves. When the app cannot tell
where a shell is, because a network drive has stopped answering, the worktree
waits until it can. The review pane stays open until you close it, so you can
ask the agent about what it did; the worktree goes a few seconds after you do.
If git refuses, because something in it is uncommitted, the card says so and the
worktree waits for you on the worktree list. A card already past Review is never
reviewed again.

With the settings screen's Review loop row off (`review.autoLoop` in settings.json), a card whose
pull request opens is moved into Review and waits there. Moving a card into Review yourself, with
Shift and an arrow, a drop or `dashboard board move <id> Review`, starts its review loop whatever
the setting, and so does `dashboard board review <id>`. On a branch that an agent in the sandbox
worked on, only these start one: the app holds its own back and says so on the card
(workers-decision-26). A start that finds no pull request on the
card asks gh for it first, as the pull request sweep would on its next check, so the review of a
pull request opened a moment ago is not refused. A card with no worktree, no pull request on its
branch (it moves the card into Review once one opens, and the refusal says so), an agent still
working, a card gone from the board, or a card already past Review is refused, and the status bar or
the command says why. What entering a column starts is one table for the board, the command and the
app (docs/actions). The card lands in Review either way, and carries a comment when the worktree
could not be swapped, since nothing was waiting on screen to be told. Something left uncommitted in
it is the one of those that mends itself: git will not give up a worktree with a change in it, so
the app asks again every few seconds and the review starts on its own the moment that change is
committed. Every other reason is asked once and the comment is the end of it.

### The column follows the pull request

Nobody has to move a shipped card: the app does it (board-decision-6). This says it by the names: on
a board whose columns have the settings above, those columns stand for Review, Done and Doing.
Handing a
card to an agent, by a ship, the review, `pane run --card` or a restore at
launch, writes its branch on it and moves it into Doing, unless it is in Doing
or past it already. From then on the
app asks `gh pr list --head <branch>` about it, on the login shell's PATH, one call per card, when
main receives a worker's report, when the board is shown, and every minute, and records the number
it finds. On a project whose remote's host does not name github it asks
`glab mr list --source-branch <branch>` instead, and records the merge request the same way, its iid
as the number (ship-decision-5, `merge-request.ts`); its glyph is read from the merge status alone,
which says running and mergeable but not a failed pipeline. Which of the two it asks is found once
and kept for ten minutes, or until the one asked cannot answer, so a remote moved to another forge
can take that long to be followed there. What the answer does:

- open: the card goes into Review, as the app's own move, so the review loop
  starts the way it does when the sweep moves it (autoLoop decides). A card in
  Done goes back to Review every time while its pull request is open: Done says
  merged.
- merged: into Done.
- closed without merging: back to Doing from Review or Done; from anywhere else
  the line is written and the card stays, without `; moved to Doing`.

Each of those is said on the card when it differs from the last line about that
pull request, naming the pull request, its title and its link
(`Pull request #12 opened: …`), and the move is made only then, so a card you move on afterwards
stays where you put it. A pull request closed and then reopened counts as opened again, since the
last line about it is the close. Only a project's own board is followed: a worktree opened as a page
is not, so its tracked card files stay clean. An open pull request is preferred over a newer closed
one on the same branch, so a second pull request after a closed first is followed. Asked about: a
card with a branch, on its card or its worktree's record, that is not in Cancelled, whose merge is
not on it yet, and that, if it is in Done, changed in the last day. A card with no branch, a
research card, is never asked about; main moves it as before. After the number the card shows one
glyph from the same answer (board-decision-9): ◌ checks running, ✗ a check failed, ✓ approved, ●
mergeable, ◆ merged, in that order of what wins. An open pull request conflicting or waiting on a
review shows none. The glyph is held in memory with the pull request's address, which the card's
window links, not written on the card, so a restart shows none until the next check; merged is read
from the card's merge line, since a merged card is never asked about again. A card gh has not
answered for since the restart (merged, a day in Done, Cancelled) is linked by an address built
from the project's web address, asked of `gh repo view` (or `glab repo view`) once per project and
kept until the app quits. It also keeps when that
status was first seen, which the manager's Needs you ages a red pull request from, and whether it
turned while the app watched rather than being found at the first check after a restart, which the
manager's last event reads; `board:peek`
answers the glyphs beside the board for it. `gh` missing, logged out or offline moves nothing and
writes nothing, and logs one warning per project (`board` kind) until a check goes through. A board
shown again within 30 seconds of the last check asks nothing.

A board too long to read is searched rather than walked: / opens a box over it,
typing narrows the list to the cards whose titles match and then the cards with
the word written on them somewhere — in a description or in the trail, with the
line it was found on beside the title — and Enter puts the selection on the one
you picked, where every other key works as it always does. Each row carries the
card's column and priority as chips, when it last changed, and its pull request
or else its branch; the highlighted card's description shows beside the list.
Opening it and typing nothing lists the live cards, those in progress first
(Doing, Review, Ship, then the board's own), then those not started, then the
20 most recently changed in Done and
Cancelled; typing reaches the rest, live cards ahead among equal matches.
Picking a card the filter hides clears the filter.

A board too messy to read is filtered instead: f, or the filter button, opens a
list of quick filters and then every field a card has. The quick filters are
`needs me` (in Review with no pane reviewing it, worked by a pane asking you
something, or with a failed check), `running` (a pane holds an agent on it) and
`changed today` (since midnight). Every filter that is on must hold, the quick
ones with the fields and with the milestone shown. The fields are words in its
title, description, trail or branch; its priority;
whether it is a subtask or has them; whether it has a branch, a pull request or
comments; and when it was written or last changed. The arrows walk the list and
Left and Right change a field, and the board behind narrows as you choose. Cards
that do not match are hidden, each heading counts what is shown against what is
there, and the filter button says what the filter is, with how many filters are
on and a ✕ (Shift+F) that resets it. A card you change so that it no longer
matches stays until you move off it, so the next key still acts on it, and the
status bar says it is hidden. The filter and the sort are kept per project, in
the window, until reset. While one is on, the arrows walk only the cards you can
see and Shift with Up or Down swaps a card with the next one shown.

One sort orders every column: own order, priority (urgent first), last changed or created, newest
first, picked from the sort menu or with s. It orders the drawing only; the file keeps your own
order, which a drag or Shift with an arrow makes. Shift with Up or Down says so, and a drag within
its own column draws no line and the cursor says no, rather than reorder under another sort, or in
a finished or cancelled column (board-decision-15).
Finished and cancelled columns always put the newest first and show only the cards that finished
in the last 14 days; a filter that is on, and / with the search box beside it, reach every finished
card, archived ones too, and a card picked there stays drawn until you step off it
(board-decision-16). A narrow row folds sort, filter and Display to their icons and the filter's
count, then the search to its icon; the switcher never hides.

The Display button, or v, opens a list of the fields a card can show: priority (the stripe down its
edge), milestone, branch, pull request with its checks, who works it, age since it was written,
comment count and subtasks. The arrows walk it; Enter, Space, a click or a row's digit turns a field
on or off on every card at once, behind the open list, and Escape closes it. The title is always
shown, with the description, the parent and the line of a card in flight here. Milestone and age are
off until turned on. The choice is kept per project in the window's storage (board-decision-20). A
hidden field's own key still opens its box.

The mouse moves a card too: drag one to another column or to another row in its
own column and it does what Shift with an arrow does, the drop into Ship
included. A line along a card says where the one you are holding would land. A
click on a card moves the selection onto it and opens it, which is what Enter
does there: a window an editor wide and most of the screen tall. Under the title
is a block of labelled fields: the column, the priority as a coloured chip, the
branch in full, the pull request with its glyph's words (checks running, merged),
the milestone, who is working it, the parent card, and when it was created and edited, exact on
hover. Then its notes, its subtasks, and its comment trail oldest first, each comment with its
time. Notes and comments are drawn as Markdown by the chat's own renderer, so a
list, a code block, a link or an rtl box reads as it does in the chat. The arrows
walk the title, the fields, the description, every link, every subtask and Add a
comment, starting from the one on screen, or the next one past it the way the
arrow points. While the next row is out of sight, and past the last one, they
scroll, so a long description or trail is read on the way. A click lights the
row it lands on and does what Enter does there.
Enter copies the branch, opens the pull request or a link in the browser, or
goes to the card.

In that window the fields are edited where they stand (board-decision-17). The
title turns into a box with the caret where you clicked and nothing selected;
the description into one over its Markdown; both are as tall as their text.
Enter saves a title, Ctrl+Enter (or Cmd+Enter) either, and so does a click outside; Escape
cancels, and a blank title is refused. Dragging over the text selects it to copy
and opens no box. The column, the priority, the milestone and who is working it
open a short list just below them, the arrows walking it and Enter picking; the
milestone's ends in New milestone and the last one's in Someone else, each
asking for a name. A column picked is a move like a drag's, so Ship ships it,
and a card in Done says it moves only by dragging. An edit that could not be
saved says so on the window's last line, as the status bar behind it is dark. t,
e and a do the same from the keyboard, t with the title selected, and b, r and c
open the branch, pull request number and comment boxes on the board. On the
board itself a click on a card only opens its window, so a stray key after one
cannot retype a title (board-decision-10).

The manager has one of these too, and it is every open project's board at once,
one under the other, below a board of the manager's own. That first one is for
tasks that belong to no one project, and it is kept in
a .dashboard folder in your home directory, out of every repository. It has no
Ship column, since there is no repository behind it to make a worktree in. The
same keys and the same writes — each board keeps its own undo — with two more
that say which board the rest of them are aimed at, and Escape to go back to the
manager's list.

Every pane also carries DASHBOARD_COMMAND, the path to a command whose board words list cards and
move them from a shell: run `node "$DASHBOARD_COMMAND" board` in a project to see what it takes, or
DASHBOARD_BOARD, the older path to the same program, with no word in front. It is how an agent
working a card moves its own. `board list` leaves out the finished and cancelled columns, most of an
old board, and says in a last line how many cards that hid; `--all` lists them, `--column <name>`
one column. Wherever a verb takes an id, any start of one that a single card's id begins with stands
for it, such as its first eight characters; a start two cards share is refused, naming both. A ship,
a review or a move the app answers goes as typed, and the app makes it whole against the project's
board, as it does every card id that reaches one of its actions from any door: the screen, the
command, an MCP tool, a sweep, and `pane start`, `pane run` and `pane landed` with `--card` or
`--after` (`wholeCardIds` in `actions/action.ts`, which runs `wholeId` from `board-cli.ts`). The
usage and the seeded file both say no git pull, commit or push is needed around a board command: it
syncs the board itself, below. The .dashboard/CLAUDE.md the app seeds into each project says what
the folder holds, that the board is changed through the command, `node "$DASHBOARD_BOARD"` to print
what it takes, that `list` leaves out Done and Cancelled, and that no git pull, commit or push is
needed. Its first line carries a version, and it is written whenever the board is read and the file
is missing or older than the app's (no version line counts as older), so a project seeded with an
older text that spelled out the card format gets the new one. A file of the app's version or a later
one is left alone, edited or not, and a checkout the sync brings up keeps an edit to it. Where git
tracks the file, the rewrite is committed to the remote's default branch by the sync below, as a
card write is. Only a checkout on that default branch, a folder outside git, or a repository with no
remote default branch has an older file rewritten; a feature branch's worktree keeps its copy until
it merges main, so that merge has nothing in its way (board-decision-8).

## Kept in step with git

A board git tracks is the default branch's, wherever it is written from
(board-decision-5). The remote is the project's own, the one its work is cut
from: the one `project set --base` named, else origin when there is one, else
the only remote, else the one the local main tracks (`chosenRemote`, ship README).
Every write, from the screen, card.move, the review sweep
or the `board` command, goes through `syncBoard` in `board-sync-git.ts`, whose fetch, commit and
push are `publishBoard`'s in `board-publish-git.ts`, which `/create-task` shares:

1. fetch the remote's default branch (10 seconds at most);
2. read the remote's board there, with the checkout's own uncommitted board edits
   replayed onto it (`rebaseBoardChange`), then the command's edit on top. The
   edits are measured from the board the checkout last published, else from the
   one at its HEAD (`editsBase`);
3. commit that, and only the board's files, onto the remote's tip with a plain
   message (`board: "Fix login" Doing → Review`), and push it; a push that lost
   a race fetches and tries again at once, and a fetch or push whose connection
   dropped (`Connection closed`, `early EOF`) a second later, three tries in
   all (`retryAfter`); a try that finds the commit it pushed already on the remote
   stops there, so an edit whose push landed unanswered is not made twice. A
   seeded explanation file git tracks there and that is older than the app's is
   rewritten in the same commit, and is reason enough for a commit when no card
   changed; the app's board read, and the `board` command printing its usage,
   ask for a sync when they rewrote one;
4. bring the project's checkout up to it: on the default branch, only behind,
   and no tracked file changed outside `.dashboard/` (an untracked one is no
   bar; a fast-forward that would write over it fails and stays), the board's
   files are put back to HEAD (and a tracked explanation file holding the
   app's text; an edit to one is carried through), the checkout
   fast-forwarded (no stash, hooks off), and its own board edits laid back on
   top. Otherwise it is left where it is, the `board` command's edit is written
   there as well, timestamps and all, and the board it published is kept in
   git's own folder for the checkout, so the next sync publishes only what
   changed after it.

No git call the sync makes runs the project's hooks. A checkout on the default
branch with a board file that does not parse, in place or set aside as
`.broken`, publishes nothing: the card missing from its board would go to main
as a deletion. The sync says why, and the board is written where it is.

The commit is made in a scratch folder in the system temp folder holding only
the remote's board files and an index of its own, so the checkout's branch, HEAD,
index and working tree are never touched by it and nothing is left registered
with `git worktree`. Run in a card's worktree or a throwaway one, the command
works on main the same way and leaves the worktree's board, which is its
branch's, alone: no board change rides in a feature branch. `board list` and
`board show` read the same fresh board, so a move made in a worktree reads back.

A card both sides changed is merged field by field: comments are the union of
both trails, one comment being one (at, body), and every other field, the column
included, goes to the side whose card has the newer `updatedAt`.

The screen never waits on the network: the save is on disk at once, and
`board-sync-queue.ts` runs one sync per project behind it, a burst of saves
folded into one more. card.move waits for its write to be on the remote before a
ship cuts a branch. Offline, with no remote, or with a push refused for any
other reason, or with a sync that fails any other way, the board is written
where it is as before, and the app logs one
warning per project (`board` kind) until a sync goes through; the command prints
it on each run that writes something here, never on a read, a refusal or a help
line. Not in a worktree: there the `board` command refuses the change with the
same reason and writes nothing, since a card file written in a worktree
is its branch's and would be merged onto main with the column it had that day
(`notSyncedRefusal`). A repository whose main refuses pushes therefore refuses
every board change from its worktrees; only a dropped connection is worth
running again, and a dropped last push only once `board show <id>` says it did
not land. A read there still answers from the worktree's board, and an
explanation file that read wrote (a missing one) is put back as it was, since it
too would ride the branch; the usage alone is handled the same way. A
board git does not track, and the manager's, are untouched.

## Agents and the board

An agent changes the board only through the `board` command: a PreToolUse hook
refuses its Edit or Write of a card file, and a shell redirect into one, and
says which command to run instead. Every Claude the app starts carries the hook,
and at each launch, once there is a Claude (skills-decision-6), the installed app
adds it to `~/.claude/settings.json` when it is not there, so a Claude in a
terminal of your own gets it too; nothing else in that file is touched, and a
file it cannot read as settings is left alone with a warning in the log (board-decision-8). The
app's own sessions are told what to know about the board in their system prompt, not in a
`CLAUDE.md`: the command, `board comment` for a finding, and that the app moves a shipped card and
finds its pull request, so an agent does neither. A person editing the files in an editor is not
stopped.

Main on the runner writes the board by the same command, in its own project. A worker there cannot
write the project's board from its worktree: `board comment` on its own card is asked of the app,
which writes it (card.comment), and any other card is refused
([command](../command/README.md#from-the-sandbox)).

Asked to start the next cards, main and a worker start those in the last `not started` column, To do
on a new board, of the milestone named, or the one the person's board shows, and ask which when
neither is said: the board command's usage says so. The command cannot read the shown milestone,
which is kept in the window.

## Files

Folders: `src/main/board/`, `src/shared/board/`, `src/renderer/board/`.

- Model and file: `board.ts`, `board-store.ts`, `board-files.ts` (where the
  folder's bytes go), `card-file.mjs` (what a card file's bytes say, JSON or Markdown, shared with
  the release notes' `scripts/cards-at.mjs`), `src/shared/board/comment-marker.mjs` (the line above
  a comment, shared with the markdown viewer), `card-order.ts` (a card's place in its column),
  `board-watch.ts`, `board-writes.ts`, `board-changes.ts`, `card-moves.ts`, `board-merge.ts` (an app
  save replayed onto the file as it is now), `src/main/app/set-aside.ts` (the name a damaged file is
  moved to, shared with `worktrees.json`)
- What a column is: `src/shared/board/column-type.ts` (the types, and what is wrong with an entry),
  `src/main/board/column-files.ts` (the text of the two column files, and which columns they name),
  the schema in `column-settings.schema.json` beside this page,
  `src/renderer/board/board-problem.ts` (a mistake as the board shows it)
- A column's run: `src/shared/board/column-entry.ts` (what entering a column starts),
  `src/main/columns/column-runs.ts` (the runs and the marks they leave), `run-steps.ts` (when an
  agent is asked, closed or given up on), `run-counts.ts` (the runs and fails that make the app ask
  you), `run-prompt.ts` (what it is told), `run-moves.ts` (the cards a run's result moved past their
  pull request), `merge-ends.ts` (what a merge ends),
  `src/main/actions/card/result.ts` (`board result`), `src/main/actions/card/run.ts` (the column run
  again), `src/main/actions/card/stop.ts` and `held.ts` (a run stopped, and a command's move held),
  `src/main/actions/card/sit.ts` (a card put where it sits while its run works, and back),
  `src/renderer/board/run-line.ts` (what a card says of its run), `card-runs.ts` (the keys
  and clicks on it), `src/shared/board/column-run.ts` (a mark, and its line on the card)
- A column's form: `src/shared/board/column-draft.ts` (what a save writes and refuses),
  `src/renderer/board/column-form.ts` (its rows, and what a save counts as read),
  `src/main/board/column-set.ts` (the same as a command),
  `column-form-view.ts` (its keys, clicks and boxes) and its stylesheet; the rows
  are the settings screen's ([settings](../settings/README.md)); `column-setup.ts` (the gear and the
  +), `column-examples.ts` (what a new column can start from, and those texts),
  `src/shared/board/column-work.ts` (what a column's name does, what a
  change ends or begins, and a delete's words), and
  `src/shared/board/column-changes.ts` (a column added, renamed, moved or deleted, and how a rename
  is told from two boards)
- An instruction read before it runs: `src/main/columns/seen-instructions.ts` (what was read),
  `src/main/actions/column/agree.ts`, `src/renderer/board/instruction-dialog.ts`,
  `shown-instruction.ts` (hidden characters written out), `instruction-enter.ts` (when Enter
  agrees), `after-move.ts` (when the text opens by itself)
- Milestones: `src/shared/board/milestones.ts` (the name, the switcher, the status line),
  `milestone-lists.ts` (the two lists' rows), `milestone-row.ts` (the top row and its storage),
  `card-item.ts` (one card as the board draws it), `waiting-cards.ts` (which cards are reviewed
  here, asking, failing or ended), `src/renderer/app/asking-panes.ts` (which panes ask, and when the
  board in front is drawn again for one), the keys in `src/shared/keys/board-actions.ts`
- The column from the pull request: `pull-request-column.ts` (its decisions),
  `src/shared/board/pull-request-line.ts` (the lines it says on a card, and what they mean),
  `pull-request-turn.ts` (which of two apps makes the move),
  `merge-request.ts` (gh or glab, by `src/main/app/forge.ts`), `pull-request-sweep.ts` (when),
  the card.follow and card.start actions in
  `src/main/actions/card/`, each beside its `.test.ts`
- The glyph from the pull request: `src/main/board/pull-request-status.ts` (what
  gh's answer says, and the store main holds), `src/shared/board/pull-request-status.ts`
  (the glyphs and the card's line)
- The git sync: `board-sync.ts` (its decisions), `board-sync-git.ts` (the git),
  `board-publish-git.ts` (the fetch, commit and push it shares with `/create-task`),
  `published-board.ts` (what a checkout that cannot be moved last published),
  `src/shared/board/stamped-changes.ts` (the new date on a card an undo changed or brought back),
  `board-sync-queue.ts` (the app's one sync per project), each beside its `.test.ts`
- The `board` command: `board-cli.ts`, `board-cli-entry.ts`, `board-program.ts`, `board-usage.ts`,
  `board-target.ts` (which project, `--project`), `linked-worktree.ts` (a worktree's board, or a
  checkout's run from its worktree, where a move asks the app nothing; and which checkout a
  board-less worktree works on) (also `dashboard board`, see [command](../command/README.md))
- The guard: `board-guard.ts` (which tools and paths are refused), `board-guard-install.ts` (the
  program and the entry under `~/.claude`), each beside its `.test.ts`; `board guard`, handed by
  `board-program.ts` to `src/main/workflow/guard-program.ts`, is the hook's command, and asks the
  running-app guard (workflow-decision-7), the package-manager guard (workflow-decision-9) and
  the worktree guard (workflow-decision-10) too, and as `board guard --jobs`, the entry of every
  session the app starts, sends a heavy run to the job queue (jobs-decision-1), and as
  `board guard --jobs --worker`, a worker's, refuses a write to `~/.claude` (workflow-decision-16);
  `src/main/workflow/hook-answer.ts` is what the guards share
- `/create-task` and its program: `create-task.ts`, `create-task-program.ts`,
  `create-task-cli-entry.ts` (built by `vite.create-task-cli.config.ts`), `create-task-install.ts`
  (what the app writes under `~/.claude` at launch), each beside its `.test.ts`
- Screen: `board-view.ts`, `card-moving.ts` (what a card's move does: its question, the write, a
  ship coming home), `moved-run.ts` (when it asks, and the move once answered), `board-detail.ts`
  (the card's window: its keys, clicks and writes), drawn by `card-window-classic.ts` and
  `card-detail.css`, or in the v3 look by `card-window-v3.ts` and its stylesheet
  (`card-window-look.ts` is what either is handed; the other popups are
  `src/renderer/app/dialogs-v3.css`'s), its fields from `card-fields.ts`, which `card-properties.ts`
  groups and marks for the v3 look, `card-window-edit.ts` (what saves or cancels its boxes),
  `card-picks.ts` (the lists beside its fields, drawn by `card-pick-popup.ts`), `card-display.ts`
  (which of its fields a card draws), `board-toolbar.ts`, `board-state.ts`,
  `src/renderer/app/drop-row.ts` (which row a pointer names, the worker list's and a dragged project
  tab's too), `card-dragging.ts` (the drag's DOM: grab, line, drop),
  `src/renderer/app/drop-marker.ts` (the line, the worker list's too), `card-aim.ts`,
  `card-editor.ts`, `board-saves.ts` (the screen's saves, one at a time, each beside the board it
  replays from), `last-line.ts` (whose message a read or a save clears), `board-wiring.ts` (the
  board's files written elsewhere, re-read on the page in front)
- Scrolling to the selected card: `bring-into-view.ts`, the manager's board's too
  (board-decision-18)
- The delete key: `card-delete.ts`, Cancelled or gone
- Narrowing: `board-filter.ts`, `filter-dialog.ts`, `card-search.ts`
- Styles: `board.css`
- Tests: `test-board.ts` (helpers), `board.test.ts`, `board.columns.test.ts`,
  `board.tree.test.ts`

## /create-task

Quick capture from any Claude session: `/create-task <what the task is>` files one card on the
project's board on the default branch of its remote and pushes it, leaving the branch, HEAD, index
and working tree it is run from alone. It needs no Dashboard pane and no `DASHBOARD_BOARD`, so a
plain terminal, another project or a headless review agent runs it the same.

At every launch, once there is a Claude (skills-decision-6), the installed app writes three
files, and rewrites them only when this build's copy differs. A dev run (`pnpm start`) installs
nothing; run a branch's program by hand with `node .vite/build/create-task-cli-entry.js`.

- `~/.claude/skills/create-task/SKILL.md`, the `/create-task` skill
- `~/.claude/skills/create-task/create-task.js`, the program it runs, with a
  `#!/usr/bin/env node` line and mode 0755 so it runs as a command
- `~/.claude/skills/create-task/package.json`, `{"type":"commonjs"}`, so a `"type": "module"`
  package.json in `~/.claude` or `~` cannot make node read the program as ESM

The program's path is fixed: `claude-pr-loop` runs it as an executable through `PR_LOOP_CARD_SCRIPT`
with `--title`, `--notes` and `--priority`, and `--remote <name>` on a repo whose board lives on a
remote other than the project's own (`chosenRemote`).
Its refusals and default come from `board.ts`, as the `board` command's do: `isTitle`,
`noSuchPriority` and `DEFAULT_PRIORITY`, and the skill text lists `PRIORITIES`. A title starting
with a dash is refused by `isFlagWhereTitleGoes` from `board-cli.ts`, before any git work.
`--column <name>` picks the column (where `board add` puts a card otherwise), `--seed` creates
a board missing from the default branch, from this checkout's copy when it has one, and `--dry-run`
prints the files it would commit instead of pushing them.

The card is written by the `board` command's own `add` and goes up through `publishBoard`
(`board-publish-git.ts`), the same fetch, scratch-index commit and push as steps 1 and 3 of the
sync above, so it carries the same fields as one added on the board and no `git worktree` is made
(board-decision-5). Unlike the sync, the checkout's own board edits are not sent with it and the
checkout is not moved. The commit is `board: add "<title>"`, and takes in every board file with
`git add -A`: on a default branch still on `board.json`, that one commit is the move into the
folder, the old file's removal included. A fetch with no answer gives up after 10 seconds and is
not tried again; a push stopped after 30 may have landed, so it is tried again like one whose
connection dropped. A push that loses a race, and a fetch or push whose connection dropped, is
tried again by the same `retryAfter`, and a card whose push landed unanswered, on any try, is not
filed twice.
A last try lost to a race says so; a last push whose connection dropped or that ran out of time
says it may have landed, to look for the card before filing it again. Any other refused push
prints git's own sentence.
It refuses, and pushes nothing, when the default branch has no board (it names `--seed`), when the
board there does not parse, and when it cannot tell which branch on the remote is the default.

## Scenarios

- Given a board of several hundred cards with the selection deep in Done, when you leave it and come
  back, or drop a card there, then the selected card is wholly in view, or fills its column when it
  is the taller of the two (`bring-into-view.test.ts` for the second scroll; by hand in the app).
- Given a plain terminal in a folder with no `.dashboard` and no git repository above it, when
  `dashboard board list` runs, then it is refused naming `--project` and no board is seeded there.
- Given a worktree of a project that does not commit `.dashboard/`, when `board show <id>` runs
  there, then it reads the checkout's board, not an empty one of the worktree's
  (`board-store.test.ts`).
- Given a board with cards in Done, when `board list` runs, then they are left out and a last line
  says how many, naming `--all`; `board show ba02cf00` shows the one card whose id starts with it,
  and a start two cards share is refused naming both (`board-cli.test.ts`).
- Given a card with subtasks, when `board show <id>` runs, then a `Subtasks` block after the
  description lists each one's column, id and title (`board-cli.test.ts`).
- Given six cards, when `board show <id>... --brief` runs, then each prints its `list` line and its
  description's first three lines, no trail; without `--brief` each prints in full
  (`board-cli.test.ts`).
- Given any board command, when `board <command> --help` runs, then it prints that command's usage
  lines, reads no board and asks no app (`board-cli.test.ts`).
- Given `crm` in `~/.dashboard/projects.yaml`, when `dashboard board move <id> Done --project crm`
  runs from any folder, then the card moves on crm's board.
- Given a worker pane in a card's worktree, when `board move <id> Done` (or
  Cancelled) runs from another pane, then the app is asked to release it and the move's
  output ends `released 2:3` or `kept 2:3: <why>` (workers-decision-1).
- Given the board is on screen, when `board move` writes the file from a pane, then the board
  re-reads without moving your selection.
- Given the power goes out just after a board, notes or session write, when the app next launches,
  then it reads the old file or the new one, never an empty one (`replaceFile` flushes before it
  renames).
- Given an agent ran `board move` after the board last read the file, when you rename another card
  before the reload arrives, then the file keeps both: the agent's move and your rename.
- Given an agent ran `board move`, when you rename a card twice and the board's re-read lands
  between the two writes, then the board reads again and shows the second rename.
- Given you pressed `n`, when you type a title and press Enter, then the card is in the board's
  files, in the column you added it to, and `u` still takes it back.
- Given a card with subtasks, when you blank its title, then it is refused and the status bar says
  to delete it with `d`.
- Given a card, when you click it or press Enter on it, then its window opens and its title is
  as it was; a click on its comment count opens the window at the trail, and t opens its title
  box, from the board or the window.
- Given a card's window, when you click in its title and type one letter, then the title gains that
  letter where you clicked; Enter or a click outside saves it and Escape puts it back.
- Given the Display list with Branch turned off, when you look at any column, then no card shows its
  branch, and after a restart none does either; b on a card still opens its branch box.
- Given a card finished a month ago that the search picked, when you turn a field on or off, then
  the card stays drawn and selected.
- Given a card's window and a board folder that cannot be written, when you rename the card there,
  then the window's last line says `Board not saved` and why, until a save lands. Clicking
  another row to leave the title's box keeps it there too.
- Given a read of the board failed, when the next one works, then `Board not opened` goes, and a
  refusal or a failed save said since stays.
- Given a description with a link, when you click the link, then it opens in the browser; a click
  anywhere else in the description opens its Markdown in a box.
- Given a card's window, when you press Enter on Column and pick Ship, then the card ships as if you
  had dragged it there.
- Given the v3 look, when you open a card, then its fields stand beside it as a glyph and a value,
  and Enter on one opens a menu whose rows a digit takes.
- Given the v3 look and a long trail, when you scroll it, then the card's fields stay in sight.
- Given a card with a branch and an open pull request, when you open its window, then the branch
  is in full, and the arrows reach the pull request, where Enter opens it in the browser.
- Given you deleted a card, when you undo, then it comes back where it was.
- Given a card in Doing, when you press `d`, then it moves to Cancelled with no question; `d` on it
  there asks, and Enter deletes it for good.
- Given a board with Ideas, Building and Shipped, Shipped of the type `finished`, when a card is in
  Shipped, then it counts in its milestone and the manager as finished, and only a drag moves it
  (`milestones.test.ts`, `away.test.ts`, `done-lock.test.ts`).
- Given a board with no `column-settings.json`, when it is next written, then the file holds every
  column with the type its name says (`column-files.test.ts`).
- Given a mistake in one column's settings, when a card moves into it, then the card is there and
  nothing starts, and the reason names the file and the field (`move.test.ts`).
- Given a `columns.json` or `column-settings.json` that cannot be read, when the board is read and
  written, then the file is as it was and is named (`column-files.test.ts`).
- Given an app from before column types saved the board, when this one reads it, then every column
  and type is there, and the empty Backlog, Ship, Review and Cancelled it put back are not
  (`column-files.test.ts`).
- Given a board with Ideas, Building and Shipped, when it is read and saved, then it has those three
  and no other (`column-files.test.ts`).
- Given a column taken out of both files by hand on a board git tracks, when the board syncs, then
  it stays out here and is off on origin too (`board-sync-git.test.ts`).
- Given a checkout with a code file changed, when a card is moved out of a column and back, by a
  move or an undo, then origin has it in the column it went back to (`board-sync-git.test.ts`).
- Given such a checkout and a card a worker moved on from its worktree, when the card is commented
  on in the checkout, then origin keeps the worker's column (`board-sync-git.test.ts`).
- Given such a checkout, when git puts its board files back and the board syncs before those cards
  are edited again, then no card moved, added or deleted there, and no column added there, is undone
  on origin (`board-sync-git.test.ts`). The order of the cards in a column is, and so is a card
  edited before that sync (board-decision-5).
- Given a card whose column the board does not have, when the board is read, then the card is in a
  column of that name, last, and a move into it starts nothing, whatever its name
  (`column-files.test.ts`, `column-entry.test.ts`).
- Given a column with an instruction, when a card enters it from another column, then an agent
  starts on it; when the card is only reordered there, none does (`move.test.ts`).
- Given a run on a card, when its agent reports pass or fail, then the reason is a comment on the
  card and the card is in the column named for that result, or stays marked when none is
  (`result.test.ts`).
- Given a column with `working`, when a run of it starts, then the card sits in that column and its
  instruction does not run; when the run ends without moving the card, then the card is back
  (`sitting-runs.test.ts`, `result.test.ts`).
- Given a column with an `agent`, when a card enters it, then that agent runs, on the `model` named
  (`sitting-runs.test.ts`, `runner-agent.test.ts`).
- Given a run's agent that stops without a result, when it has been asked once and stops again, then
  the run is over, the card is marked and main is told once (`column-runs.test.ts`).
- Given you typed to a run's agent, when it then stops without a result, then it is asked for it
  once (`run-steps.test.ts`).
- Given a run's agent that asks a question, when it stops, then the card stays and the question is
  in what needs you; when you type in its pane, the question goes and the same agent's next result
  moves the card; when a job's result starts its turn instead, the question stays
  (`session-cli.test.ts`, `result.test.ts`, `column-runs.test.ts`, `needs-you.test.ts`).
- Given a card that failed in a column, when it fails there again, then it stays with both reasons;
  when it ran there six times, passes too, a seventh run does not start; when it passed
  there, its next fail is the first again; when you moved it, both counts start over
  (`result.test.ts`, `run-counts.test.ts`, `project-files-ipc.test.ts`).
- Given a run's worktree with uncommitted files, when the card's next run is queued, then it waits
  and names them (`column-runs.test.ts`).
- Given you typed the turn a run's agent reported its result in, when that turn ends, then its pane
  closes as it does after any other (`run-steps.test.ts`).
- Given a run that passed its card to Ship, when its agent is still in the turn it reported in, then
  the ship waits for the run to be over (`column-runs.test.ts`).
- Given a run still starting, when its card is moved on to Ship or Review, then the ship or review
  is queued behind that start, not refused (`queue.test.ts`).
- Given a card whose run is starting, at work, or waits for a place or for its files, when the board
  is read, then the card says which, and of which column (`column-runs.test.ts`,
  `run-line.test.ts`).
- Given a card in a column with an instruction and no run on it, when you press Shift+R, then the
  column runs on it once, however long the key is held, and its counts start over (`run.test.ts`,
  `move.test.ts`).
- Given a card you just moved into such a column, when you press Shift+R before the move has started
  its run, then that is refused and the column runs once (`move.test.ts`).
- Given the board in front, when a card's agent starts or stops asking in its pane, then the card
  says so without a key pressed (`asking-panes.test.ts`).
- Given a run at work, when you move its card to another column, then you are asked first; when the
  run or an agent moved the card while you were, then it is not moved again (`moved-run.test.ts`).
- Given a run left to finish, when it reports, then its reason is on the card and the card stays;
  and the new column's run starts only once it is over, also after a restart (`result.test.ts`,
  `moved-runs.test.ts`).
- Given a run you stop, when its agent is closed, then the next run may start; when the agent did
  not close, the run goes on and you are told why, in front of what the move started
  (`moved-runs.test.ts`, `stop.test.ts`, `moved-run.test.ts`).
- Given a run that is starting, when its card is moved away, then it gets no agent; when that agent
  was already on its way, the run is left to finish (`moved-runs.test.ts`).
- Given a run on a card, when a `board move` names the card, then it is refused into any column,
  also from a worktree; with the app closed the move is made (`move.test.ts`,
  `board-program.test.ts`).
- Given a run the app closed on, when the app is back, then one still starting is started
  again (`queue.test.ts`), and an agent whose turn was cut off is told to finish its work
  (`column-runs.test.ts`).
- Given an instruction nobody here has read, when a card enters its column, then the run waits and
  the card is marked; when you agree, it goes on, also after a restart; when the text changes, it
  waits again (`column-runs.test.ts`, `move.test.ts`).
- Given a column's form, when you save it, then every field is in `column-settings.json`, what was
  written there meanwhile stays, and a pull request setting is on in no other column
  (`column-form.test.ts`).
- Given a column, there or not, when main runs `board column set`, then the fields it names are set,
  what the form refuses is refused, and a new instruction still waits to be read
  (`column-set.test.ts`); from a worker's pane it is refused (`board-program.test.ts`).
- Given no board yet, when it is read, then it has To do, Doing, Done and Cancelled, each with a
  type and nothing else, also after an older app saved it (`board.test.ts`, `board-store.test.ts`,
  `column-files.test.ts`).
- Given any board, when you add a column from an example, then its instruction is that text or what
  you made of it, it counts as read here, and it names no skill (`column-examples.test.ts`).
- Given a column with cards that others' settings name, when you rename it, then its cards and those
  settings have the new name, no card counts as moved, and a card a command put there meanwhile
  comes along (`column-changes.test.ts`, `card-moves.test.ts`, `board-merge.test.ts`).
- Given a column whose run is on or queued, when you rename it, then the run goes on and its result
  moves the card (`renamed-runs.test.ts`, `queue.test.ts`).
- Given an empty column that others' settings name, when you delete it, then those settings are
  cleared and named; with a card in it, the delete is refused (`column-changes.test.ts`,
  `column-work.test.ts`, `column-form.test.ts`).
- Given a board whose columns had no settings, when you save a column's form and press `u`, then its
  instruction is out of the file too (`board-state.test.ts`).
- Given an instruction written in the form, when a card enters the column, then its run starts
  unasked; when only the agent of an instruction nobody here has read was changed, then it is still
  shown first (`column-form.test.ts`, `agree.test.ts`).
- Given an instruction rewritten while it was on your screen, when you agree, then that is refused
  (`agree.test.ts`).
- Given a branch an agent in the sandbox worked on, when a run starts on it, then it is in the
  sandbox; when the sandbox can't hold it, it waits until a person moves the card in again
  (`column-runs.test.ts`, `move.test.ts`, `start-choice.test.ts`).
- Given Ship or Review with an instruction, when a card enters it, then that runs in place of a ship
  or a review (`column-entry.test.ts`).
- Given a board without a Review column, when a card's pull request opens, then the card stays where
  it is and carries the number and the line (`pull-request-column.test.ts`).
- Given the board's first read failed, when you press a key, then the board refuses it instead of
  writing over the file.
- Given a card's pull request is open, when its agent finishes, then the card goes in Review, not
  Done.
- Given a card in Ship, when its agent starts, then it is in Doing with its branch on it
  (`start.test.ts`).
- Given a shipped card in Doing, when gh says its branch's pull request is open, then it is in
  Review with the number and one line naming the pull request; merged, it is in Done with a second
  line; closed unmerged from Review, it is back in Doing (`pull-request-column.test.ts`,
  `follow.test.ts`).
- Given a shipped card on a GitLab project, when glab says its branch's merge request is open, then
  it is in Review with the iid as its number, as a pull request would be (`merge-request.test.ts`).
- Given a card moved to Done while its pull request is still open, when the app next checks, then it
  is back in Review.
- Given a card whose pull request has a check running, when it fails, then the card's glyph turns
  from ◌ to ✗ within a minute without the board being touched (`pull-request-status.test.ts` checks
  that `record` reports the change; main sending `board:change` on it is checked by hand).
- Given a column with `pullRequestOpened`, when a card's pull request opens, then the card goes
  there and not to Review; merged with no column for it, it stays where it is
  (`pull-request-column.test.ts`).
- Given a run on a card, when its pull request opens, then nothing moves until the run ends; when
  the result moves the card, that is the only move (`result.test.ts`).
- Given a run at work, when the card's pull request merges, then its agent is closed and the card
  goes to the column for merged ones (`result.test.ts`, `merge-ends.test.ts`).
- Given a card queued `--after` another, when that one's pull request merges into a column in
  progress, then the card starts; when that one was moved back to Doing first, then it waits
  (`pane-pool.test.ts`).
- Given a run on a card that merged, when the app stops while the run's pane closes, then the card
  is in the column for merged ones already; moved by you meanwhile, it stays where you put it
  (`follow.test.ts`).
- Given two apps on one board, when a pull request's move starts a run, then the app with the card's
  worktree makes it, also for a pull request closed and opened again days later
  (`pull-request-turn.test.ts`, `follow.test.ts`).
- Given one of the three settings on two columns, when a pull request opens, then no card moves, and
  both columns say so (`board.columns.test.ts`, `follow.test.ts`).
- Given gh is offline, when the app checks, then no card moves, nothing is written, and the log has
  one warning until a check goes through (`pull-request-sweep.test.ts`).
- Given a filter keeps a card only because you just changed it, when an arrow moves the selection
  off it, then the board redraws and the card is gone; an arrow that leaves the drawn cards as they
  are and lands on one of them only moves the highlight.
- Given a feature branch with uncommitted work, when
  `create-task.js --title t --notes n --priority high` runs, then the card is on `origin/main` in
  Backlog with that notes and priority, and the branch, HEAD and working tree are as they were.
- Given a repo whose board lives on a second remote, when `create-task.js --remote gitlab` runs,
  then the card is pushed there and `origin` is untouched; `--remote ""` is refused.
- Given the default branch has no board, neither `.dashboard/board/` nor `.dashboard/board.json`,
  when `create-task.js` runs without `--seed`, then it pushes nothing and says to re-run with
  `--seed`.
- Given a project still on `.dashboard/board.json`, when the board is first written, then every card
  is in its own file under `.dashboard/board/cards/`, `board.json` is gone, and the board reads back
  the same (`board-files.test.ts`, on a copy of this repository's own board).
- Given every card in this repository's board, when each is written as Markdown and read back,
  then it is the same card, and its Markdown written again is the same bytes; a note or comment
  holding a marker line, `---` lines, right-to-left text, CRLF or blank ends comes back as it was
  (`card-file.test.ts`).
- Given a board folder with JSON cards, Markdown cards in `cards/` and in `archive/2026-12/`, and
  one id in both formats, when the board reads, then every card is on it once, the copy changed
  last winning and the Markdown one on a tie; a Markdown card that does not parse is set aside as
  `<name>.md.broken` (`board-files.test.ts`).
- Given a board of JSON cards, when the board writes, then every card is a Markdown page, a Done
  or Cancelled one under `archive/` in the month of its last change, with that time kept as
  `finishedAt`, and no JSON card is left (`board-files.test.ts`).
- Given a card moved into Done, when the board writes, then its file is
  `archive/<YYYY-MM>/<id8>-<slug>.md` for the month of the move; an edit later leaves it in that
  month; a move out of Done puts it back in `cards/` and a move into a finished or cancelled column
  again files it under the month of that move. A retitle renames the file, and a card that did not
  change is never rewritten (`board-files.test.ts`).
- Given two cards whose ids start with the same eight characters, when the board writes, then both
  files are named by the full id; given two cards whose names still come out the same, then the
  second is named by the full id alone, then the full id and `.2`, `.3` until one is free; given a
  title with accents, punctuation, no ASCII letters or more than 60 characters, then its slug is the
  ASCII words, cut at a word, or the id alone (`board-files.test.ts`).
- Given a card file that does not parse, or parses to something that is not an object, when the
  board saves a change it read with a look, then that file is still there with its bytes; when the
  board next reads, it is set aside as `<id>.json.broken` (`<id>.json.2.broken` if that name is
  taken) and every file set aside is named (`board-files.test.ts`).
- Given a `.dashboard/board.json` that does not parse, when the board reads, then it is moved aside
  as `board.json.broken` (`board.json.2.broken` and on if that name is taken, so a second break
  keeps the first damaged copy) and the board opens empty (`board-store.test.ts`).
- Given a board file that does not parse, when the `board` command or card.move would write, then
  the file is left under its own name, nothing is written or committed, the command exits 1 naming
  the file (card.move answers `{ refused }` instead), and the same happens on every run after until
  the file is fixed (`board-files.test.ts` holds the read that leaves the file and names it;
  `src/main/actions/card/move.test.ts` holds card.move refusing and writing nothing). Given a card
  file the app set aside, the review sweep does not mark that card as deleted
  (`review-flow.test.ts`).
- Given two branches that each add a card, each move a different card, or each archive a different
  card, when both merge, then git merges them with no conflict; given a branch still holding the old
  JSON cards unchanged, when main's conversion merges into it, or it into main, then there is no
  conflict and no JSON card is left (`board-files.test.ts`, with real merges).
- Given the app launches, when `~/.claude/skills/create-task/` already holds this build's files,
  then none is rewritten.
- Given an installed `create-task.js` with mode 0644, when the app launches, then it is 0755 and
  runs as a command, its bytes not rewritten.
- Given the remote's hook declines the push, when `create-task.js` runs, then it prints git's
  sentence and pushes once, not twice.
- Given `--dry-run`, when `create-task.js` runs, then the remote's main is unchanged.
- Given a remote that never answers, when `create-task.js` runs, then it gives up after 10 seconds
  with one fetch, says `cannot fetch origin/main: stopped after 10 seconds`, and pushes nothing.
- Given a hook on the remote that hangs past 30 seconds after the push landed, when
  `create-task.js` runs, then the card is filed once and it exits 0.
- Given an agent in any pane the app opened, when it tries an Edit, Write or a `>` redirect into
  a card file in `.dashboard/board/cards/` or `.dashboard/board/archive/`, then the call is
  refused with a message naming
  `node "$DASHBOARD_BOARD"`, and a `cat` or a `git checkout -- .dashboard/` of the same file goes
  through (`board-guard.test.ts`).
- Given a `~/.claude/settings.json` linked into a dotfiles repo with hooks of its own, when the
  installed app launches, then one board guard entry is added to the file the link points at, the
  link, the mode and every other entry are as they were, and a second launch writes nothing
  (`board-guard-install.test.ts`).
- Given a `~/.claude/settings.json` whose link chain ends in a folder not there yet, when the
  installed app launches, then it stays a link, nothing is written, and the log names the end of
  the chain (`board-guard-install.test.ts`).
- Given a `~/.claude/settings.json` whose link chain ends at a file not there yet in a folder that
  is, when the installed app launches, then that file is made with the entry and every link stays a
  link (`board-guard-install.test.ts`).
- Given an agent that opened its pull request and recorded nothing, when card.follow has moved its
  card into Review and the agent goes quiet, then the review starts on that pull request, and on
  that one rather than an earlier pull request's number left on its worktree's board
  (`review-flow.test.ts`).
- Given a card re-shipped after its pull request closed unmerged, when its agent goes quiet before
  card.follow sees the new pull request, then no review starts on the old number its worktree's
  board came in with (`review-flow.test.ts`).
