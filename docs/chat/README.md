# Chat

The Claude screen: the project's main session, unless you chose [another agent for
it](../agents/README.md#main-its-workers-and-the-manager), an Agent SDK `query()` kept open
per project and drawn as HTML over a prompt box. It asks for tool permissions
itself, runs slash commands, rewinds to an earlier prompt, and shows images,
PDFs and the agents Claude has running.

## On screen

What each screen does, in full. The help dialog keeps only a short
blurb for it; this is where the rest lives.

It opens on the summary view (chat-decision-23): one row per turn, what you asked (or the
worker's report that woke main; reports and held notices that woke it together are one row, `3
notices arrived together` over a line for each, its worker, pane and outcome, that unfolds to the
notices themselves, each opening to its full report; or the background task whose end woke it, a
`pr land` finishing, named by its summary, or `A message woke the session` for a wake the live
stream names nowhere, so the reply that ended the turn before stays that turn's last message
rather than folding into this one's work), then a folded row counting the work in
between (`worked 6m12s · 23 tools · 2 agents · 1 failed`), then main's last message in full. The
selection walks the rows;
the unfold key or a click opens a turn's work in place, and the row folds it again.
The work unfolds inside one box under its worked row, set in with a rule down its left, a
subagent's steps and a thinking block's text a level deeper inside their entry; the box ends on a
`fold the work` row, which the selection walks to and which the unfold key or a click folds from
the bottom, the worked row landing where that row was so the reply sits under the eye. The view key
(Alt+V) switches to the full transcript, which draws every entry, and back; the choice is kept per
screen, by its project and its place there, across a restart, and the selected message, or the one
at the top of the log, stays where it was on screen, standing in for its folded row when it folds;
a selected message that new work folds away hands the selection to its worked row. A question main
waits on is the box over the prompt, so nothing that needs you is ever folded, and the notices a
turn ends on (the session ended, a limit hit, Stopped) are drawn after its worked row. A turn still
under way reads `working 31s`, its time ticking, not a finished `worked`. While anything of the
agent's is still going, a live line ends the view with a turning mark, what it is and how long it
has run, and `+N more` when others go beside it: a job one of the screen's calls registered that the
queue lists waiting or running first (`job j3379: pnpm check · running 2m14s`), since it outlasts
the turn that registered it, then the task strip's first task in the strip's own words, then the
turn itself, which a question waiting on you does not count as going. It goes the moment the thing
ends. A click on it, or the unfold key on it selected, opens what the full view shows for it: the
job's log, the task as the strip's Enter opens it, or the turn's work unfolded. It ticks once a
second through the screen's paint gate, the working line over the box with it, and paints again
after each read of the job queue, so a job a turn registered shows even once the turn has ended; a
screen out of view is not repainted by either.

Over main's conversation, whichever agent main is, a strip headed Needs you lists what waits on you
in this project, a row each with what it wants and for how long: the question main has open, the
decision its last reply asks for, then the project's items as the manager's Needs you has them,
oldest first, the snoozed left out. The project's cards in Review and its failed jobs, main's own or
run from the terminal panel, go under a second heading, To check, in this strip only. A job only
workers ran is on the manager's list alone: the worker sees it fail and deals with it, or asks,
which is under Needs you. A card says how its pull request stands (`checks running`, `ready to
merge`), or `in Review` when that is not known, and one whose checks failed is one row, with the age
of the manager's red row and its Enter going where that one's does. A heading stays at the top while
its rows scroll under it, and a long title is cut before what the row wants. Under either, Running
is one row with the foot's count of workers and queued starts, whose Enter opens the workers popup;
workers alone never bring the strip up, and tasks are left to their own strip. The decision is a
line of the reply starting `Decision:`,
which only an agent told to write one does; it goes once you send a message or main replies again.
The needs key (Alt+Shift+Y) takes the keyboard into the strip and picks the next row, letting go
after the last; there the arrows walk, Enter or a click goes to the picked row (the question's box,
the reply, or where the manager's row leads), and Escape goes back to the box. The fold key
(Alt+Shift+Z) or a click on a heading folds the strip to one line that counts what is in it,
`1 needs you · 5 to check · 4 workers: 3 working, 1 idle`, a part with nothing left out; the key, or
a click on the line, opens it again. It stays as you left it per project, across a restart, and
never opens by itself: the `needs you` part lights up when something comes under Needs you while it
is folded, and goes dark once you open the strip or that thing is gone. What waits at launch counts
as new. The needs key on a folded strip opens it and picks the first row. With nothing waiting there
is no strip, and a worker's screen never has one. So the conversation keeps its room, the strip is
not drawn in a pane up to 520px tall with the task strip shown, nor in one up to 1200px while a
question is open; in a taller one, an open question holds it and the task strip to 15% of the pane
each, their rows scrolling, and leaves the conversation 10% at least. A finished card's worktree
with files left uncommitted is listed as the manager last saw it, since the strip asks git nothing.

A Claude Code conversation drawn as a page rather than a terminal: tables as tables, code
highlighted with a copy button in each block's corner (the copy key copies the selected entry's
first block, then the next on each press; a tool call's or message's blocks only while it is
unfolded), a part written for pasting elsewhere (a fenced block tagged `paste <label>`) as a box
headed by its label with Copy as rich text and MD as markdown beside it, which Alt+Shift+C and
Alt+Shift+M press on the selected message's boxes in turn (chat-decision-20); one tagged `rtl
<label>` is the same box drawn and copied right to left, and every other paragraph, heading or list
takes its direction from its first letter, so a Persian one reads right to left unfenced
(chat-decision-21), a command run with !
as the line typed and a block of what it printed, a message Claude Code put in the conversation
itself — an agent finishing, a subagent's report — as one folded line that a click or the unfold key
opens, a worker's finished report folded the same way to its worker, pane, standing and first
sentence (`report-line.ts`), the app's other notices smaller and quieter than main's answers, their
markdown drawn, main's answers with a line down their left edge, their prose stopped at a reading
line's width, a message you sent across the whole width of its box, a long one — a pasted log —
as its first 6 lines and a row counting the rest, opened the same way (Claude still gets all of
it), an image Claude carried inline drawn inline (one
from the web is a link, so nothing is fetched until you click it), an edit as a diff. It runs in the
project's folder with the project's own CLAUDE.md, settings, skills, hooks and MCP servers, the same
as claude typed in a pane, as the project's main session. The session starts the first time you show
this screen, when a worker reports to it, or when `dashboard project open` opens the project, so a
page the app restores at launch and you never look at runs no Claude. Claude in Chrome comes too
when the app's environment has `CLAUDE_CODE_ENABLE_CFC` on (`1`, `true`), or, with that unset, when
Claude Code's config (`.claude.json`, in `CLAUDE_CONFIG_DIR` or the home folder) has
`claudeInChromeDefaultEnabled: true`; `CLAUDE_CODE_ENABLE_CFC` off (`0`, `false`) keeps it out
whatever the config says. The interactive CLI decides the same way, one the SDK starts reads only
the `--chrome` flag, so every screen, main's, a worker's and the screen host's, is started with it
then and without it otherwise. A `CLAUDE_CODE_ENABLE_CFC` set only in a settings file's `env` block
is not in the app's environment, so the screen goes by the config. Every screen also gets the
`dashboard` MCP server, the `dashboard` command's verbs as tools (docs/command, command-decision-9).
On Linux its Claude runs in a systemd scope of its own under agents.slice,
`agent-main-<project>-<random>.scope` (docs/processes).

The boxes move, select and delete as any text box on the system does: Cmd or
Alt with an arrow on a mac, Ctrl with one on Linux and Windows, Shift to select,
and no pane or app key takes those from them; the screen's own Alt+Up and Down
walk the conversation instead (docs/keys, keys-rule-3). The boxes
also take the terminal's readline keys: deleting the word before the caret,
back to the start of the line or on to its end keeps what went, and the yank key
puts it back; kills one straight after another join into one, the yank-pop key
straight after a yank swaps it for the kill before, and undo takes any of them
back.

A comment on a line of the changes panel is a chip over the box and goes with
what you send (drawer-decision-16). Enter sends what is in the box and Shift+Enter starts a new
line; you can send while Claude is working: the message waits grey under the conversation until the
turn gets to it, and Up in the empty box takes the last one waiting back to edit. Paste an image or
drop one on the screen to attach it; any other file or folder dropped goes in the box as an @
mention, so Claude reads it — a thumbnail of each sits over the box, up to 5 MB of images a prompt.
The x on a hovered thumbnail takes that one off, and Backspace in an empty box takes the last one
off. From the keyboard, the attachments key (Alt+D) selects the last thumbnail: the arrows walk
them, Delete or Backspace takes the selected one off (Delete keeps the place, Backspace steps back,
as a caret does; `chat-attachment-keys.ts` decides), Enter shows it full size, and Escape goes back
to the box, as it does once the last one is gone (to a waiting permission ask instead, when one is
open). A click on an image or a diagram shows it full size. The image key (Alt+I) does so for the
selected entry's first picture, and pressed again for the next one, starting over after the last:
diagrams and images in the order they appear, then PDFs. With nothing selected it shows the first
image attached. Write @ and a path to point Claude at a file; @ opens
a list of the project's files that narrows as you type, ranked as quick open ranks them (docs/keys),
and Tab or Enter puts the one picked in the box. A PDF mentioned that way shows as a [PDF File] tile
with its name, and so does one Claude reads, once its Read call is unfolded; a click or the image
key opens it in the built-in PDF viewer, Escape puts it away, and one missing or over 5 MB says so
on the tile. A file link to a PDF opens it in its Files tab, in the same viewer under the same
limit, or in VS Code when Settings says so (docs/drawer). Up and Down on the box's top or bottom
row, as it draws them, so a long prompt that wraps still walks row by row, bring back the prompts
sent before, the stash key empties the box and Up brings the draft back first (the last 10 stashed),
and the history key searches every prompt sent in the project's 20 most recent conversations, the
terminal's too, and puts the one picked in the box. After a turn Claude may suggest what you will
ask next: it shows grey in the empty box, Tab puts it there to edit or send, and typing anything
else replaces it. The editor key opens what is in the box in the project's nvim; save it there and
come back, and the box holds what you saved.

A slash opens the list of commands, the same ones claude has in a pane: its own,
your skills and the project's. The arrows walk it, Tab fills the box with the
one picked, and Enter runs it, or fills the box when it takes arguments.
Thirteen are this screen's own: /diff shows every change Claude made to a file
in this conversation, file by file, on a sheet the arrows scroll and Escape puts
away; /btw asks a side question, answered at once even mid-turn, from the
conversation so far and without tools, in a sheet that Escape or Enter puts away
and that never joins the conversation; /copy puts Claude's last reply on the
clipboard as the markdown it wrote, or the one N back with /copy N; /model lists
the session's models with the one it is on marked and switches to the one
picked, or straight to the one named after it; /effort lists auto and low to max
the same way, for how hard Claude thinks from the next turn on; /fast and the
fast key turn fast mode on or off, /fast on and /fast off set it, faster output
from the same model at a higher price, and the foot adds fast to the model while
it is on; /resume lists the project's earlier conversations to carry on from,
newest first with the one you are on marked and a box to search them; /rewind
lists the prompts sent, newest first, and puts the code, the conversation or
both back to just before the one picked, with that prompt back in the box when
the conversation went back; /rename names the conversation you are on, the name
/resume then lists it by; /mcp lists the session's MCP servers with how each
stands and reconnects, disables or enables the one picked; /branch carries on in
a copy of this conversation, called whatever follows it, if anything, and leaves
the original in /resume; /export copies the conversation as text to the
clipboard or saves it to a .txt file in the project's folder, or to the file
named after it, never over one already there; and /plan switches to plan mode,
sending anything after it as the prompt. /clear starts over like the new
conversation key. The word ultrathink anywhere in a prompt asks for deeper
thinking on that turn alone.

Every tool call is folded to one line: a mark saying whether it is still
running, worked or failed, the tool and what it touched, wrapped to read whole
while the call is selected. The selection keys walk
the conversation one entry at a time, scrolling as they go, and the unfold key
opens the call under the selection to show its command or its diff and what came
back; a click does the same.

A job the conversation registers with the app's queue (`job run`, or the
`job_run` tool) is drawn as a card instead of its call: a mark for where it
stands (waiting, a spinner while it runs, a tick once it passed, a cross once it
failed, a muted ⊘ once cancelled), its command, its folder and its place in the queue or
how it ended, kept live as the queue changes. It is one card per job: when the
result is typed in, the registering card takes it (its mark, duration and last
lines) and the result draws nothing of its own, though its turn still starts
there for /copy and the context levels. Only a result whose registration is not
in the conversation, one registered from a terminal or before a resume, draws a
card of its own. Either way it is never a prompt you typed: Up, the queue
strip's withdraw and /rewind skip it, and the strip draws it as its one-line
title (`queuedText`, `chat-queue.ts`). The unfold key or a click opens a card to
its last lines and a link to its full log, which the link key or a click opens
over the app as the queues screen does. The session is sent the whole text either way, and a
terminal pane shows it as text.

When Claude wants to use a tool that needs your say, a box over the prompt names
it and shows what it would do, and the arrows and Enter answer it. A tool asked
about often offers a row that stops it asking again this session, and every one
has a row to say no with a reason typed into it, which Claude reads. In plan
mode Claude works the plan out without changing anything and puts it up in the
same box: go ahead accepting edits, go ahead asking before each one, or keep
planning, with what to change typed in. In a card too short for the box and the
message box both, the message box goes until you have answered. A question Claude asks you comes the
same way, one question at a time, with a row to type an answer of your own. A
form an MCP server sends comes the same way too, a field at a time, and a
sign-in link it sends has a row to open it; every step of either has a row to
decline, and a required pick of several or a link that is not a web page has
only that. If the window is behind something else when either arrives, a
notification says so and clicking it lands here. Escape stops Claude where it is
and gives up on anything it was asking; with the command list open it only
closes the list.

While Claude works, a line over the box says whether it is thinking, for how
long and how many tokens have come down, a tool's input included: an estimate
while a message streams, its real count once it ends (chat-decision-13), plus
what the turn's subagents wrote, estimated from their messages (chat-decision-15). Its
answer flows in a few characters at a time. What it thought is folded to a
Thinking line in the conversation, unfolding to a summary of it.

A pane named in the conversation — what pane run printed, a worker's report — is
a link: a click lands on that pane, on its own project's page, or says the pane
is not open; numbers are reused, so a link to a pane closed and opened again
lands on whatever holds the number now. It is drawn in the screen's link colour
wherever it sits, a message you sent, a tool's output and a /btw answer included. The link key
(Alt+G) follows the selected entry's first link you can see, a pane link or a
web one, and the next on each press while that entry stays selected; a link
inside a folded tool call or message waits until it is unfolded.

A file path in a message, in the main log or an agent's conversation (`src/main/main.ts:42`,
`docs/jobs/decisions.md`, `/tmp/cg-index.log`) is a link when it names a file, found by the same
rule a terminal pane's paths are (`file-links.ts`). A relative path is looked for in the screen's
own folder, a worker's worktree on its screen, and a finished worker's report in main's thread looks
in that worker's worktree first. A path naming no file stays plain text; a `.env` links like any
file (drawer-decision-8); one named before its file was written links on a later mention, and a
call's own path links once the call is drawn with its result, so a Write's new file does. A click,
Alt+G on its entry, or Alt+O's letters open the file in the drawer's viewer, read only,
or in VS Code when Settings says so (nvim-decision-3). A path naming a line (`main.ts:42`) opens on
it, centred and lit a moment, in a text file; rendered markdown and pretty-printed JSON open at the
top. A file outside every folder the screen knows (`/tmp/cg-index.log`) opens too.
In an agent's conversation, a click puts the sheet away before the file opens.

Beside each web link and file link is a small button (`chat-link-menu.ts`) whose menu says where to
open that one thing. A web link opens in a new tab of the project's browser, or is copied. A file
opens in the editor, nvim or VS Code as Settings says, or its whole path is copied; an HTML file, an
image or a PDF can open in the project's browser too. The browser's row is left out where the
browser is turned off, and for a file while joined to a host, as the browser reads this machine's
disk; the editor's is left out with nvim turned off and no VS Code. Alt+Shift+G opens the menu of
the selected entry's first link, and the next one's on each press; the arrows and Enter, or a row's
digit, choose. A click on the link itself is unchanged. In an agent's conversation, Tab reaches the
buttons and Space opens one.

When a worker this session dispatched finishes its turn, the app tells Claude so
in the conversation, queued behind whatever it is doing; one paused on its own
background work for thirty minutes is told as paused, not stopped.

While the session has workers open the foot, whichever agent main is, counts them by how they stand,
working, paused (waiting on its own background work), blocked, done or idle; a
click on the count or the workers key opens a list of them just above it, the
manager's across every project, that keeps up while it is open: the arrows walk it, Enter lands
on the pane and Escape closes it. Under them it lists the starts this main queued in the pane
pool, in the order they start, each with its place in the whole queue; the withdraw key (D) takes
the highlighted one out, as `pane unqueue` does, and the status bar says what that answered. The
count says `· 2 queued` beside the workers, and shows with only queued starts too.
Above the working line, the task panel lists the
agents, workflows and background commands Claude has running, each under the one
that started it, under a header counting them (`Tasks · 3 running · 1 ended`).
Each row leads with what the task is, then its kind, tool calls, tokens and last
tool, then how it stands and how long it has run, on a clock that ticks. A
background shell command's row leads with its Bash call's description, or, with
none, its command in a few words (`pr land 1598` for a wait loop around
`node "$DASHBOARD_COMMAND" pr land 1598 2>&1 | tail -3`); the whole line is its
tooltip and heads its output. A task that ends stays a minute marked done (✓),
failed (✗, with a shell command's exit code), stopped, or ended (?) when the session never said
how, then leaves. Past four
rows the panel shows the first three and `+N more`, which a click unfolds, as
does moving the pick below them; it stays open while the keyboard is in it and folds again once
the keyboard leaves it. It
lists only what started while the screen was open, since a saved session keeps
none of it. The task key takes the keyboard into the panel and picks a row, the
next each press and none after the last, back in the box; there Up and Down walk
the rows, Enter opens the picked one and Escape goes back to the box. A click
picks the row and opens its agent's conversation, a workflow's panel, or a
command's output. Each running row ends in a stop mark (✕): a click on it picks the row and stops
the task, as the stop key does on the picked row. A shell command or a Monitor stops at once, and
any other task asks first; the session is told the person stopped it
(chat-decision-22). The background key sends the picked task to the background so the turn goes on
without waiting for it; with no row picked, the background key sends every foreground task there,
as Ctrl+B does in the terminal.

An Agent call's line says what its agent has done, tool calls, tokens and time,
counting while it runs and kept once it ends; a conversation read back from disk
takes the final count from the call's result. The tokens are the figure Claude
Code shows on an agent's row: its last request's whole context plus output. The
agents key (Alt+A) lists what ran this conversation since the screen opened:
what is running, then what finished, newest first, each with how it ended, its
count and the first line of its report; a finished shell command says its exit
code and the last line it printed, which main reads off the output file the
session's notification names, since the notification carries none of it.
Typing narrows the list, the arrows walk
it, and Enter opens that agent's whole conversation over the screen, its prompt,
thinking, tool calls and their output, drawn like the main one and kept up while
it runs. Up and Down walk its entries, Enter unfolds the one picked, and the
image and copy keys step through the picked one's pictures or code blocks, as on
the screen. With none picked they step through all the conversation shows, from
the top, diagrams and images before PDFs. Neither key picks an entry, a copied
block is scrolled into view, and a key with nothing to press says so under the
title. Escape goes back to the list; the list's Escape gives the keyboard back to the box. A
click beside any sheet opened from the list or the task panel closes it and opens
nothing, the keyboard back in the box (`afterSheet`), as a click beside the
context popup closes every level (chat-decision-14). A
click in it does what it does in the main log: an image, diagram or PDF opens over it,
and a pane link puts the conversation away and lands on the pane. An agent that
has said nothing yet opens empty and fills as it goes; only the last 20 agents'
conversations are kept, besides any still running, and a session that ends lists
what it was running as ended. Enter on a workflow opens its panel, whose Escape
comes back to the list (chat-decision-15). Enter on a background shell command or
a Monitor, or a click on its panel row, opens its output in the same sheet,
under the command line it runs: the last 8 KiB it printed, escape codes gone, followed live while it
runs with the last lines in view, and Escape goes back to the list. An ended one whose output is
gone says so, naming the task; any other kind, an MCP call say, says it has nothing to show
(chat-decision-17).

A running workflow's panel row also carries a bar and how many of its agents
have ended of those started, `▰▰▰▱▱▱▱▱▱▱ 3/10 agents`, beside its tokens and
elapsed time. The workflow key (Alt+P) opens the picked workflow, or the first
one in the task panel with none picked, as does a click on its row: its phases, each
marked done (✓), running (●) or not started (○) with its agents ended of
started, and under the picked phase its agents with their model, tool calls,
tokens and time. The arrows walk the phases and a last row, Stop the workflow,
which Enter stops once you say yes; a click on a row picks it and does what Enter does. The
panel keeps up while the workflow runs, and once it ends says so and drops the stop
row. The session sends this as a `workflow_progress` list on each task_progress
about the workflow, a field the Agent SDK's types leave out; a session that
sends none shows the row without a bar and the panel without phases. There is no
pause: the SDK can stop a task but offers no way to pause one
(chat-decision-16).

The row under the box holds what Claude Code's status line does: on the left the
model, whether edits are asked about or accepted, the effort level (default
effort until one is picked: the level in your settings), or ultrathink while
such a turn runs, and whether Claude is working; on the right a meter for the
context, green, then yellow from 70 and red from 90. It is one line however
narrow the pane: the mode and effort are cut short first, then the model. The meter's tooltip
and its popup's heading add the tokens, whether the prompt cache is warm (`warm
42m`, seconds in the last minute, `cold` once it has expired) and Claude Code's
version. The plan's five-hour limit, when it resets, and the seven-day limit are
the account's, so they stand once on the status bar, from the newest reading of any
Claude screen, a window left out once it has reset (chat-decision-24). Another
agent keeps its own limits in its foot. The box over the row is three lines, two in a pane too
short for that, never part of one. A click on the
context meter, the context key or /context opens a popup by the meter, on its side with more
room (by the box in a card too short for the foot), listing
what fills the window: each part (the system prompt, tools, memory files,
skills, messages, free space and the rest) with its tokens, its share of the
window and a bar in its colour, then the memory files and the MCP tools, biggest
first; tool schemas held back out of the window are left out. The numbers are
from the last measure, after each turn; the popup says when they were taken and
follows a new one while it is open. The refresh button after the status bar's meters, or the
refresh key, measures again now (the button in the Claude screen with the keyboard, else main, else
any on the page, and says so when there is none): it turns while the read runs and ignores
presses until it ends, and a read that fails or finds no session running says so
on the notice line and keeps the last numbers. The arrows walk its rows; Enter
or a click opens what is behind one, a level down. A memory file opens in the
drawer's doc viewer. The MCP tools row, or its `N more`, lists the servers by
what their tools hold, and a server, or one of its tools, lists that server's
tools. The skills and custom agents rows list them by size. The messages row
lists the conversation's ten largest turns, each weighed by what it added to the
window as the transcript's usage says, and Enter selects that turn's prompt in
the conversation. A turn starts where the summary view starts one, a worker's
report or the held notices included, named as the summary view folds them. A
row with nothing behind it is only read. Escape goes back a level, onto the row
that opened it, and closes the top one; putting a memory
file away comes back to its row too. A click beside the popup closes it. A
click on the status bar's meters, or the usage key, opens the usage
popup over them: every limit window the session reported, each with its share,
a bar and when it resets (five-hour, seven-day, seven-day Opus and Sonnet, each
model's own weekly window by its shown name such as Fable, OAuth apps, and extra
usage with its spend, its monthly limit and whether it is on); a window the
session did not report is left out, never shown as 0%. Under them the plan, the
seven-day figure held to the cap or pace `dashboard budget` holds it to, when
the reading was taken, and the app's own token counts by project for today and
this week (since Monday, as far back as the app keeps them). It reads the last
measure rather than asking again; a session on an API key says it has no plan
limits in one line. The arrows walk its rows and Escape closes it. The
model key walks the models and the edits key walks asking, accepting, planning
and auto, both for the next thing Claude does; the foot follows a mode Claude
moves to by itself, such as accepting edits once a plan is approved. A click on
the model, the mode or the effort in the foot opens a sheet of that setting's
choices, open on the one it is on: /model's sheet, the modes the edits key
walks, or /effort's levels; the arrows walk it, Enter or a click takes
a row, Escape leaves it as it was. A second
screen on the same page shows the same conversation, questions and choices, and
either can answer.

The conversation outlives the app: the next launch shows it again and carries on
from it once the screen is shown. The new conversation key starts over; the old one
stays in Claude Code's own history on disk. While Claude is working or a question
waits, main refuses a new conversation, /resume, /branch and /rewind, on a page
and on a screen opened by hand, from the session's own state (`mid-turns.ts`);
/resume and /rewind refuse before their picker opens, with the same notice. A
screen the screen host kept from an older build, which never reports its state,
is held only from a turn it was kept in until that turn's result.

A conversation is read when its screen is first on the window, or when a turn reaches it before
that: a message sent to a main nobody has looked at. Only its end is read then, the last 2 MB of the
file or as much more as holds a place to start. The part before it is read a page at a time as you
scroll near the top or press Up past the oldest prompt, and all of it for what needs all of it: the
history key, the context popup, /copy, /diff and /export (chat-decision-25). A very long
conversation scrolls fine, but only the part near the screen is drawn properly at any moment, so
fast scrolling shows plain text for a moment first. A log left at its end stays there: a reply that
arrives while the screen is out of sight, under another page or view, is in view when you come back,
and one scrolled up stays where it was. It follows again once you scroll down to its end, or when
something you fold or unfold, a taller window or a zoomed pane leaves it showing its end. A reply
that gets shorter when it is finished does not count. A screen out of sight (under another page or
view, folded, or scrolled out of the worker column) draws nothing until it is back or gets one of
its keys, so a worker answering there costs the screen you type in nothing (`chat-paint-gate.ts`). A
sheet opened from it, the agents list, an agent's conversation or a workflow's panel, still keeps
up.

The message box holds the foot, with a round send button at its end
for the pointer that does what Enter does. Your messages are bubbles at the right, the work between
them muted lines with an arrow, and the context is a figure with no bar, coloured from 70.
An agent's screen is drawn the same.

## Files

Folders: `src/main/chat/`, `src/shared/chat/`, `src/renderer/chat/`.

- Main's half: `chat-sessions.ts` (each session's start and end), `chat-preferences.ts` (what is
  relayed, how choices survive a restart, which conversation a session opens on),
  `chat-file-find.ts` (which paths in a message name files), `chat-channels.ts` (what a screen
  reads of the session), `conversation-pages.ts` (a conversation read off disk a page at a time),
  `claude-process.ts` (the CLI it starts, in its systemd scope),
  `chat-commands.ts`, `chat-permission.ts`, `chat-elicitation.ts`, `chat-transcript.ts`,
  `chat-pdf.ts`, `chat-notices.ts`, `chat-export-target.ts`, `chat-start.ts`, `chat-chrome.ts`
  (whether a session gets `--chrome`), `diagram-rule.ts` (what agents are told about diagrams),
  `slot-conversation.ts` (where a slot's conversation lives:
  the page's remembered one with its cut, or a worker screen's own), `mid-turns.ts` (which slots
  are mid-turn, the refusal's state), `slot-endings.ts` (a prompt held behind the slot's last
  session's end), `resume-failure.ts` (whether a failure before init forgets the conversation),
  `held-notices.ts` and `session-message.ts` in shared (the app's words that are drawn as notices
  and not as yours; what is given to a session is [messages](../messages/README.md)),
  `src/main/actions/session/chat-rename.ts` (what /rename renames)
- What is drawn: `chat-view.ts`, `chat-log-view.ts` (the conversation, which
  [an agent's screen](../agents/README.md#the-screen) holds too), `chat-conversation.ts` (what of
  the conversation the screen has read, and when it reads more), `chat-earlier.ts` (a page put on
  top of what is there), `chat-entries.ts`, `chat-markdown.ts`, `chat-diagram-view.ts` (a mermaid
  block put on the page as its diagram, or the reason under its code), `chat-diagram.ts` (Mermaid
  text as an SVG, the only file that knows Pele), `chat-tools.ts`, `chat-diff.ts`, `chat-events.ts`,
  `chat-fold.ts`, `chat-tags.ts`, `chat-reveal.ts`, `chat-paint-gate.ts`, `chat-live-view.ts`,
  `chat-live-cut.ts`, `chat-stamp.ts`, `chat-screen-click.ts`, `chat-screen-links.ts`,
  `chat-link-menu.ts`, `chat-turns.ts` (the conversation split into turns for the summary view: what
  opened each, the work counted, main's last message, then each open question; and which notices
  arrived together), `chat-summary.ts` (the summary view's rows and its worked and notices rows'
  words), `chat-summary-view.ts` (the rows laid over the drawn log, the view kept per screen),
  `chat-live-line.ts` (what the summary view's live line names, and whether anything is still
  going), `chat-live-line-view.ts` (the line drawn at the log's end and what opening it does),
  `chat-second-clock.ts` (the one-second tick of that line and the task strip, which ends when its
  screen closes), `chat-needs.ts` (what the Needs you strip lists), `chat-needs-strip.ts` (the strip
  drawn over main's log, and its keys), `chat-selection.ts` (the selected entry or worked row, and
  the copy, paste, link and image keys' walks, a subagent's sheet's too)
- Around the box: `chat-prompt-view.ts` (the box itself), `chat-box-commands.ts` (its keys),
  `chat-prompt-editor.ts`, `chat-ask-view.ts`, `chat-ask-rows.ts`, `chat-pdf.ts`,
  `chat-menu-view.ts`, `chat-foot-view.ts`, `foot-choices.ts`, `chat-status.ts`, `chat-history.ts`,
  `chat-box-rows.ts`, `chat-history-view.ts`, `chat-tasks.ts`, `chat-task-strip.ts`,
  `chat-pick-strip.ts` (a strip's rows, the picked one and its keys), `chat-strip-rows.ts` (only
  what changed in a row is written), `chat-task-panel.ts`, `short-command.ts`,
  `chat-task-commands.ts`, `chat-agents.ts`, `chat-agents-view.ts`, `task-output-tail.ts`,
  `chat-mentions.ts`, `chat-rewind.ts`, `chat-rewind-view.ts`, `chat-screen-commands.ts`,
  `chat-screen-dispatch.ts`, `chat-attachments.ts`, `chat-attachment-keys.ts`,
  `chat-line-editing.ts`, `chat-mcp.ts`, `chat-mcp-view.ts`, `chat-queue.ts`, `chat-queue-view.ts`,
  `chat-btw-view.ts`, `chat-hooks.ts`, `chat-export.ts`, `chat-export-view.ts`,
  `chat-workers-view.ts`, `chat-pane-links.ts`, `chat-file-links.ts`, `chat-context.ts`,
  `chat-context-levels.ts`, `chat-context-view.ts`, `chat-usage.ts` (the usage popup's rows, with
  `chat-usage.test.ts`), `chat-usage-view.ts`, `src/shared/settings/budget-cap.ts` (the cap the
  budget command holds to, shared with the popup), `chat-measure-refresh.ts` (with
  `src/renderer/app/single-flight.ts`), `chat-first-show.ts`, `chat-cache-clock.ts` (the rule is
  `src/shared/usage/cache-warmth.ts`); the popup it opens is `src/renderer/app/anchored-popup.ts`
  with `popup-placement.ts`
- Styles: `chat.css`; a diagram's colours in `chat-diagram.css`; the foot row and its context and
  usage popups in `chat-foot.css`; the question box in `chat-ask.css`; a link's menu button in
  `chat-link-menu.css`; the task strip in `chat-tasks.css`. The v3 look of them all is
  `chat-v3.css`, the popups and sheets it opens `chat-dialogs-v3.css`, and its searches
  `src/renderer/app/dialogs-v3.css`

## Scenarios

- Given main is idle, when a queued start starts, then main takes no turn; the next notice that
  wakes it, or the next message you type, carries those lines first in one block, drawn
  as quiet rows without the heading main reads, the selected block's rows shown
  whole, never put back in the box by Up (chat-decision-19).
- Given a worker finished its turn with a report, when main is told, then the
  thread shows one line, its worker, pane, state, pull request and the report's
  first sentence, which the unfold key or a click opens to the whole notice; a
  worker that stopped, paused or stalled stays unfolded.
- Given a screen never switched, when it opens, then each turn shows what you
  asked, one folded worked row and main's last message; Alt+V shows the full
  transcript with the selected message still in view, and the screen opens
  there after a restart until Alt+V is pressed again.
- Given a tool needs a yes, when the session asks, then a box over the prompt
  holds the question until you answer it.
- Given main ran a worker with `pane run` (a Claude screen unless `--terminal`,
  or on Windows), when its pane is drawn, then it holds this same screen, run
  under the pane's own key in the worker's folder, conversation and hooks;
  /clear, /resume, /branch and /rewind are refused there, so it stays on the
  conversation it was started on (workers-decision-5). A Claude screen opened by
  hand with New Claude holds it too, and all four act on its own conversation
  (workers-decision-7).
- Given Claude Code's config has `claudeInChromeDefaultEnabled: true`, when any
  Claude screen's session starts, then it has the Claude in Chrome tools, as
  claude typed in a pane does; with the setting off, absent, or the config
  unreadable, it has none. `CLAUDE_CODE_ENABLE_CFC` in the app's environment
  overrides the config either way: `0` leaves the tools out with the setting on,
  `1` brings them with it unset.
- Given an MCP server asks for a form or a sign-in link, when the session passes
  it on, then the same box walks the form a field at a time, or opens the link,
  and every step can decline; a yes or no or a pick opens on the server's
  default, a typed answer outside the field's bounds keeps the box open saying
  what it takes, a required multi-select or a link that is not http(s) can only
  be declined, an optional multi-select can also be skipped, and Escape or the
  session ending reaches the server as a cancel, not a decline; the server's
  other dialogs are not declared, so Claude Code keeps its own fallback.
- Given a turn is running, when you press Escape, then the turn is interrupted
  and any pending question is given up on: a tool call is declined, a server
  form cancelled.
- Given the app restarts, when you send the next prompt, then the project's
  conversation is resumed from the app's [records](../records/README.md).
- Given ten projects with long conversations, when the app launches, then only the conversation on
  screen is read, and another when its screen is first shown.
- Given a long conversation at its end, when you scroll up to where it was read from, then the part
  before it comes in above what you were reading.
- Given the app launches with five projects, when you have shown none of their
  Claude screens, then no project runs a `claude` CLI; showing one starts that
  page's session and its status line fills in, and a page one of main's workers
  came back on starts at launch so the worker's report has somewhere to arrive.
- Given a conversation is under way, when you send `/branch`, then the page
  carries on in a copy of it and the original stays in `/resume`.
- Given you type `/model` with a name the session does not offer, when you send
  it, then it is refused and not saved.
- Given a long conversation at its end on a worker screen, when `pane send`
  gives it a prompt and the reply arrives while another page or view is in
  front, then coming back shows the reply at the bottom, not the log stopped at
  the prompt; a log you scrolled up stays where you left it.
- Given Claude is working, when you send a message, then it waits grey under the
  conversation until the session takes it, and Up in the empty box takes it
  back.
- Given a message names a PDF, when it is drawn, then it is a tile that opens in
  the built-in viewer.
- Given you type `/effort high`, when you send it, then the next turn runs at
  high and the foot says `high effort`; `ultrathink` in a prompt shows in the
  foot while its turn runs.
- Given the foot reads `Opus 5.5 · auto mode · default effort`, when you click
  `auto mode`, then a sheet lists asking before edits, accepting edits, planning
  and auto mode with auto mode marked and highlighted; Enter on planning puts
  the session in plan mode and the foot says `planning`. A click on the model
  opens the /model sheet and one on the effort the /effort sheet, each on the
  one it is on.
- Given you type `/fast` or press Alt+Shift+F, when fast mode was off, then the
  session turns it on and the foot shows `· fast` after the model; again turns
  it off. `/fast on` and `/fast off` set it rather than toggle, and the foot
  starts from what the session reports, so one already fast from the settings
  file shows `· fast` from the first turn.
- Given you type `@` and part of a path in the box, when the list of the
  project's files narrows to it, then Tab or Enter puts the picked file in as an
  @ mention.
- Given you send a message over 12 lines, when it is drawn in the thread, then
  it shows its first 6 lines and a "… N more lines" row that a click or the
  unfold key opens, and Claude gets the whole text.
- Given a folded message carries an image or names a PDF, when it is drawn
  folded, then its images and PDF tiles still show below the fold.
- Given main ran `pane run`, when its output or a reply names
  `dashboard://pane/<slot>:<index>`, then it is drawn as a `pane <id>` link in
  the link colour; a click, or Alt+G on its selected entry, lands on that pane
  on its own project's page, and on a pane no longer open says so and goes
  nowhere. Pane numbers are reused, so a link to a pane closed and opened again
  lands on whatever holds that number now.
- Given a message names `docs/jobs/decisions.md` and the project has that file,
  when it is drawn, then the path is a link, and a click, Alt+G on its entry or
  the letter Alt+O puts over it opens the file in the drawer's viewer, or in
  VS Code when Settings says so; a path naming no file, or a `.env` file, stays plain text.
- Given a selected message links `report.pdf`, when you press Alt+Shift+G and pick the browser, then
  the project's browser comes on screen with the PDF in a new tab.
- Given a worker's finished report in main's thread names a file its worktree
  added, when it is drawn, then the path links to the worktree's copy.
- Given Claude has answered, when you point at the context meter or open its popup, then it
  says `warm 42m`, an hour or five minutes from the last reply that
  wrote or read the prompt cache by the tier that reply's session last wrote;
  seconds in the last minute, `cold` once expired. It
  counts down while the screen is on view and stops at the first tick that finds
  it off view, until it is shown again; a worker's row in the workers popup says
  the same of its own session (chat-decision-12).
- Given a page's main whose last reply's context is over
  `main.idleCompactionTokens` (150000), when it has sat idle 50 minutes with its
  hour-long cache still warm, or a notice is about to reach it once the cache
  is cold, then the app sends it `/compact` with instructions to keep the
  person's standing instructions, open decisions and the state of every worker
  and pull request, and a line on the screen says the app compacted it and
  why (chat-decision-18).
- Given main has workers open, when the foot is drawn, then between what Claude
  is doing and the context meter it counts them, `3 workers: 2 working, 1 done`; a
  click on it or Alt+W opens a list of them just above it (the manager's across
  every project) that updates while open, an agent exiting included; the arrows
  walk it, Enter lands on the pane and Escape closes it.
- Given main's `pane start` is queued as q7 behind two others, when the workers
  popup opens, then under the workers a Queued section lists `api · q7`, `3rd in
  line · run …`; D on it answers `withdrew q7` on the status bar and the row goes.
  D on a running worker's row withdraws nothing and says so. The heading names
  only the keys its rows answer: Enter with a worker listed, D with a start
  queued.
- Given a turn has been measured, when you click the context meter, press Alt+U
  or send `/context`, then a popup opens just above the meter, lined up with its
  right edge, listing each part of the window (system prompt, tools, memory
  files, skills, messages, free space and the rest) with its tokens, share and a
  bar in its colour, then the memory files and the MCP tools biggest first, five
  each and an `N more` row; deferred tool schemas are left out. Its heading says
  when the numbers were measured, it follows a new measure while open, the
  arrows walk its rows and Escape puts the keyboard back in the box
  (chat-decision-10). Before any measure it says so instead of opening.
- Given a turn has been measured, when you click the 5h or 7d meter on the status bar or press
  Alt+Q, then a popup opens above them listing each window the session reported
  (`7-day Fable 91%` with its bar in red and `resets Sat 10:00am`), then the
  plan, the budget (`under`, `40% used, weekly cap 50%`), when it was measured,
  and each project's tokens today and this week. A session on an API key lists
  one row, `Plan limits none`, and opens over the context meter. Escape puts the
  keyboard back in the box; before any measure it says so instead of opening.
- Given the context popup is open, when you press Enter on the messages row,
  then it lists the largest turns biggest first, Enter on one closes the popup
  with that turn's prompt selected, and Escape on the list goes back to the top
  level instead (chat-decision-14).
- Given the context popup is open, when you press Enter on a memory file, then
  it opens in the doc viewer; putting the viewer away comes back to the popup (chat-decision-14).
- Given the meters are showing, when you click the refresh button after them or
  press Alt+Shift+U, then the context, the model and the plan's limits are read
  from the session now; the button turns until the read ends and presses
  meanwhile do nothing. A read that fails says `Usage not refreshed:` and why,
  one with no session running says so, and either way the meters keep their last
  numbers. The next reading that lands, from the key or a turn ending, clears
  that message.
- Given a turn has ended with a suggested next prompt, when the box is empty,
  then it shows grey there and Tab fills the box with it; with the slash list
  open, Tab still fills the picked command.
- Given one Edit changes two lines far apart, when its diff is drawn, then each
  change shows with one unchanged line either side and a "…" line for what is
  skipped between them.
- Given a MultiEdit makes two edits, when its diff is drawn, then a dimmed "…"
  row sits between them, the same row that stands for skipped lines inside one
  edit.
- Given Claude puts up a TodoWrite list, when its call is drawn, then the line
  says how many items are done and unfolds to a checklist: done items struck
  through, the one under way in bold by its "-ing" wording.
- Given an Edit whose old and new text are the same, when it is drawn, then its
  input shows instead of an empty diff.
- Given the project has earlier conversations, when you press Ctrl+R, then a
  search lists every prompt sent in the 20 most recent
  (`HISTORY_CONVERSATIONS`), newest first, this conversation's from the screen
  and the others read off disk only once they change, and the one picked goes in
  the box.
- Given Claude has started a subagent, when you unfold its Agent call, then the
  subagent's own text and tool calls are listed under the call, a skill it
  loaded as one line and its prompt not repeated, a subagent of its own indented
  under its line; a conversation read back after a restart has none.
- Given a subagent hands its answer back (`SubagentHandback`), when you unfold its Agent call or
  open its conversation with Alt+A, then the answer is drawn as a message, a mermaid block as its
  diagram; a refused or empty one stays a tool line.
- Given Claude has edited files in the conversation, when you send `/diff`, then
  a sheet lists each file it changed, in the order first touched, with each
  edit's change in turn under a heading counting the lines in and out across
  them; a failed or refused edit is not in it. A code-only `/rewind` keeps the
  conversation, so the edits it put back are still listed.
- Given Claude edited files after a prompt, when you /rewind to it and restore
  code, then the files are as they were before it; restore conversation, and the
  conversation picks up from just before it with the prompt back in the box.
- Given text in the box, when you press Ctrl+G, then it opens in the project's
  nvim, and once saved there and you come back, the box holds what you saved.
- Given Claude thinks before it answers, when the block arrives, then it is a
  folded Thinking line that unfolds to the summary.
- Given main's worker stopped without a report, when the app tells main so, then
  it is told once the turn ends, or once the turn has run 30 minutes for every
  notice held in it; it is queued behind the turn, grey in the queue strip, when
  the CLI sends no session state or the turn has already run 30 minutes, and
  once main takes it the thread shows it as a notice line linking the worker's
  pane, never as a prompt you typed; Up skips it in the queue and /rewind leaves
  it out; one saved under the older "has finished its turn" wording reads back
  the same way (workers-decision-1).
- Given a request fails and the session retries it, or a plan limit nears or is
  hit, when the session says so, then a notice line in the thread says the error
  and the wait, or which limit and when it resets; the same limit line shows
  once.
- Given Claude has a task running, when you pick its row in the task panel with
  Alt+T and press Alt+X, or click the ✕ at the end of its row, then the session
  stops it, asking first for anything but a shell command or a Monitor; Alt+B sends it to the
  background instead, and with no row picked Alt+B backgrounds every foreground
  task. Up and Down walk the panel's rows, Enter opens one, Escape is the box.
- Given five background commands, when the panel draws, then it shows three
  rows and `+2 more`, each row its name, state and time, and a failed one
  `✗ … exit 1` for a minute after it ends.
- Given Claude ran an agent, when its call is on screen, then the call's line
  reads `Agent List X11 and read hostname 3 tools · 33.1K tokens · 5s`, counting
  while the agent runs and kept after it ends or the conversation is read back.
- Given a workflow is running, when you press Alt+P, then a panel lists its
  phases with their marks and counts and the picked phase's agents with model,
  tokens and time; Up and Down walk the phases, Enter on Stop the workflow asks,
  then stops it, and Escape goes back to the box; a click on the workflow's panel row
  opens the same panel, whose Escape goes to the Alt+A list.
- Given an agent is running or has finished this conversation, when you press
  Alt+A, then a list shows it, running ones first, finished ones with
  `completed`, their count and the first line of their report; Enter opens its
  conversation, which grows as the agent works, Escape goes back to the list,
  and a click on its panel row opens the same view (chat-decision-15).
- Given a subagent's conversation is open with no message selected, when you press
  Alt+C or Alt+I again and again, then each press takes the next code block or
  picture of the whole conversation, from the top, and starts over after the last;
  once Up, Down or a click selects a message, they take only that message's.
- Given a background shell command or a Monitor is running or has finished this
  conversation, when you press Alt+A and Enter on it, then its output shows over
  the screen and grows while it runs, the last lines in view, under its command
  line; Escape goes back to the list, a click beside the sheet closes it and
  opens nothing, and an ended one with no output left says so in one sentence
  naming it (chat-decision-17).
- Given a background task finishes while nothing runs, when the session starts a
  turn of its own on it, then the working line shows and the foot says
  `working`, as for a prompt you sent, until the turn's result.
- Given a turn's agent writes, when it sends each message, then the working
  line's `↓ N tokens` grows by what it wrote, four characters a token
  (chat-decision-15).
- Given a half-written prompt in the box, when you press Alt+S, then the box
  empties and Up from the empty box brings the draft back before any sent
  prompt; the last 10 stashed are kept until they are sent.
- Given Up showing an earlier prompt over a half-written draft, when you press
  Alt+S, then the draft is stashed, not the prompt Up showed; a waiting question
  keeps the keyboard.
- Given a message you sent or Claude wrote, when it is drawn, then a grey line
  above it gives the time it was written, with the date on the first message of
  each day (judged against the message above, so it never changes while the pane
  stays open), and for Claude's the model that wrote it; Claude Code's own
  notices (`<synthetic>`) get the time alone.
- Given Claude has replied, when you send `/copy`, then the reply's markdown,
  all Claude wrote since the turn began (a prompt, a worker's report, the held
  notices, or a message such as a background task finishing that starts a turn
  of its own) with its tool calls left out, is on the clipboard; `/copy 2` takes
  the reply before it, and a count past the first reply is refused.
- Given Claude wrote a ticket as ```paste Summary and ```paste Description
  blocks, when you click Copy on the Description box (or select the message and
  press Alt+Shift+C twice) and paste into Jira, then the description alone
  pastes formatted, headings, lists and code as drawn; a plain-text field gets
  the markdown. MD (Alt+Shift+M) copies the box's markdown alone, for Notion and
  Slack. With a message selected that has no paste box, the keys say so.
- Given Claude answered in Persian, when the answer is drawn, then each
  paragraph and list whose first letter is Persian reads right to left, its
  full stop on the left; a ```rtl Summary block is a box laid out right to left
  even where a line opens on a Latin word, and its Copy pastes right to left
  into Google Docs.
- Given an agent's finished message, a plan or an unfolded report has a ```mermaid block, when it is
  drawn, then the diagram stands in the code's place in the theme's colours, shrunk to the message's
  width and never enlarged, and a log that was at its end still is; hovering shows its copy button,
  which with Alt+C copies the Mermaid text as written. While the message is still being written, and
  in a paste box, the block is code (chat-decision-26).
- Given a message with several diagrams is selected, when the image key is pressed, then the first
  opens over the app at its full size, shrunk only when wider than the window; a taller one scrolls,
  with the arrow and page keys too. Escape, Enter or a click closes it and the keyboard is back
  where it was; the key again opens the next. A click on a diagram opens it the same way.
  Closing a diagram, an image or a PDF opened by a click puts the keyboard back where it was at the
  press.
- Given any agent drawn as a chat, when its session starts, then it is told that a mermaid block is
  drawn here and how large to keep one; a Claude worker in a terminal, or an agent in no pane, is
  not.
- Given a ```mermaid block with a mistake, over Pele's limits or of a kind it does not know, when it
  is drawn, then the code stays with the reason under it, its line named when known, and the rest of
  the message is drawn as ever. When the library itself did not load, the reason says restarting the
  app may help.
- Given Claude is streaming a long reply with tables, code blocks and links,
  when it finishes, then it is drawn exactly as a reply that arrived at once;
  while it streams, only the text after the last paragraph break outside a code
  fence is redrawn each frame.
- Given an MCP server failed to connect, when you type /mcp and pick it, then
  Reconnect tries it again and Disable turns it off; a disabled one offers only
  Enable.
- Given a conversation is on the screen, when you send `/rename Board drag fix`,
  then it is renamed and `/resume` and the drawer list it by that name; with no
  name or no conversation yet, it is refused.
- Given a turn is running, when you send `/btw` and a question, then a sheet
  answers it from the conversation so far, without tools, and the question and
  answer never join the conversation; a paste box in the answer has its Copy
  and MD buttons.
- Given you pressed Ctrl+W twice in the box, when you press Ctrl+Y, then both
  words come back as one; Alt+Y straight after swaps them for the kill before,
  and Ctrl+U and Ctrl+K kill to the line's start and end the same way.
- Given a turn writes a large file, when its Write streams in, then the working
  line's `↓ N tokens` counts the file as it comes, and once each message ends it
  shows that message's real output tokens, summed over the turn: a turn whose
  Write Claude Code reports at 735 tokens says 735, where text and thinking
  alone said 1 (chat-decision-13).
- Given a hook runs during a turn, when it starts, then the working line says
  `Running PreToolUse:Bash hook…` until it answers; a hook that fails leaves a
  folded `PreToolUse:Bash hook failed (exit 2)` line that unfolds to what it
  printed as terminal text (not markdown), and one that succeeds leaves nothing.
  A SessionStart hook failing before a resumed conversation is read back goes
  under that conversation, not in place of it.
- Given a conversation on the screen, when you send `/export` and pick Copy to
  clipboard, then its text is on the clipboard, prompts behind `>` and each tool
  call one line; Save to file writes it to a dated `.txt` in the project's
  folder, and `/export notes` writes `notes.txt` there; a name outside the
  folder or already taken is refused and nothing is written.
- Given text in the box, when you click the arrow at the box's end, then the message
  is sent as Enter sends it and the box keeps the keyboard.
- Given the command or file list open over the box, when you click the arrow, then
  the picked row is taken as Enter takes it, and the half-typed text is not sent.
- Given a mouse button held on the arrow, when the turn ends before you let go, then
  the message is still sent.
- Given a worker 150px tall with a turn and tasks running, when it is drawn, then
  the foot is whole and the task and queue strips are not drawn. The task key says the pane is too
  short and picks nothing.
- Given a worker 270px tall with a background job running, when it asks to run a
  command, then the task strip is not drawn until the question is answered, and the task key picks
  nothing.
- Given a row of the task strip picked with the keyboard in it, when the pane gets
  too short for the strip, then the box has the keyboard, and the stop key says no task is picked.
- Given the keyboard in the task strip and another window in front, when the last task leaves the
  strip, then the box has the keyboard once the app is back in front.
- Given a worker 150px tall whose agent did not start for a reason of several lines,
  when it is drawn, then the foot is whole and the reason scrolls.
- Given a card in the column for open pull requests and nothing else waiting, when its project's
  main is on screen, then the strip over the conversation is headed To check and lists it;
  Alt+Shift+Y picks it and Enter lands on it on the board.
- Given a card in that column whose pull request's checks failed, when main is on screen, then To
  check has one row for it, `checks failed`, and Enter goes to the pane working it, else the pull
  request.
- Given a worker open and a card in that column, when you press Enter on the Running row, then the
  workers popup opens; once the card leaves the column and nothing else waits, the strip goes,
  worker or not.
- Given main's last reply ends on `Decision: land now, or wait?`, when you pick that row, then the
  reply is selected and the box has the keyboard; the row goes once you send your answer.
- Given the keyboard in the Needs you strip, when its last item goes, then the strip goes and the
  box has the keyboard.
- Given a row of the Needs you strip picked, when the pane gets too short for the
  strip, then the box has the keyboard.
- Given a Needs you row whose Enter opened the web browser or a job's log, when you come back, then
  the row is still picked and the needs key goes on to the next.
- Given a picked Needs you row, when its item goes while others stay, then the row that took its
  place is picked.
- Given main 400px tall and things that need you, when a turn starts a background task, then the
  task strip is drawn, Needs you is not, and the conversation still shows; the needs key says the
  pane is too short.
- Given main 650px tall and things that need you, when main asks a question, then Needs you goes and
  the conversation still shows over the question, and the needs key says to answer it first; once it
  is answered, Needs you is back.
- Given main 1300px tall, a card in Review and main's question open, when you press Alt+Shift+Z or
  click a heading, then the strip is one line, `1 needs you · 1 to check`; after a restart it still
  is, and the key or a click on the line opens it.
- Given the strip folded and the keyboard in the box, when you click the line and go on typing, then
  the strip is open and the letters land in the box.
- Given main 1300px tall, the strip folded and nothing lit, when main asks something new, then it
  stays folded and `1 needs you` lights up; once you open it and fold it again, the line is dark. A
  new To check row lights nothing.
- Given the strip folded, when you press Alt+Shift+Y, then it opens with its first row picked.
- Given the keyboard in the strip, when you fold it, then the box has the keyboard.
- Given a pane too short for the strip, when you press Alt+Shift+Z, then a notice says so and
  nothing folds.
- Given a worker's `pnpm check` failed, when main is on screen, then the strip has no row for it and
  the manager's Needs you does; a job main ran itself, or you ran from the terminal panel, is under
  To check.
- Given main 1300px tall, a background task and twenty things that need you, when main asks a long
  question, then Needs you scrolls and the conversation still shows over the question.
