# Panes

A project's terminals: the main session in a column on the left and the worker
panes in a scrolling list on the right. Each pane is an xterm over a pty that
the pane host runs, a node process outside the app, so the shell outlives a
quit, a crash or an update (panes-decision-1). What a pane printed is read for
links, bells, a name and whether it is busy.

## On screen

What each screen does, in full. The help dialog keeps only a short
blurb for it; this is where the rest lives.

The project's main session on the left, full height, beside every view
([app](../app/README.md#main-and-the-view)), and its worker panes in a list down the right. The
manager has the same screen, first along its strip and reached with the terminals key: its main is
main-manager, working with its workers in ~/.dashboard, where projects.yaml describes every project,
and the board key or a click on the strip leaves it.

Main is Claude Code, or [the agent you chose](../agents/README.md#main-its-workers-and-the-manager),
drawn as a page rather than a terminal (its keys are in Ctrl+H), started the first time you show it,
another agent as its page opens, and told to
dispatch the tasks you give it — do this, review that, research the other — into
workers rather than run them itself. It does that with DASHBOARD_COMMAND, a
command every pane carries: run `node "$DASHBOARD_COMMAND" pane` to see what it
takes (DASHBOARD_SESSION, the older path to the same program, still works). Its
project words, `node "$DASHBOARD_COMMAND" project find <word>` and
`project list`, look up any project you describe in ~/.dashboard/projects.yaml — its folder, site
and deploys — by its name or another name it goes by; `project init` writes a first one from the
open and recent projects, and never over one that is there; `project open <name>` and
`project close <name>` open and close one by that name exactly: close is refused while any of its
panes is running something, as the close key is, and otherwise asks nothing.
`pane claim --project <name>` opens a worker on that project's page instead, opening the project if
it is closed, and `pane list --all` lists the panes of every open project.

A worker it starts runs in auto mode, ends by sending main a message, and says
so on its pane either way: a red border while it waits on a permission, which
rings like a bell and raises a notification, and a green one when its turn is
over. Going to the pane clears the colour, and so does the worker getting back to
work. Main only runs a worker in, or closes, a pane it started, one it sent
work, or one with nothing running in it. Main's own `pr land`, or its move of
the card into a finished or cancelled column, closes the worker's pane and says
so on the status bar; never the pane you are in on any screen, a pane on the
manager page, one waiting on a question or mid-turn, or the pane that ran the
command. Nothing closes one on a timer (workers-decision-1).

On a project's terminals the **+** button in the title row, left of the view icons, opens a list of
three, New Terminal, New Claude and New Agent: the arrows walk it, Enter or a row's digit
chooses, Escape closes it. Each has its own key too. The manager's terminals have the three
side by side instead. New Terminal opens a plain shell at the bottom of
the list; on a mac a login shell, as Terminal.app starts one, so `.zprofile`'s
Homebrew is on its PATH (`-l`, none on Linux or for PowerShell: panes-decision-2).
New Claude opens a Claude screen there instead, in the project's folder, empty
until you type its first prompt: your own Claude, not main's worker
(workers-decision-7). New Agent opens an agent of the runner's there
([agents](../agents/README.md#the-screen)). The + button's
list has the keyboard while it is open; a key, or one of the manager's buttons, leaves it where it
was until the new pane opens and takes it. A project's terminals with no worker say so, and name
the + button. The close key, or the cross in a worker's header, closes it, asking first if
something still runs in it; the fold key, or the arrow beside the cross, folds it to its header so
the others share its room, and a click on that header or moving to it opens it again. The first
focus key is main and the next eight count down the list; past those, the down and up keys walk it,
and it scrolls to keep the pane you are in in sight.

The panes keep running while you are on another project or another view, so a
long job is still going when you come back. Ctrl+C in a pane is the shell's
interrupt, and stops even a program printing flat out at once: a pane is read
no faster than it draws, so nothing is left queued behind the key. Because it
is the interrupt, off a mac copy and paste have keys of their own, listed in
Ctrl+H; a mac copies and pastes with Cmd as anywhere.

The panes are laid out by mouse or by key, and the layout comes back after a
restart (panes-decision-4). Drag the gap between main and the view beside it, the worker list or any
other, to make main wider or narrower, or press the grow and shrink keys (Alt+= and Alt+-;
Alt and `+` grows too) in main. Drag the gap under a worker, the one between it and the
worker below, to trade height with that worker, or press the same keys in the worker: a worker grows
against the next open one below, or the one above at the bottom of the list. A gap with no open
worker under it takes no hold. Neither column goes under a fifth of the page, and a resize leaves no
worker under half an even share, drawn or once a folded worker opens; a close beside it
can, and the keys grow it back (panes-decision-7). The workers left open fill the list between them
when one folds or closes; the last to go brings a collapsed main back. Drag a worker by the grip in
its header, beside the changes, fold and close buttons, to another place in the list (a blue line
says where it will land), or press Alt+Shift+K and Alt+Shift+J to move it up or down a place.
Escape, or the window losing focus, gives up a drag and leaves everything where it was. Main always
keeps the left column. Taking hold of a worker's grip or edge puts the keyboard in it first, the way
a click on a row selects it. The focus keys and the up and down keys follow the list as it is drawn,
and a new worker opens at the bottom of it. A worker that did not come back after a restart takes
its place and height with it. The manager page's layout lasts until the app quits: no session page
holds it. A host change starts the workers' order and heights over and keeps the split.

One of them at a time can be zoomed to fill the page and put back; while one is
zoomed, moving the keyboard to another worker moves the zoom with you, and moving
it to main ends the zoom. A click on text in the zoomed pane, or a dialog over
it, leaves it zoomed.

One of them can be running an agent in a worktree instead of the project's own
checkout — a card shipped into that pane — and the status bar names the branch
of whichever pane you are in whenever it is sitting in a worktree, the agent's
and the shell it leaves behind, so a command typed there does not land in the
wrong place. When the pane is running a Claude Code agent the status bar also
says what that agent has cost in tokens so far, read out of Claude Code's own
logs on this machine — nothing is asked of any server.

Each worker, and main, is drawn as its own card, 8px from the next on the darker colour the view
paints, which is the gap you drag (panes-decision-11). A 28px header along its top holds a state
dot, the name (`fix the login · terminal 3`) and a worker's grip, fold and close buttons; a click on
it puts the keyboard in the pane. What is under it, a terminal or a screen, has 12px of room round
it. The dot has the drawer's Sessions dots' colours and words, the word its tooltip: yellow working,
red waiting on you, green ready or done, grey a shell with no agent. A screen's own turn says it,
the usage limit main waits out or a pane does is said at once, and the workers' roster says the
rest: a stall, a pause, a worker in a terminal. The card with the keyboard has its border in the
focus colour and its header tinted; the others' contents dim a little, except one waiting on you,
whose border is red. A finished worker's border is green until you go there. A folded worker is its
header alone. The editor fills its window unframed, as before. In the v3 look the
header is 36px, has no fill of its own, and says the state in words before the buttons, "Working" or
"Needs you" (`headerWord`); a narrow header drops the word whole before it cuts the name.

A pane says what is in it as well as its number. A program can name its own pane
by setting the terminal title — every shell does it on each prompt, and an agent
can be told to say what it is working on — and the name key names one yourself,
which beats the title and lasts across a restart. A pane main starts work in is
named for that work, over the title and under a name you typed: `pane start
--name`, else a shipped card's title, else the
first words of the prompt's first line. `pane list` and `pane status` print the
same name in their label column. Main forgets it when the pane closes or the
next start there names nothing; after a restart a card's agent is named again
from its card, whether the pane host kept it or its screen came back, any other
worker is not. Leave the box empty to go back to main's name, else the title. A
title goes when the program that set it exits, so a pane waiting on Enter to
restart is back to main's name, or its number when it has none. A long name is
cut to what the header has room for. The name leads the label, `fix the
login · terminal 3`, so a narrow pane keeps it; the number stays beside it,
because the focus keys are numbered (panes-decision-6). A workers popup row puts
the project first, then the label: `api · fix the login · terminal 4`. A name
loses its control and format characters (a bidi override would turn the number
around) and keeps the joiners a word or an emoji needs.

A pane that rings the terminal bell to ask for you puts a pulsing red dot on its
project along the top, turns that name yellow, and raises a system notification
once if the window is behind something else. The status bar at the foot says
which pane. Clicking that notification brings the app forward on that pane.
Going to the pane clears it. A bell is checked a second later against what the
pane has on screen, so an agent that rings on its way past something and keeps
working is left alone.

Whatever needs you, a pane's bell, a worker's permission, main's question or a
worker finished with its report unread, is also named in the title row, left of
the + button and the view icons, `api · terminal 3 is waiting on a permission · +1`. A pane asking
plays a short sound once, whether the window is in front or not
(panes-decision-8); a finished worker is shown without one. Finished is the
verdict main's stop notice is told on (`stop-notices.ts`): a turn that ends
waiting on its own work, a CI wait or a job, is not one. The finished mark
comes off once main has read the report, taken with the stop notice or sent
before it, so it stands only while main's turn holds the notice or for a turn
you typed into the worker (panes-decision-9). The notice and the desktop banner
name a pane by the name main gave it, its card's title or its first prompt's
words, else the shell's title. A worker of main's keeps that name through a
restart, with no card too: it is saved with its screen or its conversation. The
notice names the newest pane asking, else the newest finished worker, and counts
the rest; a click on it,
or the jump key (`needs-you-next`, Ctrl+Shift+J), goes to that pane while it is
asking; past a finished worker, whose report main reads, the key walks the
manager's list as before. A need is announced
once: a pane ringing again while it is still marked plays nothing, and one that
went and came back plays again. Main asking while its screen is in front of you
is neither named nor sounded. The project's tab carries the red dot while
anything on it asks and a still green one while only a finished worker waits to
be read, with the same words as a tooltip. A worker getting back to work clears
its bell as well as its border. The Sound row in settings (`notices.sound`)
turns the sound off; the notice stays.

The scrollback key takes you to the nvim screen with the pane you are looking at
open there as a file — the last 5000 lines a worker printed, 10000 for the
editor, scrollback and screen alike, which is as far back as a pane remembers.
The pane keeps running meanwhile, and the file is a copy: editing it changes
nothing in the pane it came from.

A file path a pane prints — src/main.ts, or src/main.ts:42 with a line, :42:7
with a column too — underlines under the pointer, and clicking it opens that
file in this project's nvim at that line, in the window you were editing in
rather than a new tab, or in VS Code when Settings says so (nvim-decision-3). The file key does the
same from the keyboard: it puts a letter over every path on the pane's screen, the newest output
getting a first, and typing a letter opens that path; Escape, or any other key without a modifier,
puts the letters away. A relative path is looked for in the folder the pane's shell is in now, then
the folder the pane started in, then the project, and a path that names no file there stays on this
screen and says so in the status bar. A path or web address cut onto a second row, by the terminal
or by an agent indenting the rest, is read whole from either row as long as the cut falls after its
first slash; one that only reaches the edge the pane had when it was printed can take the first word
of an indented row under it.

On Linux each pane's shell runs in a systemd scope of its own, an agent's under
agents.slice with a memory cap and every other under panes.slice, so one
agent's test run cannot swap the desktop; [processes](../processes/README.md)
says how, and what the pane keeps of it. Closing or releasing a pane stops its
scope, so a dev server an agent detached there ends with the pane.

### The terminal panel

Cmd+J (Ctrl+Shift+backtick off a mac, keys-decision-8) slides a terminal up from the foot of the
window, over whatever view you are on: the panes, the board, the notes, the browser, a Claude
screen, on a project or the manager. Nothing under it moves. Its shell is a plain one in the
project's folder (`~/.dashboard` on the manager's page), one per project, started the first time
you open it there. It is no worker: main never runs anything in it, and the `pane` commands do not
list it. An agent you start in it uses the browser and runs jobs with `--wait`; without it, a job's
result goes to the project's main. It cannot send messages: the app knows of no session there.

The same key hides it, and the shell runs on. So does going to another view or tab, which would
otherwise open under it. Escape goes to the shell. A click on the page above leaves the panel up and
gives the page the keyboard. The top edge drags its height, or Alt+= and Alt+- step it while you
type in it, from 120 pixels to four fifths of the window; the height is one for the app and is kept.

## Files

Folders: `src/main/panes/`, `src/shared/panes/`, `src/renderer/panes/`.

- Layout: `pane-arrangement.ts` (the order and the heights, and the parse of the
  saved layout), `pane-arrangement-view.ts` (the workers' drag
  handles, the keys and the drawing, by CSS variables and flex `order`),
  `page-sides.ts` (the split between main and the view, and which side has the keyboard;
  app-decision-4), `src/renderer/app/page-sides-view.ts` (main's card and the line, drawn and
  dragged), `src/shared/keys/pane-layout-actions.ts` (the layout keys' rows) and
  `src/renderer/app/apply-layout.ts` (the layout put back at a restore).
  `src/renderer/panes/edge-drag.ts` decides what a drag of a worker's edge writes and when it stops
  holding. `src/renderer/app/pointer-drag.ts` holds a handle while it is dragged, the drawer's edge
  too, and gives it up on Escape. The drop line is `src/renderer/app/drop-marker.ts`, and
  `src/renderer/app/drop-row.ts` says which row a pointer names, for both lists.
- The terminal panel: `terminal-panel.ts` (shown, hidden, its height and the keyboard),
  `panel-keyboard.ts` (who has the keyboard after), `terminal-panel.css`, its keys in
  `src/shared/keys/panel-actions.ts`; its shell is the pane at `PANEL_INDEX`, built by `page.ts`
- A card's header: `pane-header.ts`, and `pane-state.ts` for which state its dot says; its style is
  `index.css`'s `.pane-name`, and `frame-v3.css` in the v3 look; `pane-limits.ts` has the usage
  limit each pane waits out
- Pane: `pane.ts`, `pane-actions.ts`, `pane-channels.ts`, `pane-layout.ts`,
  `pane-openers.ts`, `pane-reading.ts`, `pane-screen-copy.ts`, `pane-sends.ts`,
  `pane-output-wiring.ts` (output, start, exit and the working report), `terminals.ts` (with the
  one test of a pane id, `isPaneId`, its pattern `PANE_ID_SOURCE` that pane links and worker
  notices are built from, `paneFromId`, the one reader of an id's slot and index
  (`pane-id-splits.test.ts` fails a hand split of an id), and `isCommandPaneId`, the commands' ids,
  which leave the editor and the terminal panel out), `jumps.ts`,
  `slot-panes.ts` (main's reading of each project's panes: its slot, its open workers, which has an
  agent and which is still working), `agent-in-worktree.ts` (the worker at work in a worktree, which
  a ship and `pane run --card`/`--in` refuse on)
- Shell and process: `shell.ts`, `process-tree.ts`, `shell-directory.ts`,
  `shell-directory-lookup.ts`, `working-panes.ts`, `waiting.ts`.
  A kept shell's pane id as this run numbers it is read by `../workers/own-pane.ts`.
- Pane host: `pane-host-protocol.ts` (with the older versions' sockets,
  `olderHostSockets`), `host-socket.ts` (shared with the screen host,
  workers-decision-6), `host-build.ts` (a host of another build,
  panes-decision-3), `pane-host-server.ts`, `pane-host-entry.ts`,
  `pane-host-client.ts`, `pane-shell.ts`, `pane-shells.ts`, `adopted-pane.ts`,
  and `vite.pane-host.config.ts` at the root
- Output no faster than it draws: `output-pauses.ts`, and `write-flow.ts` in
  the renderer
- What a Claude in a pane says of itself: `program-status.ts` (OSC 7501, read off
  the pty in `pane-shells.ts`)
- Links in output: `links.ts`, `wrapped-links.ts`, `print-widths.ts`
- Off screen: `paused-selection.ts`, which keeps xterm from redrawing a
  terminal it has paused, or a shown one's selection when there is none;
  `.page[hidden]` in `index.css` is what moves a hidden page off screen so
  xterm pauses it

## Scenarios

- Given any view of a page, when you press Cmd+J, then the terminal panel slides up over it with the
  keyboard in its shell; pressed again, it hides at once and what had the keyboard has it back: the
  prompt's box, a pane, the board, the web page.
- Given the panel has the keyboard, then no key of the view under it is heard: a bare D on the board
  or Escape on a Claude screen goes to the shell. The global keys still work, and copy, paste and
  clear line act on the shell.
- Given the panel over the browser, then the web page is off the screen until it hides
  (browser-rule-1).
- Given a dialog opened from the panel, when it closes, then the keyboard is back in the panel.
- Given a program running in the panel, when you hide it, change project or quit the app, then it
  runs on, and what it printed is there when you open the panel again. Without a pane host it ends
  with the app, and the quit question counts it as it does a worker's.
- Given a program running in the panel, when you close the project, then the close is refused naming
  `terminal panel`, as for a worker.
- Given the panel's shell rang its bell, then its project is marked as for any pane, and going to it
  opens the panel. The manager lists it under its project while its shell runs.
- Given you typed `exit` in the panel, when you press Enter in it or open it again, then a new shell
  starts.
- Given Claude Code starts in a pane, when it probes for OSC 7501 (the Program
  Status Protocol), then main answers before the pane sees it, and from then on
  Claude says in the pty whether it is working, blocked, done, idle or failed.
  The format has no document: it is read from the bytes Claude Code 2.1.332
  writes, and a sequence it does not read changes nothing.
- Given a pane whose shell exited, when a new shell starts there (Enter, the nvim key, a
  ship or a dispatch), then the pane is cleared first: main's one spawn sends `pty:start`
  and the renderer's `restartPane` resets the terminal and its print widths.
- Given a pane you are not looking at, when it rings its bell, then the pane is
  marked and a notification click takes you to it.
- Given a project's terminals with no worker, when you look right of main, then a line says so and
  names the + button; a worker opened, folded or not, takes the line's place.
- Given the + button's list open, when you press Escape, then it closes, nothing opens, and the
  keyboard is back on the page, or in the panel that had it.
- Given a worker you are not looking at, when it asks, then the title row names
  it with one short sound, Ctrl+Shift+J or a click lands on it, and a second
  ring while it is still marked plays nothing.
- Given main's worker whose turn ends, when it waits on CI or a job, then it is
  not marked finished; when it ends with nothing running, then it is named
  finished without a sound until main has read its report.
- Given a link wrapped onto the next row, when you click it, then the whole link
  opens in the browser.
- Given a worker pane is focused, when you zoom it, then it fills the page, and
  zooming again puts the layout back.
- Given a zoomed worker, when you select text in its conversation, then it stays
  zoomed and the text can be copied.
- Given a pane printing flat out, when you press Ctrl+C, then it stops printing
  within a fraction of a second, with or without the pane host.
- Given the window reloads or goes to show another host while a pane is paused
  for drawing, when a second passes, then the pane's shell is read again.
- Given a pane on Linux, when you press Ctrl+Shift+C and Ctrl+Shift+V, then the
  selection is copied and the clipboard pasted.
- Given a project behind another one with its panes printing, when you come back
  to it, then every pane shows its latest output and scrolls back through
  everything it printed meanwhile.
- Given a pane link on the Claude screen, when you click it, then the page
  holding the pane comes forward with the pane focused, the way a notification
  click lands (see [chat](../chat/README.md)).
- Given a shell that has finished what it ran, when anything asks whether the
  pane is busy, then one answer says it is free.
- Given a pane `pane claim` has just opened, when `pane run` asks whether it is
  busy before `systemd-run` has started its shell, then it is free; a
  `systemd-run` you start at the prompt once the shell is up reads as a program
  like any other.
- Given a Claude or agent worker that is folded or scrolled out of the column, when its turn starts,
  ends or stops on a question, then the dot in its header says so at once, though the screen under
  it is not painted until it is back.
- Given the v3 look and a pane too narrow for its name and its state's word, when the header is
  drawn, then the word is gone whole and the name keeps the room.
- Given your main waits out a usage limit, when you connect to a host whose main is ready, then the
  host's main has a green dot and no `usage limit until`; back home, yours says what holds by then.
- Given an agent started in a pane whose shell was killed for it, when that
  shell's end arrives after the agent's start, then the agent goes on reading as
  running and main is told nothing of it.
- Given a worker pane running a job, when the app quits, crashes or is updated
  and opens again, then the pane comes back with the same shell, its screen and
  the job still running.
- Given Windows, when the app quits and opens again, then every pane comes back
  the same as on a mac or Linux.
- Given another user on the same Windows machine, when they open the pane host's
  pipe, then they hear no screen and the app keeps its panes.
- Given another user on the same Windows machine listening on the pane host's
  pipe name before it starts, when the app connects, then it hears only `hello`,
  since it cannot answer the nonce with the token's proof, whether it answers
  `panes`, answers `busy`, closes or says nothing; the status bar says shells
  die with the app this run, and the next launch uses a new name.
- Given a pane the pane host kept, when its project is closed or the pane is
  closed, then its shell is killed.
- Given a pane host already running, when a second one starts on the same socket
  (two launches at once), then the second exits and leaves the socket to the
  first, so no shell is left where no app can reach it (workers-decision-6).
- Given a pane host that cannot start (no `$SHELL` set, no `node` on the login
  shell's PATH, or on Windows on the PATH), when the app starts, then the first
  project opens without waiting for it, the status bar says why and that shells
  die with the app this run, and the panes work as before. Only a host that may
  still answer is waited for, five seconds at most.
- Given no pane host this run, when you close the window, then the quit question
  says every shell is killed.
- Given the installed app running, when a development build on the same user
  data starts, then the installed app keeps its panes and the development build
  runs its shells itself.
- Given the installed app, when a pane's shell starts in the pane host, then it
  runs. The host is plain node, so it loads node-pty from `app.asar.unpacked`,
  and on macOS node-pty 1.1.0 turned that path into `app.asar.unpacked.unpacked`
  looking for its `spawn-helper`: every shell died with exit 127. Linux and
  Windows use no `spawn-helper`, so only a mac build shows the bug.
  `patches/node-pty@1.1.0.patch` adds `.unpacked` only where it is missing.
- Given a fresh mac worktree, when `pnpm install` has run, then a pane's shell
  starts. node-pty 1.1.0's tarball ships its prebuilt mac `spawn-helper`s
  without the exec bit, and with no `build/Release` node-pty spawns through
  them: every spawn failed with `posix_spawnp failed`. The same patch sets the
  bit, and `spawn-helper.test.ts` checks both prebuilt helpers on every OS but
  Windows.
- Given a mac checkout that has installed once, when `pnpm install` runs again
  on top, then a pane's shell still starts. pnpm sets the helpers back to the
  tarball's 0644 on that install, and the root `postinstall`
  (`scripts/node-pty-exec-bit.mjs`) sets them to 0755 again, which
  `spawn-helper.test.ts` checks by running it on a helper set to 0644. pnpm's build cache
  stays off, so the reset reaches no other checkout (workflow-decision-3).
- Given a shell the pane host cannot start, when its pane asks for it, then the
  pane shows exit 127 and the log's line for the pane says `could not start:`
  and the spawn's own error. Once the host holds no other shell, then or when
  its last one ends, it stops, the app starts a new one and sends it the panes
  started meanwhile, so the next try runs fresh code (panes-decision-3).
- Given the editor open with a file in it, when the app quits and opens again,
  then the same nvim is back with the file, and the scrollback key and a path in
  a pane reach it.
- Given no pane host this run, when the app quits, then nvim exits with it.
- Given the host holding the workers but not the editor (it died, or the editor
  started without it), when you close the window, then the quit question says
  the editor stops with the app.
- Given kept shells of a project the restored session does not name, when the
  window has put its session back, then they are killed, their scopes stopped,
  and the status bar names the project in a passing notice, with no desktop
  banner and one log line.
- Given kept shells of a project the session names that failed to open (a disk
  not mounted, an open that threw), when the window has put its session back,
  then they keep running, the status bar names the project, and opening it later
  takes them back.
- Given an update that bumps the pane host's protocol version, when the app
  opens, then the old host's shells are killed, unless an app of the old version
  still holds that host or the host has not answered within ten seconds.
- Given a pane host of another build (or one too old to say its build) holding
  no shells, when the app opens, then it is quit and this build's started
  before any project opens (panes-decision-3).
- Given a pane host of another build holding shells, when the app opens, then
  it is quit, ending every shell and running job in it, and this build's
  started before any project opens: each agent pane resumes its conversation
  and each plain shell's pane starts its shell again (panes-decision-3).
- Given a shell of that host that outlives its kill, when the app opens, then
  the host is kept for it and the status bar says `Terminals run on another
  version, and new ones may fail · Ctrl+Shift+G to replace them`. Replace the
  terminals on another version in the updates dialog, Enter twice, ends every
  terminal and running job, the kept shells of projects not open yet included,
  and starts this build's host; Enter in a pane starts its shell again on it.
- Given a kept pane host of another build, when its last shell ends (or a
  spawn in it fails and it holds none), then it is quit and this build's
  started, and the bar's notice goes. A pane started meanwhile starts in the
  new host. A replace held up by a shell that outlived its kill is tried again
  once that shell ends.

## Open questions

- A `systemd-run` line that reaches a pane's shell before the shell is first
  read (`pane run` straight after `pane claim`, within the host's 500 ms poll)
  reads as nothing until it ends, so the pane looks free while it runs.

- Every byte a pane prints is parsed by two headless xterms, the host's screen
  copy and the app's; the screens of kept shells sit in main until a page takes
  them back; and the host sends one JSON line per pty read. None has been
  measured costing anything yet.
- A host started by a build before systemd scopes runs every pane unscoped
  until it exits (processes README).
- A host started by a build before #289 reads a pane it has just spawned as
  running `systemd-run`, so `pane run` right after `pane claim` refuses it,
  until that host exits.

- A job put in the background is invisible to the busy check; `runsAProgram`
  in `pane-reading.ts` says why.
