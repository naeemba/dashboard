# Panes: decisions

Settled questions. Read the entry before re-litigating it.

## panes-decision-1: The shells live in a small pty host run by node, not in tmux

Every pane's pty used to be a node-pty child of Electron main, so a quit, a
crash or the restart an update needs killed every shell (review R1, 2026-11-01).
They now run in the pane host: `pane-host-entry.js`, started detached through
the user's login shell as `node pane-host-entry.js <socket>`, holding the ptys
with the same node-pty the app ships. The app talks to it over a unix socket in
its user data (`pane-host/panes-1.sock`, folder mode 0700; a named pipe on
Windows, below), one JSON message a line. The app speaks first, with `hello`,
and the host says nothing to a connection until it has. Then it is told every
shell still running with its screen, and `spawnProject` puts each back in its
pane before any Claude resume runs.

The review named two ways. tmux in control mode (`tmux -C`) was weighed and
turned down:

- It is a dependency the app does not have and a mac does not ship. The host
  needs only `node`, which every pane already needs for `DASHBOARD_BOARD`.
- tmux is a terminal between the shell and xterm. Programs see
  `TERM=tmux-256color` and tmux answers their terminal queries, so what a pane
  reads for links, the title and the bell is no longer the program's own
  bytes, and the busy check's foreground reading becomes a `display-message`
  round trip per pane.
- Control mode is a protocol of its own to parse (`%output` with octal escapes,
  `send-keys -H`, `refresh-client -C` per pane, `capture-pane` to redraw). The
  host's protocol is thirteen message types, and the screen it replays comes from
  `pane-screen-copy.ts`, which the remote host already uses.

Two things made the host possible without changing the build. node-pty's binary
is N-API, so the copy in `app.asar.unpacked` loads under the system `node`
(`scripts/node-pty-built.mjs` says the same). Electron's own binary could not be
the host: the `RunAsNode` fuse is off in `forge.config.ts`, and turning it on to
run the app's binary as node was not worth it.

Windows has neither a POSIX login shell nor socket files. There the app starts
`node pane-host-entry.js <pipe> <token file>` straight, since a Windows app is
handed the PATH the user set, and the socket is a named pipe,
`\\.\pipe\dashboard-panes-1-<hash of the token>`, the way the `session` command's is
(`session-socket.ts`). Its access is the pipe default, not a 0700 folder, and
that default lets every user on the machine open it for reading. Such a
connection cannot write the `hello`, so it hears no screen and does not turn
the app away as `busy`.

The other direction is what the token is for. On Windows the app is the one
connecting, and any user can create a pipe of a name nobody holds and answer as
the host: the app would send every pane's environment and every keystroke to
them. A name is no secret, since any user can list `\\.\pipe\`, so the name
only has to differ per user data; the secret is the token itself, 16 random
bytes made on the first launch and kept in `pane-host/pipe-token`, which a
Windows profile does not let other users read. The host is handed the file's
path, not the token, so it is on no command line. The app's `hello` carries a
random nonce, the host answers with an HMAC of it keyed by the token, and the
app sends nothing more and adopts nothing until that checks out. A `busy`
carries the proof too, since another Dashboard holding the host is told so by
the host itself. Something that fails it, or answers `busy` without it, closes
before answering, or says nothing for ten seconds, hears only the `hello`; the
app runs its shells itself this run and writes a new token, so the next launch
uses a name that was never listed. Silence ends the wait on a mac or Linux too,
with no new token, so a hung host cannot keep every project from opening. It
does not launch a host on the new name the same run: that costs one run's panes
their survival, against retargeting a client already reaching for a name.

The token is written only when the file is missing or holds no token. It is
written whole to a file beside it and then linked into place, which fails if a
second launch got there first, so that launch keeps the first's token and no
launch ever reads a half-written file and takes it for a damaged one. A new
token (a renewal) is renamed over the old file the same way. A new token while a
host runs on the old name would leave that host's shells running unseen and
resume their Claude conversations a second time. A read failing any other way
(a scan holding the file) is no host this run, not a new token.

On a mac or Linux there is no nonce: the 0700 folder is what keeps others out,
and a version 1 host already running there, which answers no proof, keeps its
panes through the update.

The protocol stayed at version 1 when `hello` came in. An older host drops it
and answers anyway, so an update keeps the running host and its panes; a bump
would have left that host running unseen and resumed every Claude conversation
a second time beside it. The cost lands on a downgrade: an older app meeting
this host says no `hello` and waits at start until it is quit.

When no host answers (no `node` where the host would start, a socket path too
long), the app runs ptys itself as before, and the status bar says the
shells die with it this run. If the host dies mid-run every pane it held reads as
exited and new panes run in the app.

The editor is kept like any pane. While the host holds the shells, nvim listens
on a socket named after the user data and the project (`keptEditorSocket` in
`nvim-remote.ts`), beside the host's own socket, so the next launch works out
the same name and reaches the nvim the host kept; the page tells the screen it
runs (`editors` in the project list), so arriving on it shows that nvim rather
than starting one over it. Without the host it is named after the pid and page
as before, since a second Dashboard on the same user data runs its editor itself
and must not take the first one's socket. A second Dashboard on the same user
data (a development build beside the installed app) is turned away by the host
with `busy` while the first is connected, and runs its shells itself. The Claude
screens run in the app and still stop on quit. workflow-rule-1 stays: a restart
still stops every Claude screen.

A kept shell's `DASHBOARD_SOCKET` names the session socket of the run that
started it, gone after a restart. The socket was not given a stable path: a
second Dashboard on the same user data would collide on it, and nothing needs
it, since `dashboard` tries the pane's socket and then the one the app last
wrote to `session-socket` in the user data (`reach-app.ts`), so a kept pane
reaches the restarted app.

Kept shells nobody takes back are ended only when nothing could want them: once
the window has reopened its session and the manager has taken its own,
`pane.reap` kills every shell no page took back whose project the session
read at launch does not name (closed before the quit, or a session that was
not saved), stops its scope, and says so on the status bar as a passing
notice, not a failure. The manager counts as named, so a manager whose open
threw keeps its workers. A project the
session names that did not open (a disk not mounted yet, an open that threw)
may have a worker mid-turn in its shells, so they are put back for its open
and the bar names it instead. A project closed during the run killed its own.
The same goes for a host of an older protocol version after a bump
(`olderHostSockets`): the app says hello there and kills every key it is told,
unless that host is busy with an app of its own version or has not answered
within ten seconds: silence names no keys, and an answer arriving after the
wait is not acted on, so a slow host keeps its shells until the next launch.
Each shell killed there has its scope stopped too, as `pane.reap` does. `hello`, `kill`,
`panes` and `busy` keep their shape in every version so this always works.

## panes-decision-2: A plain terminal pane is a login shell on a mac only

A New Terminal pane on a mac starts its shell with `-l`, as Terminal.app does
(`plainShellArguments` in `src/shared/panes/shell.ts`). Started from the Dock
the app's PATH has no Homebrew, and zsh reads `.zprofile`, where `brew
shellenv` lives, only as a login shell, so `lazygit` was `command not found`.

Linux gets no `-l`, as its terminal emulators start a non-login shell: `bash
-l` skips `.bashrc` unless the profile sources it, Debian's `/etc/profile`
resets PATH, and every pane would rerun login-only files (an `eval
$(ssh-agent)` per pane). PowerShell gets none anywhere. The pane's command
still records `[]`, and a kept shell's `['-l']` is read back as `[]`
(`isPlainShell`), since `runsAnAgent` reads any argument as an agent. The
`-ilc` panes (editor, agents) are a separate case: they run a command, not
the user's own prompt.

## panes-decision-3: A pane host of another build is replaced at launch, and once it holds no shell after it

A rebuild with a node-pty fix (#629) was installed and the app restarted, but
the host from the build before kept running. Its protocol version was the
same, so the new app adopted it, and the host ran the old code it had loaded:
every new terminal in every project ended at once with exit code 127 until the
host was stopped by hand (2026-12-15). It held no shells, and still stayed up:
a host then exited only once no app was connected (pane-host-server.ts), and
the new app was connected to it the whole time. The protocol version says only whether
the two can talk, not which code the host runs.

So the host says its build stamp (`<version>+<commit>`, the app's
`__BUILD_VERSION__`) in its `panes` answer to `hello`, an optional field an
older app ignores, and the protocol stays at version 1 (panes-decision-1). A
host too old to say one counts as another build. Another, not older: a
development build shares the installed app's host, so the notice and the row
say "another version". `hostBuildVerdict` in `host-build.ts` decides:

- Same build: adopted, as before. Two builds of one commit share a stamp, so
  a rebuild that changed only node-pty is adopted too. Such a host, or one
  whose spawns fail for a reason a fresh one would not hit, stops itself once
  it holds no shell after a spawn in it has failed, its last shell ending
  later included, under that app or the next (`hostLeaves` in
  `pane-host-server.ts`), after that exit has reached the app. The `panes`
  answer tells an arriving app of an earlier failure (`spawnFailed`). The app reaches the host
  again, which starts this build's, rather than running its shells itself, and sends it the spawns
  the old one had not answered, each with what was sent for it since (a kill, a resize). The failed
  one is not among them, so a shell that cannot start anywhere costs one host each time. Only a
  close after a 127, heard or told on connecting, with no shell left, is read so: any other close is
  a crash and stays lost, or a host that crashes on connecting would be launched forever.
- Another build holding no shells: replaced quietly, at launch before `ready`
  settles, and again whenever the last shell it held ends or a spawn in it
  fails while it holds none. Nothing is lost, and the person never has to stop
  it. The app decides this, not the host: a host in the field runs its own old
  idle rule, which never exits under a connected app. A replace the app
  started by itself that a shell held up is tried again once that shell ends,
  since the host then holds nothing; a spawn that fails there exits 127 and
  leaves it empty too.
- Another build holding shells, at launch: replaced as well, before `ready`
  settles, and every pane started again by itself (`replaceAtLaunch` in
  `pane-host-client.ts`). Changed on 2026-12-16, when Benyamin asked for a
  rebuild to restart the app onto it, terminals included; since 2026-12-18
  that restart waits for the person's yes (updates-decision-2), and this
  replace runs at whichever launch follows:
  until then the host was kept, so no shell was lost to an update, and the
  person cleared the warning by hand. Since nothing has adopted from it yet,
  each project comes back as after a launch with no host: pane.restore resumes
  each agent's saved conversation through pane.dispatch, and starts a plain
  shell's pane again where it ran from the shells the replace ended
  (`endedAtLaunch`). Enter on an ended agent pane runs the command it was
  first started with, for a new conversation its `--session-id` and first
  prompt rather than a resume, so the restore's resume path is the one used. Whatever ran in a
  terminal ends, a running job included; the editor starts again when its view opens. A shell that
  outlives its kill holds the host up: it is kept with what still runs, adopted as before, and the
  rest start again.
- Another build holding shells after launch, a held-up host: kept, and the
  status bar says `Terminals run on another version, and new ones may fail ·
  Ctrl+Shift+G to replace them`. A new terminal starts in the old host, with
  its old code, so it may fail as in the incident. The updates dialog's row
  **Replace the terminals on another version** does it (`update.terminals`) on
  a second Enter, since it ends every terminal and running job. Each pane's
  shell ends and starts again on this version with Enter, as any ended pane
  does: the person picked an action that says it ends every terminal.

The host being replaced is another build's, so nothing new can be said to it:
it drops a message it has never heard of. It is quit in what every version
knows. The app kills each shell it runs, closes its connection, and the host
exits as it does once no app is left and its last shell has ended. The app
waits for the socket to stop answering (`stopsAnswering`), since a host of this
build started while the old one still listens finds the socket taken and
leaves, then launches and connects to its own. What main sends meanwhile, a
pane's new spawn included, waits for the new host, so no shell starts in the
app for the gap and dies with it. A shell that outlives its kill holds the old
host up. The app then connects to it again, the row stays, the action names
the projects whose shells still run, and the replace is tried again once those
shells have ended. When no host comes up after it, the action
says so, and shells die with the app that run.

`update.terminals` answers a replace that failed as `{ refused }`, against
errors-rule-2: thrown, the dialog would print Electron's
`Error invoking remote method` wrapper in place of the sentence, and the dialog
is where the person is looking.

## panes-decision-4: A worker's place is kept beside its number and drawn as a flex order

The workers' order is a list of pane numbers on the page's `layout`
(`src/shared/panes/pane-arrangement.ts`), saved in the layout with the
split and the heights. A pane is never renumbered for a move: its terminal id,
its typed name and its resumed conversation are all keyed by its number.

The order is drawn as each worker box's flex `order`, not by moving the box in
the DOM: a box moved out and back loses the keyboard and reloads anything
framed in it. A number the order holds that is not open now keeps its place,
so a worker rebuilt as a Claude screen comes back where it was; one main
closed is dropped, so the next pane given its number opens at the bottom.

A worker's height is a weight scaling both its flex basis and its grow, so its
size is proportional to it whether the list has room to spare or scrolls. A
resize moves weight between two workers and keeps their sum, so the rest of the
list does not move and a fourth worker still starts the scroll.

## panes-decision-5: Each worker and main is a framed box with its name in the top line

Superseded on 2026-12-26 by panes-decision-11: the panes are cards with a header band.

Every worker and main is its own box, its name set into the top line (`╭ name · terminal 3 ───╮`),
so one worker reads apart from the next at a glance. It replaced the 2px gaps, the focus outline and
the waiting and done marks drawn inside the box: the frame takes each of their colours. It costs
every terminal a row, the name's, and 3px a side and at the bottom, so every pane resizes once on
the update that brings it. The line is two runs either side of the name, never a line the name is
painted over: in see-through mode nothing paints a background, and the line struck through every
name. Each framed box is isolated, or its layers drew over every dialog and a zoomed pane. The
editor is not framed: it fills the window, and the status bar under it already says nvim.

## panes-decision-6: The name leads a pane's label, the number after it

`paneLabel` puts the name first, `fix the login · terminal 3`, reversing the
number-first order it had. The number first was there because the end of the
status bar is what a narrow window drops; the name moved into every frame, and
a frame's end is what a narrow pane drops, and it is the name that tells one
worker from the next there. The number stays in the label, since the focus keys
are numbered.

## panes-decision-7: The open workers' weights add up to their count, and the quarter holds drawn and stored

A close rescales the open workers' weights to add up to how many there are
(`keepOpen`), and a fold draws them that way (`drawnWeights`): a flex grow
under 1 in all hands out only part of the free room, and two workers left at a
quarter each could give each other nothing. The keys and the edge drag keep a
pair's sum, so the sum holds between closes.

The quarter of an even share is held in drawn units, so beside a folded worker
neither of a pair draws under it, and in stored units, so neither draws under
it once the fold opens. Only a close can leave a stored weight under it, and
`parseLayout` keeps that one: the keys grow it back, and a resize never moves a
weight across the quarter the wrong way (`resizePair` floors at the lower of the
quarter and where it is). An edge drag holds only while the layout it took hold
of is the page's (`edge-drag.ts`): a close, an open or a restore replaces it.

(Until 2026-12-26; the gap under a worker is its edge since, panes-decision-11.)
The line between two workers is the upper one's frame foot, with no gap between
them, and the edge's hold is the room above it; a waiting or done worker colours
the whole frame (panes-decision-5). A folded bar, or a
worker with no open one below, keeps its line but takes no hold (`edgeStuck`).

## panes-decision-8: The needs-you notice reads the redraw, sits in the title row, counts done

The notice and its sound read what every redraw already holds: `needOf` on each
pane, main's open question, and `stepNotices` keeping the needs that stood last
time. A need sounds only when it was not standing at the last redraw, so the
condition lives once and the tab strip and the notice cannot disagree. Hooking
each place a pane starts asking (`ring`, `addAsk`) would be three raise points,
each owing its own no-repeat rule.

It sits at the right end of the title row, not floating over the app: a layer
on the body takes the browser's web page off the screen while it shows
(browser-rule-1), and a notice up for as long as a need stands would keep the
page away for minutes.

Its sound for a finished worker is superseded on 2026-12-22 by panes-decision-9:
only a pane asking sounds.

A finished worker is a need here though it raises no desktop banner (`markRings`):
a banner per finished worker would bury the ones asking in Notification Center,
where the notice shows one line, the newest asking before any finished worker,
and counts the rest. The sound
plays whether the window is in front or not, so a done worker, which has no
banner, is still heard; a banner's own system sound may join it.

The jump key goes to the notice's pane while the notice names a pane that is
asking, rather than a key of its own; past a finished worker it walks the
manager's list. The notice's pane is a thing waiting on you, and every free
Ctrl+Shift letter is one a program in a pane might want.

## panes-decision-9: A finished worker is the stop notice's verdict, silent, and goes once main reads it

The pane's done mark comes from `stopNotices`, not from the Stop hook: the hook
fires at every turn end, including one that ends to wait on a review subagent, a
`pr wait` or a job, and the notice said `has finished` and chimed for a worker
still at work. `stopNotices` already decides when main is told the worker is
done, so its `finished` port marks the pane on that same verdict, and marks it
read once main has the report: told to it, read before the stop, or read after.
A worker that is not main's has no notice, and is marked finished on any stop
that waits on nothing.

Read means taken: an idle main takes the notice the moment it is told, so a
finished worker is mostly named while main's turn holds its notice, and after a
turn you typed, which tells main nothing. Only asking chimes: a finished worker
wants main, not you (asked 2026-12-22).

## panes-decision-10: The terminal panel's shell is a pane with a place of its own, hidden by going anywhere

Benyamin, 2026-12-25: a Cmd+J terminal like VS Code's, over every view.

**The shell is a pane at `PANEL_INDEX`, -2, as nvim's is at -1**, not a second kind of pty. Its
input, size, restart, output, colours, links and bell, the pane host that keeps it through a quit,
and a project's close all go by a pane's id, so each works with nothing added. A channel of its own
would have copied every one of them. It is below main, so nothing that counts workers counts it, and
`isCommandPaneId` refuses it: no `pane` command types into it.

It is **built with its page**, hidden, for the editor's reason: a kept shell prints its screen at
launch and needs somewhere to land. The shell starts when the panel is first shown.

**A child of the body** (browser-rule-1), so the web page goes away under it. It has no z-index,
since a dialog has none and comes after it. `#pages` is `isolation: isolate`, or a zoomed pane and
the drawer's edge, layered inside a page, would be drawn over the panel.

**Going to another view or tab hides it.** VS Code's stays, but it pushes the editor up; this one
covers it, so a file opened from the panel would open behind it, and the browser view would show no
page. The shell runs on, and one key brings it back. Watch for: a new way to land somewhere goes
through `focusMode` as an arrival, or the panel stays up over it.

**A close counts it** as it counts a worker: a dev server in a hidden panel is the easiest to
forget.

**One height for the app**, kept in `localStorage`, for drawer-decision-12's reasons and by the same
code (`edge-size.ts`, `resize-edge.ts`).

## panes-decision-11: Panes are cards apart, and the gap between two is the edge you drag

Three stacked workers ran into each other: 1px of frame between them, their names in that same line.
Each is now a card, 8px from the next on the view's own darker colour, with a header band and 12px
of room inside. It replaces panes-decision-5's frame. A gap had been turned down there because the
edge sat above it, a line that did nothing; the edge now hangs in the gap itself, outside the pane's
box, so what you see is still what you drag.

The dot reads `SESSION_DOTS`, the drawer's colours and words, so a session is one colour in both
places. The theme has no orange: working is its yellow. That took yellow from the pane waiting on
you, whose border is red like its dot. A screen's own turn wins over the roster, which main reads
again a moment later and which lists no Claude you opened yourself.

It costs every terminal about two rows and a few columns, once. The floor under a resize
(panes-decision-7's quarter) is half an even share since: a card's header and padding left a quarter
less than one row, and a Claude screen's message box needs the rest. In a card that short its log
and foot give way to the box. The box gives way to a question until it is answered, and in a taller
card too: three workers at the even height in a 1000x620 window had room for the question's padding
and no word of it. The others' contents dim only while a pane has the keyboard, so opening a dialog
changes nothing under it, and the headers never dim.

A usage limit is the host's word on a pane id, and every machine's first main is `0:0`: going to
another host or coming home forgets them all and reads them again (`pane-limits.ts`), or your main
would read `usage limit until 4:40pm` on a host whose main is ready.
