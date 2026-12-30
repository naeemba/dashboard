# Actions

The things the app does on request, each defined once in main and reached from
the screen over IPC and from the `dashboard` command over the session socket.
Neither door holds any of the logic; each only asks.

## What there is

- **card.move** (`card:move`, `dashboard board move <id> <column>`): writes the
  move through `board-store.ts`, then asks `columnEntry` in
  `src/shared/board/column-entry.ts` what entering that column starts, and runs
  it. The table:
  - into a column with an instruction, from another column, whoever moved it: a
    run of it, through the pane pool (board-decision-23). Ship and Review too
  - into Ship: card.ship
  - into Review, moved by a person (the board or the command): card.review
  - into Review, moved by the app (a shipped card's pull request appeared):
    card.review only with `review.autoLoop` on
  - anything else, and any move on a worktree's or the manager's board: nothing

  A move into the column the card is already in writes nothing and still runs
  the entry, but for an instruction's: the board has written its own move already when it asks, and
  it is how a ship that stopped part way is picked up or a waiting card's loop started. The board's
  ask never moves the card: one a later keystroke has moved on starts nothing. A refused ship or
  review leaves the move written and answers why.
- **card.result** (`dashboard board result <id> <pass|fail|question> "<reason>"`): the
  end of a column's run. Writes the reason as a comment, then moves the card
  with card.move, or marks it when no column is named or it is the second fail
  there. A question only marks the card, and its agent waits (board-decision-25). Refused for a card
  with no run on it, and for a second result.
- **column.agree**: the person has read a column's instruction and lets it run on this computer
  (board-decision-24). The screen's alone, with no word of the command, or an agent could agree to
  its own text. Refused when the instruction is no longer the one that was shown.
- **card.run** (`card:run`): the instruction of the column the card is in, run on it again, asked
  for by the person on the board (board-decision-26). The screen's alone, like column.agree. Refused
  while that run is on, waits in the queue or asks the person, while a move of the card is still
  being finished, and in a column with no instruction.
- **card.stop** (`card:stop`): the run of a named column on a card ended, its agent closed, as the
  person moves the card (board-decision-27). The screen's alone, like card.run. Does nothing when
  that run is over already; refused when its agent's pane does not close, and the run goes on.
- **card.sit**: a card put in the column its run has it sit in while it works, and back when the run
  ends without moving it (board-decision-31). Starts nothing in either. No door of its own: only the
  columns' runs call it.
- **card.held**: why no command moves a card now, or nothing. Asked by a `board move` that edits the
  files itself; card.move asks the same for the others (board-decision-27).
- **card.ship** (`dashboard board ship <id>`): `shipFlow` in `ship-flow.ts`, for
  a card on a project open in the app.
- **card.review** (`dashboard board review <id>`): the review start in
  `review-flow.ts` — the worktree swapped for a review one and `/pr-loop`
  started in it. A card with no pull request recorded runs card.follow first,
  so one opened since the sweep last asked gh is found. Refused for a card
  with no worktree, no pull request on its branch, an agent still working, a
  review already running, or a card past Review. One started this way that
  meets a dirty worktree is started again by the sweep once the commit lands,
  whatever the setting.

- **card.start**: a card whose agent has just been given its pane: its branch
  written and the card into Doing, unless it is there or past it. No door of
  its own; every door that gives a card's agent a pane (`giveCardPane` in
  core.ts: a ship, the review, `pane run --card`, a restore) calls it.
- **card.comment**: a comment from a worker in the sandbox, on the card its worktree was made for.
  Asked over the worker's line only (`agent-rights.ts`); everyone else's `board comment` writes the
  file itself.
- **card.follow**: one card's column from its pull request, asked of `gh` from
  its branch (board-decision-6); the move goes through card.move as the app's
  own. Called by the sweep in `pull-request-sweep.ts`, and by the review start
  in `review-flow.ts` for a card with no pull request recorded.

- **pane.dispatch**: every agent a pane starts — `pane run`, a ship, the review
  loop, a resume after a restart or from the drawer, New Claude — screen or
  terminal, decided once in `paneKind` (workers-decision-8). Every resume is
  Claude Code run as the pane's process, with its worker hooks when it is
  main's, an agent-start line in the log and the pane counted working; nothing
  types `claude --resume` into a shell (actions-decision-5).
- **pane.open** (`pane:add`, the drawer's resume, `pane claim`): a new worker at
  the lowest number going, a shell, New Claude, New Agent or a conversation carried on.
- **pane.continue** (`pane:continue`): an agent's chat, gone on with on another agent in a
  new pane beside it; refused while the first is in a turn (agents-decision-17).
- **pane.comment** (`changes:comment`, a diff's comments): typed as the person's own prompt to
  the worker at work in a folder when it runs in a terminal. A screen's go with its own message
  (drawer-decision-16).
- **pane.close** (`pane:close`, `pane release`): an open worker dropped, and a
  card record's claim on it ended.
- **pane.send** (`pane send`): a screen's prompt, or typed into the shell; an
  agent a main sends text becomes that main's worker, the text ending with the
  line telling it to report there, when it reports its turn ends (a Claude
  screen, or Claude Code started as a worker).
- **pane.model** (`pane model`): a running worker moved onto another model, a
  screen through session.configure, an agent of the runner's through
  agent.choose, a terminal typed `/model <name>`.
- **pane.claim** and **pane.release** (`pane claim`, `pane release`): bound by
  the session command, `session-requests.ts`, on its ledger of who claimed and
  ran each pane; the asker's right to the pane is checked there first.
- **pane.restore** (a project opening, the manager once the hosts answer): what
  each pane the last run left comes back as, a kept shell adopted, a saved
  conversation through pane.dispatch, a worker screen over its pane, the
  editor's nvim as the editor.
- **pane.reap** (the window saying it has reopened its session, after the
  manager's restore): every kept shell no page took back whose project the
  session never named killed and its scope stopped; one of a session project
  that did not open kept for its open. The status bar names both. Then every
  port lease of this copy whose pane has no live shell is dropped, what a crash
  left ([command](../command/README.md), pane ports).
- **pane.restart** (`pty:restart`, Enter on an exited pane, and a dispatch
  starting a pane's shell over): the shell started again unless one runs, and
  the old shell's scope stopped.

- **worktree.make** (a ship, a review, `pane run --worktree`): a card's branch off origin's base, a
  reviewed card's branch checked out again, or a throwaway named after its prompt, each made only
  there. Only the throwaway takes the project's queue and fetches, twice, then from the
  remote-tracking ref with a warning; the ship and the review hold the queue already, and it is
  not re-entrant. A throwaway with `--from <ref>` is `git worktree add` at that ref after a fetch of
  the base's remote: on that branch, fast-forwarded to its upstream, or detached at a commit, a
  tag or `origin/x`. Each then gets its project's `worktreeSetup` (projects.yaml), else the frozen
  install its lockfile names; a failed one is logged, not undone.
- **worktree.sweep** (launch, after pane.reap): every throwaway worktree on disk, found by its
  marker, given back to a pane standing in it, otherwise removed unless it holds work no remote
  has; one log line says each.
- **worktree.remove** (`worktree:remove`, `pane release`, a throwaway's pane closed, the sweep, the
  review, the leftover sweep):
  `removalOf` says, per door, whether it is forced (only the dialog's, after
  you said yes), queued on the project (all but the review's, which holds it)
  and logged (all but the review's, which writes on the card). The keeper does
  the rest: refused once with changes, shells killed and screens closed.

- **project.open** (`projects:open`, `project open`, `pane claim --project`):
  waits for the pane and screen hosts, refuses a folder that is not there,
  opens over a dead page, and starts main and waits for it only for the
  command. The picker's folder dialog and path check stay its
  door's, `project-actions.ts`.
- **project.close** (`projects:close`, `project close`): `closeRefusal`, asked
  here alone. The close key asks it twice, `onlyCheck` before its question and
  again with the close, naming the panes by the page's names; the command
  names them by default and asks no question.
- **project.focus** (`project focus`, a notification's click): the window to
  the front on the project's main, or on the pane the banner named.

- **session.start** (a restart, a kept worker screen, `project open`): whether a
  page's main starts before anyone looks at it (`startsAtOpen`, only for a
  restart's, or with a message on its way to it); the command's answers once main can be reached.
- **session.reset**, **.resume**, **.branch**, **.rewind** (/clear, /resume,
  /branch, /rewind): the slot's conversation (`chat/slot-conversation.ts`)
  says `keeps` on main's worker screen, which refuses all four. All four are
  refused too while the slot's session is mid-turn or a question waits
  (`working`, from its session state). A resume of a conversation a pane runs,
  or main's on a screen opened by hand, is refused; a rewind counts the code
  back by a dry run first.
- **session.rename** (/rename, the drawer's F2): the conversation's one name,
  written as its transcript's title and its drawer row's label from either door
  (actions-decision-7).
- **session.remove** (the drawer's Delete, a gone row's ×): the row moved into
  Memory, refused while the conversation runs, with resume's own sentence
  (`stillRunning`), or ran under a minute ago, before a sweep could see it.
- **message.send** (`message send`): one session's message to another, by name.
  The sender is the door's (messages-decision-7); refused for a name nobody
  has, itself, and two that answered each other too often.
- **session.report** (a Stop hook's notify): the worker's last message kept on
  its row, cut down, for its Memory entry.
- **session.configure** (model, mode, effort, fast): kept for the next start,
  and the running session moved onto it; none is started for it.
- **session.compact** (main's minute timer, a notice about to be told): a
  page's main over `main.idleCompactionTokens` sent `/compact`, warm at 50
  idle minutes or cold ahead of the notice (chat-decision-18).

- **page.tick** (`page:tick`): a manager page's task item ticked or unticked,
  its `[ ]` or `[x]` rewritten on its line in `~/.dashboard/pages/<file>`;
  refused when that line is not the task item the screen drew (docs/manager#pages).
- **settings.write** (`settings:write`, launch's host token, a remote join
  saving its address): the settings' one writer. Keeps the change as main's
  live copy with the shell it picks, then writes the file; a pane already
  running keeps its shell. A save main makes on its own (launch's host token,
  a remote join) is told to the window even when refused, since its copy is
  what its next save writes whole; the screen's own `settings:write` is not
  echoed back. The launch tidy (`tidySettingsFile`,
  `settings-store.ts`) still rewrites the file's own lines outside it.
- **settings.cap** and **settings.pace** (`dashboard budget --cap`, `--pace`):
  the budget limit written into settings.json from outside the app, every other
  line left as it was (`writeSettingsSection`, their port); a running app adopts it.
- **settings.proxy** (`dashboard browser proxy set`, `clear`): `browser.proxy`
  written the same way, refused when the server or hosts would read as none.
- **settings.workers** (`dashboard workers --model`, `--effort`, `--every-model`):
  `workers.model`, `workers.effort` and `workers.everyModel` written the same way
  (`writeSettingsSection`, its port), only the ones given, all checked before the
  one write; `none` clears one; the next start reads them.
- **settings.profile** (`settings:profile`, the welcome screen): the agent, model
  and permissions of the profile the rule for every purpose names, or a first one,
  written the same way; refused for an agent with no recipe, or one that needs a
  model and has none.
- **settings.adopt** (main's watch on the settings folder): a file that changed
  on disk to something main does not hold becomes main's live copy with its
  shell, and the window's; nothing is written back.

- **browser.open**, **.close**, **.switch** (`browser:open`, `browser:close`,
  `browser:switch`, a page's new window for the open and a page closing itself
  for the close): a project's tabs, a new one on screen; a closed one hands the
  screen to the one after it, but a popup that closes itself hands it to the
  page that opened it while that is open.
- **browser.navigate**, **.step** (`browser:navigate`, `browser:step`): the tab
  on screen to an address, or back, forward or loaded again.
- **browser.show**, **.hide**, **.focus** (`browser:show`, `browser:hide`,
  `browser:focus`): the tab on screen drawn in a box of the window, or none, and
  the keyboard into it. **browser.reset** (a project closing, `browser:reset`
  when its page leaves the screen): every tab of it gone.
- **browser.claim**, **.release** (the browser command; a release of every tab
  of a pane from the sweeps that let a pane go): who holds a tab.
  **browser.revoke** (`browser:revoke`, the revoke key): the tab on screen taken
  back from its agent. **browser.resize**, **.click**, **.type**, **.press** (the
  browser command): what an agent does to a page it holds; open, navigate and
  step take the command's pane and tab too. All in `src/main/actions/browser/`
  ([browser](../browser/README.md)).

- **processes.install-slices** (launch, on Linux once systemd answers): writes
  `agents.slice` and `panes.slice` into the user's systemd folder where missing,
  never over one that is there, and reloads the manager only when it wrote one
  ([processes](../processes/README.md)).

- **processes.stop-earlier-mains** (launch, on Linux once systemd answers, and
  a main about to start whose name one still held): stops the main sessions an
  earlier launch left running, waits for the stop, and answers what is left
  (processes-decision-6).

- **agent.start**, **send**, **answer**, **cancel**, **stop**, **list**, **read** (the hidden
  `dashboard agent`), **open**, **choose**, **withdraw** (an agent's pane): a session of an agent
  over ACP, in the runner. The pane uses send, answer, cancel and stop too. open starts an agent
  before anything is said to it, choose sets its model or effort, and withdraw takes back a message
  that waits for the turn to end. send, answer and choose start the agent again when it is not
  running ([agents](../agents/README.md#the-runner)).

Everything else that changes state still does it from its door. Every one of
them, the action it moves behind and the order the nouns move in are in
[`inventory.md`](inventory.md); `bypasses.test.ts` pins the calls and wrappers
that still do the work themselves; the rows it does not pin are held by the
rule alone (actions-rule-1, actions-decision-4). An action's parser or run is
not exported unless another file names it, so a new door reaches it only bound,
through the registry (`exports.test.ts`).

Only card.move, page.tick and settings.write have a channel of their own name
(`card:move`, `page:tick`, `settings:write`); settings.write's is the one that was there, answering
with the shell rather than the action's result. The pane and project actions answer on the channels
and commands that were there before (`pane:add`, `pane:close`, `sessions:resume`, `projects:open`,
`projects:close`, `pane claim`, `send`, `release`, `run`, `project open`, `close`, `focus`), and so
do the session actions (`chat:reset`, `chat:resume`, `chat:branch`, `chat:rewind`, `chat:rename`,
`chat:configure`, `sessions:rename`); a screen that needs ship or review registers its channel in
the same change.

The board asks card.move only for a move that changed the column
(`screenMoveEntry` in `column-entry.ts`), in either direction, as the agreed
design has it. A card in Done cannot be moved by key at all, only dragged
(board-decision-3), so a finished card is never walked back into a review and
a ship by mistake.

A move carries its source: `user` from the screen, `command` from the command,
`automatic` from the review sweep. The door sets it; a caller cannot. An agent
editing its worktree's board, or its checkout's from the worktree, is not a move request
and starts nothing.

## The setting

`review.autoLoop` in settings.json, the Review loop row on the settings screen,
default on. Off, a card whose pull request opens is moved into Review by the
sweep and waits; a move into Review by hand or `dashboard board review <id>`
starts its loop. A card whose branch an agent in the sandbox worked on waits the
same way with the setting on, and says so (workers-decision-26): `card.review`
goes by the source of the move or the command that asked.

## How one is written

`action('card.move', { words, input, run(ports, input) })` in
`src/main/actions/action.ts`. `input` is the one check of what came in, at the
edge; `run` returns a result with an `output` line or `{ refused }`
(errors-rule-2); dependencies come in as ports, so a test passes fakes. `words`
names the command's positional words after the verb, and `cardIds` the fields
holding a card id: `bind` makes each whole against the project's board before
`input` reads it, through the action's `board` port, so a short id works from
every door and one two cards start is refused there. `card-ids.test.ts` fails
an action that reads a card id without naming it, and pins where a card id is
parsed as a flag (`session-cli.ts`) and each `wholeCardId` call that makes
`pane run --card` and `pane landed --card` whole. `bind` gives an action its
ports, and `registerActions` and `actionRequests` bind each action to its
channel (`<noun>:<verb>`, app-rule-1) and its board verb, once. The command's
side is `APP_VERBS` in `board-cli.ts`; `action.test.ts` pins that it matches
what `cardActions` serves.

## Files

Folder: `src/main/actions/`.

- `action.ts` — the action shape and the registry
- `bypasses.test.ts` — the calls and wrappers that change state outside an action, and where
- `exports.test.ts` — every export here is named by another file
- `input.ts` — the input checks every action and the workers that parse a door's words or a
  stored file share: filled text, a slot, a process id, a project folder, `paneIdInput` and the one
  `NO_PANE` refusal every action reading a pane id gives
- `card/card-actions.ts` — main's wiring: shipFlow, reviewSweep and the three
  card actions with their ports
- `card/move.ts`, `card/ship.ts`, `card/review.ts`, `card/card-input.ts`
- `card/project-board.ts` — whether a folder's board is a project's own
- `pane/pane-actions.ts` — main's wiring: dispatch, open, close, send, restore,
  restart and reap with their ports
- `pane/dispatch.ts` — pane.dispatch and `paneKind`
- `pane/open.ts`, `pane/continue.ts`, `pane/close.ts`, `pane/send.ts`, `pane/claim.ts`,
  `pane/release.ts`, `pane/restore.ts`, `pane/restart.ts`, `pane/reap.ts`
- `worktree/worktree-actions.ts` — main's wiring: make and remove, and each door's port into them
- `worktree/make.ts`, `worktree/remove.ts`
- `session/session-actions.ts` — main's wiring: the session actions, their ports
  and the screen's doors
- `session/start.ts`, `session/reset.ts`, `session/resume.ts`,
  `session/branch.ts`, `session/rewind.ts`, `session/rename.ts`, `session/remove.ts`,
  `session/report.ts`, `session/configure.ts`
- `message/send.ts` — bound to the mailbox in `messages/app-mail.ts`
- `session/chat-rename.ts` — what `/rename x` on the Claude screen renames, and
  when it is refused
- `session/conversation-ports.ts` — what reset, resume, branch and rewind ask of
  the session: the slot's conversation, never which kind of slot it is
- `settings/settings-actions.ts` — main's wiring: settings.write, the screen's `settings:write`, and
  telling the window of main's own saves
- `settings/write.ts`, `settings/adopt.ts`, `settings/budget.ts`
- `page/tick.ts`, bound in `main/pages/pages-ipc.ts`
- `src/shared/board/column-entry.ts` — the transition table

## Scenarios

- Given a card in Todo, when `dashboard board move <id> Ship` runs, then the
  card is written into Ship and shipped, exactly as a drag into Ship does
  (`move.test.ts`).
- Given `review.autoLoop` off, when a shipped card's pull request appears, then
  the card is moved into Review and no review starts until it is moved into
  Review by hand or `dashboard board review <id>` runs (`review-flow.test.ts`,
  `column-entry.test.ts`).
- Given an agent moving its card on its worktree's board, when the move lands,
  then nothing starts (`column-entry.test.ts`), and `board move <id> Review`
  there is a file edit that exits 0 without asking the app (`board-cli.test.ts`,
  `linked-worktree.test.ts`). So is the same move run in a worktree with no `.dashboard`, on its
  checkout's board (`onProjectBoard` in `linked-worktree.test.ts`).
- Given a conversation on the Claude screen, when you `/rename` it, then the
  drawer lists it by that name too; renamed in the drawer, `/resume` lists it by
  the drawer's name (`rename.test.ts`).
- Given main's worker screen, when you send /clear, /resume, /branch or /rewind,
  then each is refused and the conversation stays (`conversation.test.ts`).
- Given a refused ship, when the board or the command asked, then the card stays
  where it was put and the answer says why (`move.test.ts`).
- Given a new IPC handler that calls `worktrees.remove` itself, when the tests
  run, then `bypasses.test.ts` fails naming the file.
- Given an action's parser exported with no other file naming it, when the
  tests run, then `exports.test.ts` fails naming the file and the export.
- Given a removal from the worktree dialog while a ship of the same project is
  running git, when you press `d`, then the removal waits for the ship rather
  than racing it onto git's lock (`remove.test.ts`).
- Given a card's `pane run` into a pane another card's record still names, when
  it starts, then that record gives the pane up and the card's names it
  (`worktree-keeper.test.ts`).
- Given a Claude of yours running in a terminal pane, when the app restarts,
  then it comes back through pane.dispatch on its conversation, not typed into a
  shell (`restore.test.ts`); it is logged as an agent start, and once you exit
  it the pane reads exited and Enter gives a shell (checked by hand).
- Given a conversation in the drawer, when you press Enter on it, then a new
  worker runs it through pane.dispatch, never a shell typed into
  (`open.test.ts`).

## Known limits

- A card shipped from the command stays in the Ship column on the project's
  board. Walking a shipped card back to the column it came from is still the
  board view's (`bringHome` in `ships-away.ts`), so only a ship from the screen
  goes home.
- `ship`, `review` and a `move` into Ship or Review need the running app, of the
  same build as the command; a rebuilt command against an older app is refused
  until the app is restarted. Every other move, and every move on a worktree's
  board (a folder in `<project>.worktrees/`, or its `worktrees` folder, whose
  `.git` points back into that project, `linked-worktree.ts`; a bare
  repository's checkout is a project and keeps Ship and Review), is
  a file edit (`asksApp` in `board-cli.ts`) and works with the app closed. An open app is asked
  first whether a run is on the card (card.held).
- Shift+Right through Review to Done, slowly enough that each save lands before
  the next keystroke, starts the review loop at the Review step: the walk is
  read one step at a time.
