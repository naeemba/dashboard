# Board: history

One line per merged change: date and why.

- 2026-09-05 #7 — A board becomes one of a project's modes
- 2026-09-06 #8 — Cards get a priority and a description
- 2026-09-06 #10 — Cards get subtasks
- 2026-09-08 #16 — A card carries its dates, its branch and its pull request
- 2026-09-13 #33 — A `board` command so agents can work the board (board-rule-1)
- 2026-09-15 #39 — A card keeps a comment trail, from the app and the command line
- 2026-09-15 #41 — Move a card with the mouse
- 2026-09-16 #46 — A read that fails is a failure, not an empty board
- 2026-09-16 #48 — A board nobody read refuses the keys, so it is never written over
- 2026-09-16 #49 — A fifth column, Review, for a card with a pull request open (board-rule-2)
- 2026-09-20 #57 — Search cards on the board
- 2026-10-14 #73 — Backlog column, board filter and a sort button
- 2026-11-02 #171 — An arrow key moves the highlight instead of rebuilding the board
- 2026-11-08 #245 — A Cancelled column: the delete key keeps a card that will not be done
  (board-decision-4)
- 2026-11-09 #261 — A card's column follows its pull request through gh, and the app writes the line
  naming it (board-decision-6)
- 2026-11-09 #266 — A card shows its pull request's checks and review as one glyph
  (board-decision-9)
- 2026-11-09 #254 — Every write to a git-tracked board lands on origin's main, and the checkout is
  brought up to it (board-decision-5)
- 2026-11-09 #262 — A hook refuses an agent's hand edit of the board, and the app tells its sessions
  what to know; board-rule-2 becomes a decision (board-decision-7, board-decision-8)
- 2026-11-09 #282 — The seeded .dashboard/CLAUDE.md names the board command and stops
  (board-decision-8)
- 2026-11-16 #290 — The review pane merges and moves nothing; the app's follow moves the card into
  Done (board-decision-7)
- 2026-11-16 #305 — A board.json that breaks twice keeps both damaged copies
- 2026-11-17 #322 — A board change that cannot reach origin is refused in a worktree, and a dropped
  connection is retried (board-decision-5)
- 2026-11-17 #317 — The seeded .dashboard docs are rewritten whenever they are not the current text,
  and committed to origin by the board's sync where git tracks them; a feature branch's copy is left
  for its merge of main (board-decision-8)
- 2026-11-18 #327 — `board list` leaves out Done and Cancelled, a unique start of an id names its
  card, and the usage says no git pull is needed (board-decision-8)
- 2026-11-19 — A review refused before the app has seen the pull request says the card moves into
  Review once it does
- 2026-11-19 — `board show` lists the card's subtasks, since `list` prints no parent
- 2026-11-19 — A review start asks gh for the card's pull request before refusing that it has none
- 2026-11-24 — The board's sync and `create-task` use the project's own remote, not always origin,
  and the seeded docs (version 3) say so
- 2026-11-24 — A card on a GitLab project records its merge request the way a pull request is
  recorded, from `glab mr list`
- 2026-11-26 — An untracked file outside `.dashboard/` no longer stops the sync fast-forwarding the
  checkout: kamandsystem's untracked `.claude/` left each board write uncommitted there, and
  `git pull` refused over the card files
- 2026-11-26 — The drag's grab, column listeners and drop moved out of `board-view.ts` into
  `card-dragging.ts`: the view sat at 599 of 600 code lines, so the next board change would have had
  to split it first
- 2026-11-27 — The board-files tests of the folder got the 60 s timeout the file's other two blocks
  have: a Windows CI runner's disk stalled for seconds and took whichever test was running past
  vitest's 5 s. The three that write their own files start from an empty folder board as well
- 2026-11-28 — A short card id is made whole by the app's card actions as well as the command:
  `board review 6ad9d4f4` was told the card had no worktree when it had no pull request yet, and
  `board ship <id> --after 3a1ee233` found no card to wait on, where the whole ids worked
- 2026-11-28 — One card-id reader for every door: `pane start --card 6392d997` was told the card
  was not on the board while `board show 6392d997` found it, because each action made its own id
  whole and pane.start's card was missed. `bind` now makes every field an action names in `cardIds`
  whole, a test fails an action that takes a card id without it, and the per-action copies and the
  command's own are gone
- 2026-11-29 — `/create-task` publishes through `publishBoard`, the fetch, commit and push the
  board's sync now takes from `syncBoard`: offline it sat on `git fetch` until ssh gave up, minutes
  where `board add` gave up in 10 seconds, and a run killed half way left a `create-task-*` worktree
  registered. Its own git wrapper, worktree and retry loop are gone, and the broken-file refusal is
  one sentence for both
- 2026-11-29 — One pull request reader for every door: `board set --pull-request abc` said
  "not a pull request number: abc" while the board's box said `"abc" is not a pull request number
  — write 14 or #14`, and the empty-clears rule was written out at each door. `pullRequestFrom`
  now owns the empty rule and the one refusal; the command, the box and its notice all ask it
- 2026-11-29 — create-task kept its own default priority, its own empty-title test and its own
  `--priority must be one of` sentence, so a change to `DEFAULT_PRIORITY` or `isTitle` in
  `board.ts` left `/create-task` filing the old default or passing a title `board add` then
  refused. It now asks `isTitle`, `noSuchPriority` (moved into `board.ts` from `board-cli.ts`)
  and `DEFAULT_PRIORITY`; the installed skill text reads `PRIORITIES` and the default, and the
  board's title editor asks `isTitle` before saying a card with subtasks was kept
- 2026-11-29 — `test-board.ts` gained `boardWith(column, ...ids)`, the default columns with
  cards in one of them, refusing a column that is not one. Four boards in four pane, ship and
  workers tests spliced a card into `emptyBoard()` by hand, each a copy of the card literal to
  edit when `Card` changes. They call it now
- 2026-11-30 — `board set <id> --title "<text>"`, and `board_set`'s `title`, rename a card
  through `renameCard`, the board's own title box's function; a blank one is refused rather than
  deleting the card. A card whose ask was rewritten kept its old title, with no door but the
  board's box to change it. `mcp-tools.test.ts` now fails on a flag a verb's usage lists that its
  tool lacks
- 2026-12-02 — The `board` command run in a linked worktree with no `.dashboard` of its own works
  on its checkout's board. A project that does not commit `.dashboard/` has none in its worktrees,
  so every worker's `board show <id>` answered `no card with id` until it found `--project`
- 2026-12-02 — The board guard reads the shell through `shellWrites`, so an `mv` or `cp` over a
  card, or a write behind a `cd`, is refused too, and a commit message naming a card file is not
  (board-decision-8)
- 2026-12-03 — A board write behind `time`, `stdbuf`, `xargs` or `find -exec`, or a removal of the
  board folder itself, is refused: reading the shell let those through where the old match had
  refused some (board-decision-8)
- 2026-12-06 — `board <command> --help` prints that command's usage, the offline warning prints
  only over a write, and `board show` takes several ids and `--brief`: `board add --help` was
  refused with a warning about a write that never happened, and six cards in full came to 28KB
- 2026-12-19 — The board reads cards kept as Markdown pages with YAML front matter, in `cards/` and
  in `archive/<YYYY-MM>/`, beside the JSON ones, and writes back a Markdown card as Markdown: a
  release that can read the new format has to reach every machine before one writes it
  (board-decision-11)
- 2026-12-19 — The board writes every card as a Markdown page named by its short id and title,
  files Done and Cancelled cards under `archive/<YYYY-MM>/` by the month they finished, and its
  first write converts the JSON cards: `cards/` was 625 uuid names, unreadable on GitHub
  (board-decision-11)
- 2026-12-19 — Enter and a click open a card's window and t edits its title: a click opened the
  title box selected, and the next key typed replaced the title (board-decision-10)
- 2026-12-20 — A card's window is an editor wide, with labelled fields and its notes and comments
  drawn as Markdown: a narrow column cut the branch short and ran a numbered list into one wall
- 2026-12-21 — A card names who works it, the person and their agent, and a ship of another
  person's card is refused: two people share the board through the repository and could not see
  whose agents had which cards (board-decision-12)
- 2026-12-22 — A card's pull request opens from its window even when main has not asked gh about
  it since the restart: its address is built from the project's web address and its number, where a
  merged or cancelled card showed `#N · merged` and Enter did nothing
- 2026-12-23 — The card search says enough to pick a card by: column and priority chips, age, pull
  request or branch, and a description preview, live cards first where it listed every card in a
  heap
- 2026-12-23 — A card names a milestone and the board shows one at a time, with its status in a new
  top row: a project running the next version beside the current one could not tell their cards
  apart, and agents took cards from the wrong one (board-decision-13, board-decision-14)
- 2026-12-23 — The top row's right side holds the search box, one sort for the whole board and the
  filter button with quick filters (needs me, running, changed today), kept per project; Done and
  Cancelled show the last 14 days: 700 finished cards buried the ones you came for, and the filter
  strip and per-column sort said nothing until used (board-decision-15, board-decision-16)
- 2026-12-23 — In a card's window a click or Enter edits the title, description, column, priority,
  milestone and who works it, where only keys did: the owner wanted the mouse to edit what it can
  already open (board-decision-17)
- 2026-12-25 — A worker of the runner comments on its own card, through the app
- 2026-12-26 — `$DASHBOARD_BOARD` is refused with the board off, as `dashboard board` is; its guard
  still answers
- 2026-12-26 — In the v3 look the card's window is two columns with room between its parts, its
  fields marked by glyphs, and its lists are the base parts' menus; the filter, the search and the
  milestone lists take the look's surfaces: the owner found the window stuck together and lifeless.
  In both looks the title's box is as tall as its title (board-decision-19)
- 2026-12-26 — Cards off screen, and boards on hidden pages, are not laid out: arriving on a board
  froze for half a second and the drawer for up to ten (board-decision-18)
- 2026-12-26 — A Display button on the top row picks which fields every card shows, a milestone and
  an age among them: the owner wanted to choose what a card says (board-decision-20)
- 2026-12-28 — The columns keep a width a word fits in and scroll sideways: beside main the board
  has half the page, and seven columns broke every title mid-word
- 2026-12-29 — Every column has a type, saved with the board, and the app asks it in place of the
  names Done and Cancelled: a board with other names never had a finished card (board-decision-21)
- 2026-12-29 — A board has the columns it says: the app adds none, a column taken out by hand stays
  out through a sync, and a card in an unknown column is shown in one that starts nothing. The next
  card and the manager's counts go by type: a board with Ideas, Building and Shipped had seven
  columns (board-decision-22)
- 2026-12-29 — A column can have an instruction, and a column for pass and for fail. Only Ship and
  Review started anything, so nobody could add a QA step. A card that enters such a column gets a
  new agent, and `board result` moves the card (board-decision-23)
- 2026-12-29 — A card added with `n` is saved when you press Enter on its title: the save took the
  blank card `n` had written, which no read returns, as one deleted on disk, and dropped it
- 2026-12-29 — A column's instruction is shown to you before its first run on this computer, and a
  run on a sandboxed agent's branch stays in the sandbox or waits for you: a pull could change what
  runs with your rights (board-decision-24)
- 2026-12-29 — A run's agent can ask you a question and go on with your answer, a card that fails
  twice in a column or would run there a seventh time waits for you, and an agent you typed to is
  asked for its result as well: such a card used to wait with nobody told (board-decision-25)
- 2026-12-29 — A card says which column's run it is in and what that waits for, Shift+R or a click
  runs its column again, and a run goes on after a restart: a run at work or in the queue showed
  nothing, and running it again took moving the card out and back (board-decision-26)
- 2026-12-30 — Moving a card while its run works asks whether to stop it or let it finish, and a
  `board move` is refused meanwhile: the card moved, its agent carried on unasked, and its result
  could still move a card you had put back (board-decision-27)
- 2026-12-30 — A card moved out of a column and back is in that column on origin too while the
  checkout has code changes: the sync measured from the checkout's old HEAD, where the card had
  never moved. It measures from what the checkout last published (board-decision-5)
- 2026-12-30 — A look at a board reads only the card files that changed: with cards in flight the
  app read every card of every such board each 5 seconds, and a key pressed meanwhile waited
  (board-decision-30)
- 2026-12-30 — At launch every saved project opens before any board is read, and the boards are read
  one at a time after (board-decision-31)
- 2026-12-30 — A column can say that cards come to it when their pull request opens, merges or is
  closed: only Review, Done and Doing got them, by name, so a merged card could not wait for a
  release. A run holds an open or closed one until it ends, and a merge ends the run and starts the
  cards that waited for it (board-decision-28)
- 2026-12-30 — A column can name the agent and model of its runs, and the column a card sits in
  while one works: every run was on the project's one agent, so the agent that built a card also
  checked it, and a card at work in Ship could not show in Doing (board-decision-32)
- 2026-12-30 — `O`, or the gear on a column, opens its settings as a form, saved as a whole, and an
  instruction written there counts as read: a column could only be set up by writing
  `column-settings.json` by hand (board-decision-33)
- 2026-12-30 — Shift+N, or the + after the last column, adds a column, and a column's form renames,
  moves and deletes it: that took an edit of two files, and a column renamed there left its cards
  behind under the old name (board-decision-34)
- 2026-12-30 — A new board has To do, Doing, Done and Cancelled and starts nothing by itself, and a
  new column can start from an example, building a card, QA or review: seven columns, two of which
  start agents, were a lot to meet first, and an instruction had to be written from nothing
  (board-decision-35)
- 2026-12-30 — A column is wide enough for a heading as long as Cancelled and its count on one line,
  with its scrollbar showing: beside main, "Cancelled" broke mid-word
- 2026-12-30 — A column is at least 280px wide: at 200px the text of its cards was squeezed and cut
- 2026-12-30 — A sync parses and writes out only the card that changed: each one read origin's board
  in a new scratch folder where no card was known, and moving a card held the app for 0.3 to 0.4 s
  (board-decision-37)
- 2026-12-30 — The review sweep reads one card in a worktree, and a project's board only when its
  folder changed: it asked for the stamp of every card of every such board each 5 seconds. A card
  file saved in place no longer reaches it by itself (board-decision-36)
- 2026-12-31 — Bringing the checkout up to date with the remote no longer holds the app still: it
  was one blocking step, 0.1 s with 860 cards and more on a busy machine (board-decision-40)
- 2026-12-31 — Main can set up a column with `board column set`, or the tool `board_column_set`:
  only the form on the board could, so main could not do it when asked (board-decision-38)
- 2026-12-31 — A card in Review starts nothing unless the column has an instruction
  (ship-decision-12)
- 2026-12-31 — Ship, Review and pull requests do nothing until a column's settings say so, and an
  agent started by command leaves its card in its column (board-decision-39)
- 2026-12-31 — No agent is told to move a card because its pull request opened, merged or closed;
  main may when you ask: main still moved merged cards on boards nobody had set up
  (board-decision-39)
- 2027-01-01 — The board and its filter dialog move to the v3 look: priority is a glyph and not a
  stripe, subtasks a count, and the columns lose their fill (board-decision-41)
