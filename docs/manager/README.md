# Manager

The first tab, which is not a project: its own terminals and browser, the
person's pages, and under More every open project in one list with what wants
you, a queue to the next thing, a board of every open project and its own, the
queues, the feedback and the log, with one line along its foot with the date, weather,
prices and build version.

## On screen

What each screen does, in full. The help dialog keeps only a short
blurb for it; this is where the rest lives.

The first tab, and the only page that is not a project: it has no folder, so the
nvim, notes and files keys do nothing here. Along the top are its tabs: terminal,
browser, the person's pages, General first, then More, which lists the overview,
the board, the queues, the feedback and the log (manager-decision-11). It is
where the window lands when nothing was open last time, on its first page. The
board key still comes straight to its board. The overview is what every project's
panes want, the list below.

Along the page's foot, in every section, is one line for looking at: today in
the Gregorian and the Persian calendar with the weather for the place set in
settings, then Bitcoin and gold in dollars and Tether in toman, each with how far
it moved over a day. The expand key, or a click on the line, adds a line above it
with the week, month and year. Gold is PAX Gold, a token that tracks an ounce of
spot gold closely but not exactly. They are read when the app starts and every
half hour after; a source that fails keeps its last numbers, marked `!`, and the
expanded line says why.

At the top, Needs you is everything across the open projects that is waiting on
you, the longest-waiting first: a pane asking a question, a pane that has died,
an agent working a card that main calls stalled, a card in the column for open pull requests, a card
whose column's run ended without moving it on, or waits for you to start (board-decision-23) or
because it keeps failing, a question a run's agent asks you, which Enter takes you to answer
(board-decision-25), a card's pull request whose checks failed, a job that failed in the last hour,
a pane near its memory cap, and a finished, cancelled or merged card whose worktree git would not
remove because it holds uncommitted work. A failed pull request is read from what the pull request
sweep last heard (board-decision-9), with no `gh` call of its own, aged from when the app first saw
it red since it started, and it leaves once the checks pass or run again or the pull request closes.
One ready to merge is not listed: main lands those. A failed job is any that ended other than with
exit 0, a cancel excepted (a cancel is somebody's choice), listed under the project of the pane that
registered it with its command and that pane, aged from when it ended, and gone an hour after (the
queue keeps it that long past its newest 20 finished jobs); the queue is read as the queues section
reads it, and a project not open lists none. A pane near its memory cap is the one whose memory
figure names its cap (80 % of its MemoryMax, docs/processes), aged from when main's memory sweep
first found it so, and it leaves once the figure drops below; one that climbs back is new again.
Stalled is main's own word for its worker, the one `pane list` and the workers popup say
(workers-decision-13): no hook for `workers.stallMinutes`, or 30 minutes while a tool call runs,
aged from its last hook, whatever its pane still prints. An agent no main dispatched runs none of
the app's hooks, so it is never listed stalled, nor is a worker resumed after a restart until a hook
of its runs. Enter on one goes there — the pane, or the card on its project's board; for a failed
pull request, the pane working its card, else the pull request's page; for a failed job, the pane
that ran it while it is open, else its log — and the remove key works on a leftover worktree. Typing
a character on a question answers it, as it does on the pane's own row. The next-thing key goes to
the oldest of them from any page, and each press after goes on to the next one, skipping any it
cannot land on; while the title row's needs-you notice names a pane asking, it goes there first
(docs/panes). Z snoozes the selected one: it is hidden, from the list, the next-thing key and the
Needs you strip over its project's main (docs/chat/README.md), until it changes (its pane prints,
its question changes, its checks run and fail again) or an hour passes, and stays snoozed across a
restart unless it is a pane's (manager-decision-4). Under the list, `N snoozed` counts the hidden
ones, and Shift+Z shows them all again. Z is the list's own key, so a waiting shell cannot be sent a
z from here: go to it with Enter.

Under it the list shows every open project and what its panes want from you —
one asking a question, one that has died and needs starting again. A project's
panes and worktrees are in the preview beside the list, never under its row
(manager-decision-9, `projectMembers` in `manager.ts`): its terminals, then its
worktrees, each group named above it. Enter, Right or a click on the project
moves the keyboard onto the first of them; Up and Down walk them, Enter or a
click goes to the one highlighted, a typed character answers a waiting pane
there as it does on a Needs you row, the remove key removes a worktree, and
Left goes back to the list. The keyboard stays on the same pane or worktree
while the list ticks, and on the place of one removed; the preview scrolls
inside itself to keep it in view. Every pane
says how long ago it printed, which is how you spot the one that has been quiet
since this morning. For main and a worker drawn as a Claude screen that is when
its session last sent anything, not its hidden shell, and it is the same clock
Needs you reads to order its question among the rest.
A pane that wants nothing shows no status at all.

Each project is one line, its cells in fixed columns so seven projects read
down as a table (manager-decision-5, `fleet-row.ts`):

- its workers, the panes a main dispatched, one glyph each: ● working (stalled
  too), ? asking (a question on its screen, or its hooks blocked), ◐ paused
  (waiting on its own tasks, or the usage limit), ○ idle (done, or its agent
  gone);
- its cards not started and in progress, by their columns' types, a chip each,
  the type's glyph and a number, its words the tooltip, faded at nought; a subtask beside its
  parent, in a column of the same type, is not counted again;
- its open pull requests, each number with the board's glyph (◌ running,
  ✗ failed, ✓ approved, ● ready), red ones first;
- its tokens over the last five hours;
- its last event and how long ago: a card changed (`card in Review`), a pull
  request's status turned while the app watched (`checks failed`; one found
  at the first sweep after a restart is not news), a worker's pane asked or
  exited, or a worker stalled. A pane printing is not one.

The cells are redrawn with the timer, so a worker changing state moves its
glyph without the list being rebuilt.

Under the projects, one line says what happened since you last looked: `While
you were away (since 13:05): 3 merged · 1 CI failed · 2 asked · 4 cards finished`
(manager-decision-6, `away.ts`). It counts from the end of the last time the
page was on screen for five minutes or more, with the window not minimised;
a glance does not move it, and the mark is kept across a restart. Before the
first such look there is no line. Each part is a row the arrows walk after the
projects; Enter on one lists its events under the line, newest first, and
Enter on an event goes there: the pane that asked, the card on its board, or
the pane working a red pull request's card, else its page. Merged is a Done
card with a pull request, so it is counted in Done too. A part with nothing
in it is left off, and `nothing new` says when every part is.

A pane running a Claude Code agent carries what that agent has cost, on its
line in its project's preview. The token figures are read out of Claude Code's own logs on
this machine and refresh every half minute. A first reading with nothing saved
goes through every log there is, so with years of them the figures can take
twenty seconds to appear; later launches start from the counts saved last time
and read only the logs that changed. The panes and typing do not wait for it.

One status line runs along the top, led by the week, the figure the fleet is
steered by: the share of the 7-day usage that `dashboard budget` reads from
`~/.claude/usage-7d.json`, as a bar with a mark at the cap it holds it to (the
weekly cap, or today's pace), then the words budget prints (`41% of week ·
weekly cap 60% · under`). The bar is green under the cap and red at or over it.
A reading older than budget's 30 minutes turns it grey and says how old it is
instead of a verdict (`reading 40m old`), so a bar that was green an hour ago
never shows a stopped fleet as fine. With no limit, no cap or a pace with no
reset time the bar is blue with no verdict, and with no reading it is gone
(`week: no reading`). The file and the limit are read again as the page draws:
at most every ten seconds, and every half minute on a page left alone.
After the week, what holds the fleet, each part only while it holds: Claude's
usage limit while it holds the queue (`usage limit until 4:40pm`, read with the
budget, so it shows with nothing queued and leaves within half a minute of the
queue letting go), then how many queued starts a gate holds and which gate
(`3 starts held: budget`; `cap` for the total cap, `usage limit`, or `restart`
while the panes a restart brings back are not all back). A start waiting on a
reason of its own (a card, its project's cap) is not counted; the Queues
section lists it. Then the last five hours' tokens over every open project, then how
many worktrees are out, how many of those hold uncommitted work and how many
git could not answer for.

Under the line, while anything waits or runs, is its expandable row: the starts
waiting and the jobs running and waiting, counted (`3 starts waiting · 1 job
running`). Alt+Q (the queue key), or a click on it, unfolds a line per start
and job, the starts first in the order they start, each with the queues
section's mark, what it is, and its project and why it waits: a start's own
reason or what holds every start, a job's `waits:`. Alt+Q folds it again.
With nothing waiting or running, Alt+Q says so and leaves the fold as it was.
Finished jobs, logs and withdrawing stay in the Queues section
(manager-decision-8).

On Linux each pane also carries what its systemd scopes hold, last on its line
in the preview (`2.1 GB`, spelled as the worktree's size is), read every five
seconds: a worker screen's hidden shell and its session added up, main's session
on main's row. Near an agent's MemoryMax (4G unless settings or its project
say otherwise), where its largest process is killed, it names the cap
(`3.3 GB of 4.0 GB`) and Needs you lists the pane. A pane
with no scope recorded (a mac, Windows, a pane host
from before scopes) shows nothing. The status bar ends on the same figure for
the focused pane. docs/processes says where it is read from.

A project's worktrees in its preview are every one git knows of for that
project — the ones made for its cards first, then any made elsewhere, by an
agent session or by hand: the card or the folder, and whether it is clean or dirty; the status bar
adds its branch and its size on disk (measured every few minutes; … while measuring, ? when it could
not be). Enter on a card's worktree goes to that pane; the remove key asks before removing it, and
asks again if it holds work. Beside the lists, the preview shows the selected line's detail
(manager-decision-7, `preview.ts`): a pane's last lines, so a question or what it died of is read
from here; a question's numbered answers; a card's column, priority, person, project, branch and
pull request with its glyph, a row each to read (manager-decision-12); and for a red pull request
the checks that failed, by name; for a failed job its log's path and its last 20 lines, read once
through main's `jobs:log` (`job-tails.ts`). A project shows what its panes want, then its terminals
and worktrees. While the preview lists answers, Right moves the keyboard into them, Up and Down walk
them, Enter or a click gives the one highlighted, and Left goes back to the list; with no answers
there, Right and Left do nothing. Once the question is answered, or the next one queued behind it
takes its place, the keyboard goes back to the list.

The line along the page's foot, in every section, ends with the version of the
build you are running and the commit it was built from, there to be held up
against main: the same commit and the copy you have installed has everything
that has been merged.

Enter on a pane takes you straight there; a letter, digit or symbol is sent to
it instead, which answers a menu without leaving this page and takes the mark
off the pane. The highlight stays on it, so a second question from the same pane
is answered without picking it again. Only a pane that is asking takes a key
that way: a pane that has died wants Enter in the pane itself, and one getting
on with its work is left alone. Main, and a worker drawn as a Claude screen,
have no terminal to type into, so the row shows the question with its answers
numbered and a digit picks one. The digits follow the labels the row prints, so
`2` is not always No: a tool call that comes with an "always" rule lists
`2. Yes, and do not ask again for this` and moves No to `3`. A tool call, or a single question with
one pick, is answered that way. A tool call's row shows the call itself, the tool and its command,
path or URL, over the session's own title, and a call the row cannot show whole that way (a plan, an
agent, an MCP tool, a call cut to fit) takes no digit (manager-decision-3). A form, several
questions or an answer to type are answered on the screen itself, and its row shows only the
question. A project with nothing to report still lists what its panes are up to.

The close key works from here too, and this is the one screen where it needs a
highlight: there is no project behind this page, so what it takes is the project
the selection is on. What it takes and what stops it are the same everywhere,
and the Projects screen, docs/projects/README.md, says both.

### The manager's tabs

One strip of names runs above every screen: terminal, browser, one per page, then
More. `TABS` in `manager-sections.ts` is the order, and `MORE_SECTIONS` what More
lists. The previous and next section keys walk the strip, page by page, from every
screen, and a click on a name goes there; walking left into the pages lands on the
last one, and the strip stops at both ends. The browser's web page gives up those
two keys and the foot's two (Alt+H, Alt+L, Alt+R and Alt+E) on the manager only.
In the terminals Alt+H and Alt+L move between panes as on a project, and one that
finds no pane there goes on along the strip: from main with no worker open, or
from a worker, Alt+L lands on the browser.

More is a list the arrows walk; Enter, or a click, opens a row's screen. While one
is open the strip says so (`More · Queues`), and the previous section key goes back
to the list.

The names take no keyboard focus: Tab skips them, and a click leaves the
keyboard on the screen it lands on. The arrows are deliberately not
those keys: on the board they move between cards. Along the page's foot, one line shows the date,
the Persian date, the weather, Bitcoin, Tether in toman and gold with their 24h change, each read
again every half hour. The refresh key reads them all now; the expand key, or a click on the line,
opens a second line with each price's week, month and year and why a source failed. A source keeps
its last good numbers until the new ones land. docs/markets/README.md has the rest.

### Pages

A page is a Markdoc file in `~/.dashboard/pages/<name>.md`, the person's own
config, synced with their dotfiles; each is a tab of the manager after its browser, `general.md`
first and the rest by name, named by the frontmatter's `title:` or else the file
name. No page is forced: with none, General is a short page saying how to ask
the manager's agent for one, with a button that asks it, and nothing is written.
A page written anywhere, by the agent, an editor or a tick, is drawn again as
soon as main's watcher sees the folder change, and every page is read again on
arrival, for what the watcher missed. A page may be a link into a dotfiles repo:
a tick writes the file it links to.

What a page can hold is the Markdoc tags and nodes in `page-schema.ts`, listed
for the agent in the `dashboard-pages` skill (docs/skills): Markdown, GFM task
items (`- [ ]`, `- [x]`), an `{% ask="..." %}` annotation on a task item (in a list with no
blank line),
` ```vega-lite ` charts, and the `live`, `progress`, `stat`, `callout`,
`reminder` and `button` tags. HTML in a page is drawn as text, an image is
inline (`data:image/...`) or an error, a file can be neither shown nor linked, a chart takes its
data inline and may load nothing (its loader refuses every load, and the window
allows no eval, so it runs through `vega-interpreter`), and no tag runs code.

The arrows walk the page's task items, links and buttons in order, and the activate
key, Enter, or a click does what one says: a task item is ticked or unticked, its
`[ ]` rewritten on its line in the file (refused, and the page drawn again, when
that line is not the one drawn any more), once however long the key is held; a tick on an item with
an `ask` sends the question to the manager's main as a prompt, with the page's file named; a button
or a reminder's Ask sends its text the same way; a button or a link opens an open project's page
(`project:<name>`), another page (`page:<name>`) or an address outside. A page drawn
again keeps the selection on its row, wherever that moved. Dragging over a row's text
selects it and ticks nothing; a click on a row works whatever text is selected. On a page with
nothing to walk the arrows scroll it.

A live block is drawn again on every redraw of the screen from the overview's
own reads: a milestone's Done of all but Cancelled cards over every open board
or the one named, the week's usage as the status line says it, the workers but
each main and editor, the open pull requests the boards' cards name with their checks, and
the jobs running, waiting and failed. The page's first live milestone and the
counts are its `$` variables (`$milestone.done`, `$workers.waiting` and so on). A
figure not known yet reads `…`. A reminder draws nothing before its date. A page with errors still
draws, with each error and its line above it; `dashboard page check <file>` prints the same.

### Queues

The queues section is every project's queued pane starts, then the machine's
jobs, one list the arrows walk, drawn as the feedback section is: each group
under a heading with its count, the starts Waiting, the jobs Running, Waiting
and Finished (the newest five listed, the count all that `job list` keeps).

A row is the job card's mark (waiting, spinning, a tick once passed, a cross once
failed, a muted ⊘ once cancelled, `chat/chat-job.ts`) beside two lines. The
first is the command, monospace, without the `cd <folder> &&` before it and cut
with an ellipsis, and for a failed job how it failed (`exit 2`) in red. The
second, muted, is the project and the worktree's whole name (the project of the
pane that registered it and the job's worktree, as `jobs:read` gives them,
paired when the worktree is in one of the folders the project's worktrees go
in, its projects.yaml `worktrees` among them; a folder of another repository by
its own name alone, one inside a project that is not a repository by its path
there, `notes/scripts`), how
long it ran or has waited, when it ended (`4 minutes ago`) and its panes'
labels. A start's first line is what it starts, a card's title or the prompt's
head, and its second its project and what it waits on: its own reason, `after
"<card title>"` or a slot, or else what holds every start, the total cap or the
budget. The selected row shows under it the whole command, the job id and
folder, and why it waits or how it ended. A job's second line is worked out
again each second while the section shows; nothing else redraws on the clock.

Enter on a job, or a click on it, opens the end of its log. D withdraws a queued
start through `pane unqueue`, or cancels a queued or running job through `job
cancel`. From here either is any project's, even one whose page is closed: the
main that queued the start is told `withdrawn by you on the manager`, and every
pane that registered the job that you cancelled it.

## Files

Folders: `src/main/manager/`, `src/shared/manager/`, `src/renderer/manager/`.

- Page: `manager.ts`, `manager-page.ts`, `manager-view.ts`,
  `manager-panels.ts`, `manager-reads.ts`, `manager-sections.ts`,
  `section-strip.ts`, `more-view.ts`; the overview's look, `manager.css`, and the strip's and
  every screen's frame, `manager-page.css`
- What wants you: `needs-you.ts`; the glyphs its rows start with, `need-glyphs.ts`; the snooze rule,
  `snooze.ts`
- The selected line's preview: `preview.ts` (what it shows, where the arrows
  leave the keyboard, which of a project's panes and worktrees it stays on, the
  hint under it),
  drawn by `preview-view.ts`; a project's panes and worktrees, `projectMembers`
  in `manager.ts`
- The away line: the mark and the counts, `away.ts`; its rows, `away-view.ts`
- The status line's week: `budget-line.ts` (bar, mark, colour and words), over
  the reading's parse in `usage/weekly-reading.ts`, which `budget` shares;
  main's `budget:read` hands the file, the limit and the usage limit's hold over
- The status line's holds: `hold-line.ts` (renderer), from that hold and the queue the
  Queues section follows, whose gate the pool names (`gateOf` in
  `actions/pane/queue.ts`)
- The status line's queue row: `queue-fold.ts` (what it counts and lists, from
  `queues.ts`'s rows), drawn by `queue-fold-view.ts`
- Boards of every project: `cards.ts`, `cards-view.ts`
- Queues section: `queues-view.ts` draws, styled beside the feedback section in
  `feedback-queues.css`; its groups, the rows' two lines, the command without its `cd`,
  the times, and what Enter and D take, `queues.ts`, tested beside it. The queue is read through the
  workers popup's `followQueue` (`chat/chat-workers-view.ts`), the jobs through
  the window's one read of them, `followJobs` (`chat/chat-job-view.ts`), over
  main's `jobs:read` and `jobs:change`; a log through `jobs:log`
- Feedback section: owned by [friction](../friction/README.md)
- Pages: what a page may hold, its check and its HTML, `shared/pages/page-schema.ts`,
  its live blocks and variables `page-live.ts`, the tick's line rewrite, the
  tab order and the welcome page `page-files.ts`, each tested beside it; what a
  row does, `renderer/manager/page-actions.ts`; the live data from the
  manager's reads, `pages-live.ts`; the screen, `pages-view.ts` with `pages.css`, a chart
  `page-chart.ts`; the strip's page names, `section-strip.ts`. Main's half:
  `main/pages/pages-store.ts` (read, write, watch), `pages-ipc.ts`
  (`pages:read`, `pages:change`), the tick `actions/page/tick.ts` (`page:tick`),
  and `dashboard page check`, `pages/page-cli.ts`
- Log section: `log-view.ts`; what its popup and copy make of an entry,
  `log-popup.ts`, its look, `log.css`, tested against `log-popup.fixture.ts` (scrubbed real lines,
  old and new)
- Terminals: `manager-terminals.ts` (main's half; the view is the panes
  feature's `page.ts`)
- Browser: the view is the browser feature's `browser-view.ts`, filed under
  `MANAGER_BROWSER_PATH` in `manager.ts`

## Scenarios

- Given two pane starts held by the budget and a job running, when you press
  Alt+Q on the manager's list, then under the status line each start says the
  budget's reason and the job its place and time; Alt+Q again folds them back
  to `2 starts waiting · 1 job running`.
- Given two pane starts queued behind the budget and a job running, when you
  open the queues section, then each start says the budget's reason under its
  title, and the job is under Running with its time going up; when the job
  ends, it moves to Finished with a tick, or a cross and its exit code in red,
  without leaving the section.
- Given a queued job in the queues section, when you press D on it, then it is
  withdrawn, and the pane that registered it is told it was cancelled by you.

- Given the log section, when you press Enter on an entry or click it, then it
  opens formatted in the drawer's JSON viewer, a stack one frame to a line;
  Escape closes it.
- Given the log section or its popup, when you press Alt+C or click a row's copy
  button, then the entry is on the clipboard as JSON, an older five-field entry
  included.
- Given a pane is waiting, when you press Enter on its row, then you land on
  that pane in its project.
- Given a project with two terminals and a worktree, when you press Enter on its
  row, then the preview lists the terminals and then the worktree, the keyboard
  on the first terminal; Down twice and Backspace asks to remove the worktree,
  and Left goes back to the project's row.
- Given a worker drawn as a Claude screen is asking to run a tool, when you
  press `1` on its row, then the call is allowed without leaving the manager,
  and the digit beside `No` on the row declines it.
- Given a worker drawn as a Claude screen is asking to approve a plan, an agent
  or an MCP tool call, when you press `1` on its row, then nothing is answered,
  and Enter takes you to the screen to answer it there.
- Given a worker drawn as a Claude screen is asking to run a tool, when you
  select its row and press Right, Down and Enter, then the second answer the
  preview lists is given.
- Given a pull request with failed checks in Needs you, when you select it,
  then the preview names the checks that failed.
- Given a failed job in Needs you, when you select it, then the preview shows
  its log's path and the last lines of its log.
- Given several things need you, when you press the next-in-queue key, then you
  are taken to the next one.
- Given a pull request with failed checks in Needs you, when you press Z on it,
  then it leaves the list and `1 snoozed` shows under it; when its checks run
  and fail again, or an hour passes, or you press Shift+Z, it is back.
- Given a job a pane registered failed ten minutes ago, when you open the
  manager, then Needs you lists `job failed` with its command and the pane;
  Enter goes to that pane, or opens the job's log once the pane is gone, and
  the row leaves an hour after the job ended.
- Given a pane's memory passes 80 % of its cap, when you open the manager, then
  Needs you lists it as `near its memory cap`; Enter goes to it, and the row
  leaves once the figure drops below.
- Given the manager page was on screen for ten minutes until 13:05, and a card
  merged and a worker asked since, when you come back to it, then the line
  under the projects says `While you were away (since 13:05): 1 merged · 1
  asked · 1 card finished`; Enter on `1 asked` lists the pane, and Enter on that
  goes to it.
- Given the manager's board, when you move a card in a project's board there,
  then that project's `board.json` changes.
- Given the manager's main with no worker open, when you press Alt+L four times with one page
  written, then you are on the browser, General, More, and still More; Alt+H walks back to the
  terminals.
- Given the More tab, when you press Down twice and Enter, then the queues open and the strip reads
  `More · Queues`; Alt+H goes back to the list.
- Given the manager page, in any section, when you look at its foot, then the
  line there ends with the version from `package.json` and the commit it was
  built from.
- Given the manager page, when you press the terminals key, then its main
  session `main-manager` is on the left, working in `~/.dashboard` (made if
  missing), with its worker panes on the right.
- Given the manager's main, when it runs `session claim` and `session run`, then
  a worker opens on the manager page in `~/.dashboard` as `manager-terminal-<n>`
  and reports to `main-manager`.
- Given the manager's terminals, when you press a key that opens something in
  nvim (the scrollback, Ctrl+G, a path a pane printed), then the status bar says
  at once, as a notice and with no desktop banner, that the manager has no nvim.
  With VS Code chosen in Settings the path opens there instead (nvim-decision-3).
- Given the manager page, when you press the browser key or click `browser` on
  its strip, then its own browser is on screen, signed in apart from every
  project's, and `dashboard browser open` from its main or a worker opens a tab
  there.
- Given the manager's main dispatched a worker, when the app restarts, then the
  worker comes back on the manager page resumed as `main-manager`'s, and the
  workers popup lists it under `main-manager` (manager-decision-2).
- Given the manager's terminals on screen, when the window connects to another
  host or comes back home, then they are emptied and drawn again from that host:
  its `main-manager` conversation and its workers.

## Known limits

- The away line counts what the app holds now: a question answered since, or
  checks that failed and then passed, are not counted. A Done card edited or
  commented on after the mark counts again, since its last change is all the
  board keeps of its move. A pane still asking is dated by its last print, as
  no pane records when its bell started, so one that asked before you left and
  printed since counts as asked.

- Ctrl+Q and three board-scope keys are listed on manager screens where they
  do nothing (keys-decision-1, keys-decision-2).
