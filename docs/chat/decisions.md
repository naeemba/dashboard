# Chat: decisions

Settled questions. Read the entry before re-litigating it.

## chat-decision-1: The Claude screen answers permissions itself, in one long session

The Claude screen runs `query()` in streaming input mode, one per project page, and keeps it open:
every prompt goes into the same process, and a tool that needs a yes arrives through `canUseTool`
and waits there for the box over the prompt to answer it. Escape is `interrupt()`, which also
declines whatever was being asked.

The two projects the card pointed at were read first and neither is copied. opcode starts the CLI
with `--dangerously-skip-permissions` and stops a turn by killing the process. claude-code-webui
runs a new `query()` per message and handles a refused tool by sending the message again with the
tool added to `allowedTools`, which runs the turn twice. Both trade the question away; this screen
exists to ask it.

The session starts the first time the page's Claude screen is shown, not when the project opens.
Each idle CLI holds about 100 MB, and six of them at launch were 600 MB for screens you might not
open that day (performance finding 3). Showing the screen the first time in a conversation asks for
its status-line measure with `start`, and `chat:measure` starts the session to answer, so the first
reading is there as soon as it starts; the renderer skips it while a restore lands on each page in
turn. Every other measure reads null from a page with no session, so a model picked after a crash
does not start a CLI, and a session that fails to start is not started again on each visit. A prompt
or a worker report through the app (`tell`) starts it too, as before. So does
`dashboard project open`, and it answers only once the session has initialised (project.open,
`actions/project/open.ts`): a manager opened a project to hand it to that project's main, whose
SendMessage otherwise failed with "No agent named main-<name> is reachable" until someone showed the
page. An explicit open starts main; a restore at launch does not, so ten restored pages still run no
Claude.

A worker's SendMessage needs a running session to arrive at (workers-decision-1). A worker main
dispatched in this run had main running already, since main dispatched it. One that came back after
a restart has not, so a page whose main dispatched a worker that came back starts its session at
open (`chat-start.ts`). That is the dispatcher's page, which is another page than the worker's when
the pane was claimed with `--project`: the worker SendMessages the main that dispatched it.
The saved layout keeps the dispatcher's path with the worker's mark, since nothing else that
survives a restart knows it.

A started session is not stopped when idle. It may have background tasks or a worker still to
report, and nothing here knows when both are over. Launch is what cost the memory; a session you
opened stays until the project closes.

The app keeps the conversation's id per project in its records (records-decision-5),
never in `.dashboard/`, since a conversation is personal and the board is tracked. The id is the one
each turn's `init` message reports, not one the app picks: `/clear` moves the session to a new
conversation with a new id, and only `init` says which. The next launch reads it back
(chat-decision-25) and resumes it on the next prompt. A resume of a conversation that is gone,
which the CLI says as "No conversation found" before its first `init`, forgets the id, so the prompt
after it starts fresh instead of failing the same way again. Any other failure before `init` keeps
it: a missing executable or a spawn error says nothing about the conversation, and forgetting on one
brought four pages back on an empty chat after a broken install (`resume-failure.ts`).

`@path` is passed through as typed: the CLI expands it into the file's contents the way it does in a
terminal, checked against the pinned SDK by asking for `@package.json`'s version with no tools used.

## chat-decision-2: Slash commands are the session's; the screen adds the list and four of its own

Every command typed into the box goes to the session as a prompt, and the CLI runs it the way it
does in a terminal: skills, the project's commands and its own (`/compact`, `/context`, `/clear`).
Checked against the pinned SDK by sending them through `query()`. What a terminal draws as a dialog
the session answers with "isn't available in this environment"; of those, `/resume` and `/plan` are
answered by the screen itself (chat-commands.ts) and never sent. So is `/model`: bare, the session
prints a usage line instead of Claude Code's picker, so the screen lists `supportedModels()`; with a
name the session offers, it goes through `chat:configure` like the model key, so the foot and the
saved preference follow it; a name it does not offer is refused, not saved as the next start model.
`/effort` is the screen's too: bare, the session has no picker to show here, so the screen lists
auto and low to max; a named level goes through `chat:configure` like `/model`, which sends it to
the session's flag layer with `applyFlagSettings`, so the foot and the saved preference follow it.
Until one is picked the foot says `default effort` and no row is marked, because the session then
runs at the level in the settings file, which the screen does not read. Auto is not that: it clears
the flag layer, which puts the session on the model's default over the settings level, and a restart
after it sends the same clear, since the start option cannot say null. `/diff` is the screen's too:
the SDK has no review of a session's edits, so the screen builds one from the conversation's own
Edit, Write and MultiEdit calls that worked (chat-diff.ts), not from git, so it shows what Claude
changed and nothing else in the folder. The transcript is all it reads, so a code-only `/rewind`,
which leaves the conversation alone, leaves the edits it put back on the sheet.

The list comes from `supportedCommands()`, which only a running session answers; the session is
started with the project, so the list is there by the first slash.

`/resume` lists the folder's conversations with `includeWorktrees: false`. A project's workers run
in its worktrees, and with them in the list the project's own conversations are lost among theirs. A
pick a worker pane runs is refused, answered as `{ refused }` for the status line: the drawer can
resume one of main's older conversations into a pane in the project folder, and two Claudes on one
conversation each write their own turns into it (drawer-decision-1).

Plan mode is on the edits key, after accepting, the terminal's order. The plan arrives as the ask
for `ExitPlanMode`, drawn as markdown with Claude Code's three answers. Each yes sends a `setMode`
with it, because the session leaves plan mode for `default` on a bare allow and the terminal's first
answer goes on accepting edits.

## chat-decision-3: /rewind forks the conversation and keeps the code half in the session's checkpoints

`/rewind` is the screen's own command, as `/resume` is: the session answers it with "isn't available
in this environment". Every session starts with `enableFileCheckpointing`, so restoring code is
`rewindFiles` with the picked prompt's id, the one its transcript gives it. A dry run first gives
the count the notice prints; the real rewind reports only links it would not follow. Checked against
the pinned SDK: a file written by the second prompt went back to the first prompt's text, and the
same call worked on a resumed session before any prompt was sent.

Restoring the conversation closes the session and starts one with `resume`, `resumeSessionAt` set to
the message before the prompt, and `forkSession`, so the old conversation stays whole in `/resume`.
The fork names its new conversation only in the next turn's `init`, so until then main reads the
remembered one cut at that message; any change of conversation drops the cut, but `/branch` keeps
it: the copy is forked with `upToMessageId` at the cut, so it holds only what the rewind left. While
the cut waits, `/resume` marks no conversation as current, so picking the one just cut goes through
`chat:resume` and puts it back whole. Before the first prompt there is nothing to resume, and it is
a new conversation.

Claude Code also summarizes from or up to a prompt; that is left out. Esc Esc is left out too:
Escape is the interrupt key, and a double press would need a timing rule beside it.

## chat-decision-4: The @ list is git's files, not the SDK's file suggestions

The SDK has a `file_suggestions` request, but only as an internal type: the `Query` has no method to
send it. So the screen lists the files itself, from main, with
`git ls-files -z --cached --others --exclude-standard`, less `git ls-files -z --deleted`, and
ranks them with quick open's rankFiles (src/renderer/app/file-match.ts). Folders are not offered. A
folder that is not a repository lists nothing rather than walking node_modules.

## chat-decision-5: The task strip's background key is Alt+B, and an ended pick is refused

The terminal backgrounds tasks with Ctrl+B, but Ctrl+B is the board's mode key here, and a mode key
passes through to the pane only in its own mode (keys-rule-1). So the strip's keys are Alt+T to
pick, Alt+X to stop and Alt+B to background.

A key pressed for a picked task whose row has since left the strip is refused with a notice, not
turned into "every task" for Alt+B or "nothing" for Alt+X. The press meant that one task; falling
back would background agents nobody picked. The pick lets go once the strip is empty, so the refusal
only lasts while other tasks still run, which a background command can stretch across turns.

## chat-decision-6: /mcp is the screen's own, on the session's MCP calls

Sent as a prompt, `/mcp` gets back a count ("2 MCP server(s): 1 connected, 1 connecting, …") and a
pointer to the terminal, so the screen answers it itself, as it does `/resume`. The list is
`mcpServerStatus()`; Reconnect is `reconnectMcpServer`, Disable and Enable are `toggleMcpServer`.
Checked against the pinned SDK: a connected server went to `disabled` and back to `connected`, and a
name the session does not have throws "Server not found". A failure is printed as the error line.

It is not refused under a running turn, as `/resume` and `/rewind` are: neither call touches the
conversation. Claude Code's dialog also lists each server's tools and signs in to one that needs it;
the sheet shows the tool count and the status only.

## chat-decision-7: A message sent while Claude is busy waits in the session's own queue

Main stamps every prompt with a uuid. The CLI queues one that arrives mid-turn itself and reports it
by that uuid in `command_lifecycle` messages: `queued`, then `started` and `completed`, or
`cancelled`. The screen draws a prompt sent while busy grey under the conversation and moves it into
the conversation on any state past `queued`, since one folded into the running turn may report
`completed` without a `started`. Up in the empty box withdraws the last one through
`cancelAsyncMessage`, which answers false once the session has taken it. A `/clear` the session runs
itself clears the screen but keeps the grey prompts, since the process holding them goes on; a reset
from the screen (a new conversation, `/resume`, a rewind) stops the session and drops them.

Neither the message type nor the method is in the pinned SDK's types (0.3.316, still true of
0.3.332); both were checked against it by sending two prompts into a running turn and cancelling
the second: it was reported `cancelled` and never ran, the first ran after the turn. A screen that
opens while a prompt waits does not see it: the queue lives in the session, and the
screen reads only the transcript.

## chat-decision-8: /btw is the session's own side question, through a call the SDK does not declare

`/btw` is the screen's own command: sent as a prompt it would join the conversation, which is what
it must not do. The pinned SDK has `askSideQuestion` on every query, the control request Claude
Code's /btw makes, but leaves it out of `sdk.d.ts`, so main reaches it through a cast. Checked
against the pinned SDK: asked while a Bash call was running, it answered from that turn's prompt in
under a second, and `getSessionMessages` afterwards held nothing of it. A release that drops the
call fails the ask with an error on the screen and nothing else.

The card's other way, a second `query()` resuming the conversation with `forkSession` and no tools,
is left out: it starts a second process for every question, where the call asks the one running.

## chat-decision-9: The stash key is Alt+S, and Up walks the stash

Claude Code stashes the box with Ctrl+S, but Ctrl+S opens the project picker here, before any
screen sees it. So the stash key is Alt+S, beside the other Claude screen keys.

The stash is a list Up walks rather than a slot a second press restores: Up from the box reaches
the newest stashed draft first, then the older ones, then the prompts sent. The last 10 are kept,
for as long as the app runs, across new conversations; a draft leaves the stash when it is sent.
Images attached to the box are not stashed, and stay attached.

## chat-decision-10: The context popup reads the measure the meter already has, and sits above the meter

The breakdown comes from the same `getContextUsage({ detail: 'summary' })` answer the status line's
meter reads after each turn, so opening the popup asks main for nothing: it shows the last measure
and says when it was taken. `/context` is the screen's own command and never reaches the session,
which would answer it as text in the conversation.

A row is classified on the SDK's `kind` and coloured by its `id`, never by its English name. A
`deferred` row, and an MCP tool with `isLoaded: false`, is a tool schema that is not in the window,
so it is left out rather than shown apart: the popup answers what fills the window. The SDK's
`color` is a key of Claude Code's terminal theme, not a colour a page can paint, so each id takes
one of the app's theme colours instead.

The popup is drawn above what opened it, lined up with whichever of its edges faces the middle of
the window (`popup-placement.ts`). The context meter sits on the right of the foot, so its popup
grows leftwards; the workers popup, opened from the count on the left, grows rightwards from the
same code, so the two never cover each other's anchor. One wider than the room on its side slides
back towards the middle until it fits.

## chat-decision-11: A streaming reply is cut at a paragraph break, and drawn whole when it cannot be

The streaming block draws the text before its last cut once, as it settles, and redraws only what
follows each frame (`chat-live-view.ts`). A cut (`chat-live-cut.ts`) is the start of a line after a
blank line, outside a code fence, that cannot carry on the block above it: not indented, not a list
item, not a quote. Markdown drawn in two pieces there is the same HTML as drawn whole, which the
test checks for every prefix of a reply holding a table, fences, a loose list and a link across a
line break.

A reply holding a link definition (`[name]: url`, also in a list item or a quote), an HTML comment,
or a `<pre>`, `<script>`, `<style>` or `<textarea>` line is drawn whole every frame, as before: a
definition applies to links anywhere in the text, and those HTML blocks run on past a blank line.
Other HTML lines end at one, so they still cut. A fence opened in a list item or a quote, or a
fenced line less indented than its opener, is drawn whole too: the scanner follows top-level fences
only, and the container can end a fence where it would run on. Telling the refused cases apart from
a safe cut costs more code than they are worth; Claude rarely writes any of these. The finished
reply is an entry and is always drawn whole.

What is still redrawn every frame: an open code fence, highlighted whole each frame until it closes,
and a list still growing, since a blank line between items cannot be cut.

## chat-decision-12: Warm or cold is worked out from each reply's usage, with no call of its own

Checked against Anthropic's prompt caching page
(https://platform.claude.com/docs/en/build-with-claude/prompt-caching) on 2026-11-02:

- "By default, the cache has a 5-minute lifetime. The cache is refreshed for no additional cost each
  time the cached content is used."
- "If you find that 5 minutes is too short, Anthropic also offers a 1-hour cache duration", asked
  for with `"ttl": "1h"` in `cache_control`.
- "The lifetime is measured from the start of the request that writes or reads the cache entry, not
  from the end of its response."
- The usage block's `cache_creation` object carries `ephemeral_5m_input_tokens` and
  `ephemeral_1h_input_tokens`, and "`cache_read_input_tokens`: Number of tokens retrieved from the
  cache for this request".

So `cache-warmth.ts` takes, from each of a conversation's own replies, the last one that wrote or
read the cache. Its tier is the one the session last wrote: 1h if any of a write went to the
hour-long cache, else 5m; a read keeps the tier, and with no write seen it guesses 5m, the shorter.
The cache is warm until that reply's time plus the tier. The Claude screen reads the SDK's assistant
messages (`chat-transcript.ts`); a worker pane's comes from its transcript lines, which the usage
sweep already reads (`usage-store.ts`). A subagent's replies are left out of both: it runs its own
cache.

What it gets wrong, on purpose: the time is when the reply was written, not when its request
started, so a long reply reads up to its own length too warm. A request that mixed tiers counts as
1h, though its 5m part goes cold first. An SDK message with no `timestamp` (an older Claude Code) is
not counted, rather than stamped with when it arrived. The pill redraws once a minute, once a second
in the last minute. A tick that finds the screen off view redraws nothing and sets no further timer;
showing the screen again wakes the clock and redraws it. The workers popup reads the time when its
rows are drawn and does not count down while open.

## chat-decision-13: The working line counts tool input, then takes each message's real output tokens

Checked against Anthropic's streaming page
(https://platform.claude.com/docs/en/build-with-claude/streaming) on 2026-11-05:

- "One or more `message_delta` events, indicating top-level changes to the final `Message` object."
- "The token counts shown in the `usage` field of the `message_delta` event are *cumulative*."
- A tool call's input streams as `content_block_delta` events of type `input_json_delta`, each with
  a `partial_json` piece.

So `chat-transcript.ts` counts `input_json_delta` characters with text and thinking while a message
streams, four characters to a token, and when that message's `message_delta` carries
`usage.output_tokens` it drops the estimate for that number (`turnTokens`). A message may send more
than one, each cumulative, so a later one replaces the earlier; the last joins the turn's total when
the next message's first block starts. Main relays both events (`relayed` in
`chat-preferences.ts`); before, it kept tool input back and the count
left it out, so a turn whose Write held a 40-line poem read `↓ 1 tokens` where Claude Code said 735.

What it gets wrong, on purpose: the assistant message's own usage is not read, only the stream's, so
a message that ends without a `message_delta` (an interrupted one) keeps its estimate. What
subagents wrote is chat-decision-15.

## chat-decision-14: The context popup opens a level per row, and weighs a turn by what it added

Enter on a row of the context popup opens a list a level down, in the same popup over the meter;
Escape goes back a level and closes the top one, and a click beside it closes every level at once.
What a row opens is decided in `chat-context-levels.ts` on the row's stable key (a category's `id`,
a file's path, a tool's server), never on its English name, and a row that would open an empty list,
the skills row from a CLI that names none, opens nothing.

A memory file opens in the drawer's doc viewer. Memory files live outside the roots `files:read`
takes (`~/.claude/CLAUDE.md`, a project's own `CLAUDE.md`, an auto-memory folder), so main keeps the
paths the latest measure of each project's session named (`measured-memory.ts`) and `files:read`
reads exactly those as well, as text with no images: only the file was named, not its folder. A
widening to the folders would let the channel read any markdown beside them. drawer-decision-8
replaced this: the viewer reads any file, so the list is gone.

The messages row lists the largest turns from the usage each of Claude's messages carries, which the
transcript already folds in (`Transcript.readings`), so it asks main for nothing. A turn weighs what
it added to the window: the last total its messages read and wrote, less the previous turn's last
total. After a compaction the window shrank, so that turn is counted from what its own first message
read instead. The first turn's weight therefore leaves out the system prompt and tools, which its
first message already read. A live message's usage carries the output only partly until the stream
ends, so the running turn reads a little low until the next measure.

## chat-decision-15: Agents are a list behind a key, their tokens are Claude Code's figure, and the working line estimates theirs

Checked against Claude Code 2.1.318 on 2026-11-05, one Agent call that lists `/etc/X11` and reads
`/etc/hostname`, run both in the terminal and as
`claude -p --output-format stream-json --verbose --include-partial-messages`:

- The terminal's agent row read `40.3k tokens` going to `45.8k`: the `total_tokens` that
  `task_progress` and `task_notification` carry, which is the agent's last request's whole context
  plus its output (2 + 4,662 + 28,295 + 116 = 33,075 in the stream-json run). So the Agent call's
  line and the strip show that number, not output alone. The call's result ends with
  `<usage>subagent_tokens: 33075 tool_uses: 3 duration_ms: 5329</usage>`, which is where a
  conversation read back from disk gets it (`resultUsage` in `chat-agents.ts`).
- The SDK sends no `stream_event` for a subagent at all, and each subagent message's
  `usage.output_tokens` is its count when it started (7, 7, 24 where the agent's real output was
  hundreds). The only true figure is the result's `modelUsage`, after the turn. So the working line
  adds what each subagent message wrote, text, thinking and tool input, four characters a token, the
  same estimate the main thread gets while it streams. In that run it adds 64 tokens for the
  subagent's 424 real output tokens (835 for the session less the main thread's 411): its thinking
  never reaches the SDK, so the estimate runs low.
- The terminal 2.1.318 backgrounded the agent on its own and its spinner said "Waiting for 1
  background agent" rather than counting it; there is no terminal figure for a foreground agent's
  share of the working line to match.

The list of agents is a search sheet behind the agents key rather than keys that walk the strip in
place: the strip is a status line over the box that the box's own arrows (history, the queue)
already use, and a sheet is how every other list on this screen is walked. The conversation opens
over the screen rather than replacing it, so Escape lands back on the list and the main conversation
keeps its place. Only an agent has a conversation to open; a workflow opens its panel of phases
instead, whose Escape lands back on the list the same way (chat-decision-16), and a background
command says so. Each kept conversation holds its tools' output, up to 20,000 characters a result,
so only the last 20 agents started keep one: a manager session running agents all day would
otherwise hold megabytes of output for conversations nobody opens. A running agent's is never the
one dropped: dropping it would start it again from its next message, with nothing saying its
beginning was cut. A finished agent past that says so when picked.

## chat-decision-16: A workflow's progress is read from a field the SDK's types leave out, and it can be stopped, not paused

The strip's bar and the workflow panel read `workflow_progress`, a list the session sends on each
task_progress about a workflow. The Agent SDK's types (0.3.316) leave it out; the CLI bundled with
that SDK sends it. Checked in that CLI's bundle:

- It keeps one slot per `${type}:${index}` and swaps each `workflow_agent` or `workflow_phase`
  update into its slot, then sends the whole deduplicated list. An agent's queued and running states
  are never two entries, so its one entry is its latest state.
- `background_tasks_changed` and `task_started` both carry a workflow's `task_type` as
  `local_workflow`; `workflow_name` is only set on such a task.

There is no pause: the SDK offers `stopTask` and nothing that pauses a task, so the panel's last row
stops the workflow. That row is never the default selection: opened before any phase has arrived, it
is the only row, and the first phase takes the selection once it does. The panel holds its selection
by each phase's index from the stream, not its title, since a script may name two phases alike.

## chat-decision-17: A shell or Monitor task's output is read with get_task_output, not from its file

Opening a background shell command or a Monitor in the agents list, or from its strip row, shows the
end of its output (`taskOpening` and `taskOutputShown` in `chat-agents.ts`). It is read through the
SDK's `get_task_output` control request (`chat-task:output` in `chat-channels.ts`), asked again each
second while the viewer is open and the task runs, and once more after it ends. Checked against the
Agent SDK 0.3.316 and the CLI bundled with it on 2026-11-09:

- The task events name the output file only on `task_notification`, when the task has ended. A
  running task's events carry no path, so reading the file would mean guessing where the CLI writes
  it, and a running command is the case the viewer is for.
- `get_task_output` answers for a shell or Monitor task, running or ended, with the last 8 KiB the
  command wrote, the tail the terminal's `/tasks` detail view reads; an ended task whose file is
  gone reads as empty, which the viewer says in one sentence naming the task. The SDK's `Query` has
  `getTaskOutput` but its types leave it out, so main checks it is there before calling it.
- Only the end is shown, with a first line saying the start was cut and how much the command wrote
  in all, from the answer's `total_bytes`. A longer read is a file the CLI does not name while the
  task runs.

Only a task whose `task_type` is `local_bash` or `monitor_mcp` opens this way (`output` on
`ChatTask`). The CLI refuses `get_task_output` for any other kind, an MCP call or a remote agent,
and that refusal would reach the view as a thrown error, so `taskOpening` refuses those first with a
sentence naming the task. Whether to ask again after a read is `followAfter`'s, and whether the task
runs is asked before each read (`readTaskOutput`), so the read after it ends holds what it printed
as it exited.

The ended task's file is read once, in main, when its `task_notification` names it, for the last
line a finished shell command's row in the agents list shows (`withLastLine` in
`task-output-tail.ts`). That is the case the first point allows: the path is named and the task has
ended. The viewer still reads through `get_task_output`.

## chat-decision-18: A main idle past 150k tokens is compacted by the app, warm at 50 minutes or cold before a notice

**A page's main whose last reply's context is over `main.idleCompactionTokens` (150000) is sent
`/compact` with instructions by the app: at 50 minutes idle while its hour-long cache is still warm,
or, once the cache has gone cold, ahead of the next notice the app tells it**
(`src/main/chat/idle-compaction.ts`, the `session.compact` action in
`src/main/actions/session/compact.ts`, main's minute timer and `delivering` in `core.ts`). A line on
the screen says the app compacted it and why. Measured over a week (research card 38caaea8, verified
2026-12-07): cache misses were 5.6% of the week's tokens, 3.2% of it a main woken after more than an
hour idle and rewriting its whole context; the saving is about $104 a week, 3.4% of it, $86 of that
from the warm rule.

- **Claude Code's own idle compaction skips mains.** It compacts above max(100k,
  `CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS` ?? 200k) at 90% of the cache's hour, but its timer answers
  unattended unless the session is interactive or its entrypoint a desktop one, and a main logs
  `sdk-ts`: none of the week's 17 compactions was idle-triggered, though 13 hour-idle wakes were
  over 200k. Setting `CLAUDE_CODE_ENTRYPOINT` to a desktop value was left out: other code branches
  on it.
- **Warm**: the last reply wrote the 1h cache, 50 minutes have passed since it was last used, and
  main is neither mid-turn nor waiting on a question. A compaction then costs about $0.16 on a 433k
  context; the next reply writes 36k to 66k in place of the whole context.
- **Cold**: the app closed or the machine asleep at the 50-minute mark. The notice about to be told
  is queued behind the compaction, $1.52 against $2.81 to rewrite a 351k context after 1.8 hours.
  Each main's context is saved at the end of its turn (in the app's records) and
  read when its project opens, so a cache that went cold while the app was closed counts too. A
  main that is busy is left alone here too: its own turn rewrites the cache before the notice
  runs. A compaction counts as nothing cached until the next reply, and a `/clear` as no context,
  so neither is compacted again on the old reply's clock.
  A prompt the person types to a cold main is not held behind a compaction: only the app's notices
  are. Reading the saved conversation back at open was dropped: it parses the whole file, 124 MB
  for the largest here, at every launch.
- **The instructions** keep verbatim the person's standing instructions, the decisions still open
  with them, and the state of every worker, queue entry and pull request in flight, and tell main to
  call `pane status` before acting on a report. Honoured when sent to a session: a code word asked
  to be kept verbatim survived (3,889 tokens to 1,229 in the verifier's run).
- **What it costs**: the conversation becomes an 18k to 29k summary, and what the person told main
  mid-conversation survives only if the summary keeps it. A main waiting on workers then acts on
  their reports with only the summary of why it dispatched them. About 22 more compactions a week;
  each takes 36 to 94 seconds, and a notice arriving then queues behind it.
- **Mains only**, and `0` turns it off. Workers keep `idleCompaction: false` (workers-decision-12);
  no keep-warm pings, and no `/compact` typed into a terminal pane.

## chat-decision-19: Information-only notices ride along with the next message that wakes main

**A notice that only says something began or waits, a review started, a review held on an agent at
work or paused, a queued start started, is marked information only where it is built
(`informationOnly` in `src/main/messages/notice.ts`) and never typed into main by itself: it is
held, and goes in one block before the next notice that wakes main, or the next message you type.**
Measured over 7 days of session logs (2026-12-08): about 18% of all usage was mains answering app
notices, each wake re-reading a 200k+ context for a one-line acknowledgement; one main took 5 empty
turns in 12 seconds on review-started notices.

- **Marked where built, not matched on text.** `reviewStartedNotice`, `reviewHeldNotice` and the
  queue's `started` line return an `InformationOnly`; every other notice is plain text and wakes
  main.
- **A hold that does not end by itself wakes main.** A missing `/pr-loop` or a failed swap asks main
  to act; a hold on a working agent passes on its own.
- **Held while main is busy too.** A notice queued behind a turn still costs a turn of its own once
  that one ends.
- **Never in front of a slash command**, which must stay the message's first text: they wait for the
  next message.
- **Put back when withdrawn.** Any message that carried them, withdrawn by Up or by a worker's
  report read before its notice, holds them again. A closed project drops them.
- **They can wait indefinitely.** Nothing wakes main for them alone: a start nobody follows up is
  read with whatever comes next.
- **Out of scope:** Claude Code's own background-Bash task notifications (a `pr land` verdict) are
  the harness's.

## chat-decision-20: A part meant for pasting is a paste block, copied from the markdown it wrote

**Claude writes text meant for pasting elsewhere as a fenced block tagged `paste <label>` (```paste
Summary), one per destination field. The chat draws each as a box headed by its label, its content
drawn as markdown, with two buttons beside the label: Copy as rich text, MD as markdown. Alt+Shift+C
and Alt+Shift+M press them on the selected message's paste boxes, the next box on each press. Both
copy from the block's own text, never the drawn page (`src/renderer/chat/chat-paste-copy.ts`).**
Main is asked for ticket bodies and QA guides, and selecting one by hand missed lines or grabbed
the notices around it.

- **Per part, not per message.** A ticket reply holds a Summary, a Description and the talk around
  them; Jira takes each in its own field, so a copy of the whole message still had to be cut up by
  hand. The first version copied whole messages from their corner; that was replaced the same day.
- **The agent marks the parts.** Every session the app starts, main's and every worker's, is told to
  write them (`PASTE_BLOCKS_RULE`, `src/shared/chat/chat-paste.ts`). Guessing parts from headings
  would split a QA guide whose steps carry their own headings.
- **A fence, not a new syntax.** A paste block reads as a plain code block wherever the screen is
  not drawing it (a terminal, a pull request), and the markdown parser already finds it.
- **From the markdown, not the DOM.** The drawn page carries the screen's pane links and copy
  buttons, which would ride along into Jira.
- **Rich text is HTML with the markdown as the plain-text fallback**, so a field that takes no HTML
  still gets readable text.
- **Buttons always shown.** A paste box exists to be copied; hiding its buttons until hover saves
  nothing.
- **A /btw answer gets the buttons too.** Main's session answers /btw and is told to write paste
  blocks, so the sheet draws its boxes with both buttons (`chat-btw-view.ts`). The paste keys are
  the screen's and not heard in the sheet; Tab reaches the buttons and Space presses one.

## chat-decision-21: Right-to-left text is drawn by its first letter, and an rtl fence is a paste box

**Every paragraph, heading, list, quote and table Claude writes carries `dir="auto"`, so one whose
first strong letter is Persian, Arabic or Hebrew is laid out right to left with no fence. A fenced
block tagged `rtl <label>` is a paste box (chat-decision-20) whose top-level blocks carry
`dir="rtl"`, in a Persian face a size up, and whose rich copy names `dir="rtl"` on each top-level
block (`src/renderer/chat/chat-markdown.ts`, `chat-direction.css`).** Persian text was laid out left
to right: a full stop landed on the right, and a Latin word or number inside a sentence scrambled
the order around it.

- **Auto first, the fence for what auto gets wrong.** `dir="auto"` reads the first strong letter, so
  "Docker روی سرور نصب شد." lays out left to right; inside an rtl box the same line reads right to
  left. The fence also carries the direction into what is pasted.
- **One kind with an option, not a second kind.** An rtl box is a paste box: the same buttons, keys
  and /btw sheet, and the agent rule gains one sentence. `paste <label> rtl` was not taken: the
  label is free text, and the tag says more in less.
- **`dir`, not `unicode-bidi: plaintext`.** Plaintext lays each line out by its own first letter,
  which turns that Persian sentence opening on "Docker" left to right in the very box written to
  stop it. A code block in the box stays left to right. The app lays every element out by its own
  first letter (`src/renderer/app/index.css`), so inside an rtl box that is turned off for
  `isolate`, and outside one `dir="auto"` is the exception to that file's "the alignment stays
  put": a Persian paragraph is aligned right.
- **On the outermost block, not what it holds.** `dir="auto"` skips a child naming its own
  direction, so a list whose items, or a loose list's paragraphs, each did had no letter left to go
  by: laid out left to right, every bullet past the right edge. Each top-level block is rendered on
  its own and only its opening tag is directed. A Persian block is pushed to the right edge of the
  entry, which stays left to right, so it lines up with the list under it.
- **Every screen at once.** The direction is added where markdown becomes HTML, so main's chat,
  workers' screens, a /btw answer, a streaming reply and the docs viewer all get it.

## chat-decision-22: Stopping a task asks first; a shell command stops at once

**The stop key on a picked task panel row, a click on a running row's stop mark (✕), and the Stop
the workflow row all go through `stopTask` (`src/renderer/chat/chat-task-commands.ts`), which stops
a shell command or a Monitor at once and asks before stopping any other task, as `stopTarget` in
`src/shared/chat/chat-tasks.ts` decides.** A background shell command ran on the panel with no way
to stop it in sight: the stop key was there, but nothing on the row said so.

- **What it does is the session's own stop.** The app sends the SDK's `stop_task`, which ends that
  task only. The session hears of it as a task notification, which Claude Code words as stopped by
  the user or by the app connected to it, so no message of the app's own follows.
- **Every task asks but a shell command or a Monitor.** An agent stopped loses
  what it has not reported, and a workflow every agent still running in it, so a stray click on the
  mark would throw away minutes of work. A shell command or a Monitor is started again as it was,
  and a question in front of each would only slow down stopping a server. Those two are the only
  kinds stopped at once: a remote workflow (`remote_agent`) carries neither an agent nor a workflow
  mark, and neither does a kind the SDK adds later, so both ask. The workflow panel's row asks too,
  so the one stop has one rule.
- **A mark on the row, not a row of its own.** conventions-rule-1 puts a new choice in a list the
  arrows walk. Stopping is not a new choice: it is the stop key on the picked row, and the mark is
  its click, as a click on the row is Enter. Enter keeps opening the task. The mark's tooltip names
  the key as the settings bind it.
- **✕, not ■.** ■ already marks a stopped row at its start; the mark at a running row's end is the
  action. An ended row keeps it unseen, so the clocks stay in one column.
- **The question can outlive the task.** One that ends while it is up is not stopped once the
  answer is yes: the panel says it ended before it was stopped, rather than an error from the
  session, in words that fit a click and the workflow panel as well as the key.
- **A click gives the keyboard back to the box**; the key leaves it where it was, unless the panel
  hid while the question was up, when it goes to the box.

## chat-decision-23: The summary view is the default, a lens over the drawn log, switched per screen

**The Claude screen opens on a summary view: each turn is what opened it, one worked row folding
its work (`worked 6m12s · 23 tools`), and main's last message in full. The view key (Alt+V)
switches to the full transcript; only that choice is written, per screen, to the renderer's
storage.** The user reads the main screen for status and outcomes, not for each tool call, and
decided on 2026-12-22 that the summary is the default.

- **Detail is folded, never removed.** Claude Code made its condensed view the default and its
  users objected when actions went missing from sight
  (https://github.com/anthropics/claude-code/issues/14511). Every entry is still drawn; the
  worked row unfolds in place with the unfold key or a click, and the full view is one key away.
- **Switching keeps the place.** The selected message, or the one at the top of the log, stays
  at the same height on screen; one that folds away hands the selection to its worked row, and a
  worked row hands it to its turn's first entry going the other way.
- **A lens, not a second drawing.** The rows are the drawn entries, marked folded or not, with a
  worked row placed before each turn's first piece of work (`chat-summary-view.ts`). Redrawing
  the log a second way would double what a long conversation costs and lose the open folds and
  the selection on every switch.
- **Counted, not summarised by a model.** Qwen Code and Claude Code label a batch of tool calls
  with a model-written line; here the row counts what ran, which costs no tokens and cannot be
  wrong about what happened.
- **What waits on you is never folded.** A question or permission is the ask box over the prompt,
  outside the log, so the summary cannot hide it; main's last message, where a Decision is
  written, is always drawn in full, and so are the notices a turn ends on, or a turn cut off by
  a limit would read as finished.
- **Per screen, by project and place.** Main and each worker screen keep their own choice, keyed
  by the project's path and the pane's number, so a worker's screen in full view leaves main on
  its summary. A screen never switched has nothing stored and opens on the summary.

## chat-decision-24: The plan's limits stand once, on the status bar

Every Claude screen's foot drew the five-hour and seven-day meters, the same figures in each, and in
a narrow pane they pushed the foot onto a second row. They are the account's, so the status bar has
them once: the newest reading any screen took (`plan-usage.ts`), with the refresh button after them,
which measures the Claude screen with the keyboard, else main, else any Claude screen on the page,
and says so when another agent has them all. Going to another host forgets the reading: its account
is another, and its clock can be behind the one that stamped the last. A reading with no limits, an
API key's or a failed call's, says nothing of the account and changes nothing there. The bar
outlives the session it was read from, so a window past its reset is left out rather than shown
full.

The usage key's popup reads that same newest reading, not the screen's own last one, or it would
contradict the meters it opens over.

Another agent's limits stay in its own foot: they are another account's. The cache's warmth and the
version went to the context meter's tooltip and its popup's heading, which the context key opens, so
neither needs the mouse.

## chat-decision-25: A conversation is read when it is looked at, from its end, a page at a time

Every open project's conversation was read whole at launch. With eight long ones main held about
700 MB until its memory was next collected, for screens nobody had looked at.

- **The Agent SDK still says which lines are the conversation.** `getSessionMessages` has a `limit`,
  but reads the file first and cuts after. So `conversation-pages.ts` hands it a stretch of the file
  through its `sessionStore` option, and it follows the chain of messages in that. Following it here
  would be a second copy of rules that change with Claude Code: compactions, branches, parallel tool
  calls. `sessionStore` is marked alpha: if a new SDK drops it, `conversation-pages.test.ts` fails.
- **A page starts where no tool call is parted from its result**: at a prompt, or at the first piece
  of an answer. A stretch with no such place is read again twice as long.
- **The pages end at the last compaction**, as a whole read does. The SDK is asked for the system
  lines too, so the compaction itself is first in the chain. The first message after it does not
  say: when a compaction kept the start of a conversation, that is an old message, and following its
  parent brought back all that was summarized.
- **/export and /diff stop when a part could not be read**: a file missing its start looks whole.
  After a failed read only scrolling up or Up asks again, not a paint, which comes every second of a
  turn.
- **The screen being on the window starts the read**, not `shown()`: a worker's screen is told it is
  shown as it is built, on a page that may be behind another.
- **A turn on a screen not read yet reads it first.** Its events wait for the read, then go after
  what it found. Drawn at once they would stand alone, and the conversation before them would be
  left out. What a session says as it starts reads nothing, or every worker started at launch would.
- **A conversation a /rewind left cut is read whole**: the cut can be anywhere in it, and it lasts
  only until the next prompt.

## chat-decision-26: A mermaid block is drawn as a diagram with Pele

A finished message's `mermaid` block is shown as its diagram, in every place the chat draws an
agent's finished markdown (`markdownInto` in `chat-entries.ts`). The person chose Pele on
2026-12-31; the requirements are in `diagrams-spec.md`, the measurements on card
`164202cf-ba40-4734-a7ca-66d2b6381d34`.

- **Pele over Mermaid 13.** Its text stays bigger in a narrow chat (8.4 px against 5.2 px for one
  diagram at 680 px wide) and it is a third of the size. It is a second implementation: it follows
  Mermaid 12.1, so newer syntax can fail, and GitHub draws the same text differently. Only
  `chat-diagram.ts` knows it, so Mermaid 13, which reads the same text, can take its place.
- **Nothing in it runs, loads or links.** Links and images are off whatever the text asks for, and
  the window's Content-Security-Policy stands behind that unchanged. `chat-diagram.test.ts` holds
  it with a hostile diagram of each kind.
- **The code stays in the page, hidden.** The copy button and the copy key copy it, and it is what
  you see, with the reason under it, when the text has a mistake or the library did not load.
- **A path or a pane address in a diagram is not a link.** The browser draws no HTML inside an SVG
  label, so a box named `src/cart.ts` would come out empty.
- **Opened large, a tall one is not shrunk to the window**, unlike an image: a chain of 15 boxes is
  about 1400 px tall and its text would be too small to read, so it scrolls.
- **Loaded with the first diagram**, as a page's chart is, so a window without one never reads it.
- **Agents are told, as advice** (`DIAGRAM_RULE`, `src/main/chat/diagram-rule.ts`): every one whose
  conversation is drawn as a chat, and no Claude worker in a terminal, which shows the code. A
  diagram larger than the advice, or with colours, is still drawn.
- **Elsewhere it stays code**: a message still being written, a paste box, whose text is meant for
  somewhere else, the /btw sheet, board cards, the Files view and the manager's pages.
