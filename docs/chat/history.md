# Chat: history

One line per merged change: date and why.

- 2026-10-29 #83 — An Agent SDK session drawn as HTML (chat-decision-1)
- 2026-10-29 #86 — Fix what it got wrong; slash commands, plan mode and /resume (chat-decision-2)
- 2026-10-30 #87 — Model picker, full status line, dropped and viewable images
- 2026-10-30 #90 — Working line, flowing text, cleaner foot, any file dropped
- 2026-10-30 #94 — Draw ! commands properly, keep tool names whole, copy code blocks
- 2026-10-30 #95 — Fold messages Claude Code injects into one line each
- 2026-10-30 #97 — List running agents and tidy Claude Code's own messages
- 2026-10-31 #99 — PDF attachments as a tile that opens in the built-in viewer
- 2026-11-01 #101 — Claude's suggested next prompt in the empty box, Tab accepts it
- 2026-11-01 #102 — Fold long messages you send to their first lines
- 2026-11-01 #104 — Show Claude's thinking as a folded line
- 2026-11-01 #105 — /effort, the effort level in the foot, and ultrathink shown while its turn runs
- 2026-11-01 #106 — Rewind to an earlier prompt: code, conversation or both (chat-decision-3)
- 2026-11-01 #103 — @ file autocomplete in the box
- 2026-11-01 #108 — Ctrl+R searches the prompts of the project's recent conversations
- 2026-11-01 #109 — Stop or background a running task from the strip (chat-decision-5)
- 2026-11-01 #107 — Unfold an Agent call to see the subagent's own steps
- 2026-11-01 #110 — Real line diffs for edits, far-apart changes shown apart
- 2026-11-01 #115 — Time and model above each message
- 2026-11-01 #112 — /branch carries on in a copy of the conversation, keeping the original
- 2026-11-01 #111 — /diff reviews every file Claude changed in the conversation
- 2026-11-01 #120 — API retry and rate-limit notices in the thread
- 2026-11-01 #117 — /mcp lists the session's MCP servers and reconnects, disables or enables one
  (chat-decision-6)
- 2026-11-01 #122 — /rename names the conversation; /resume lists it by that name
- 2026-11-01 #114 — Queue a message sent while Claude is busy, grey until taken, Up withdraws it
  (chat-decision-7)
- 2026-11-01 #113 — Ctrl+G edits the prompt in the project's nvim
- 2026-11-01 #118 — /btw: a side question answered beside the turn, kept out of history
  (chat-decision-8)
- 2026-11-01 #127 — Readline kill and yank keys in the box: Ctrl+W, U, K, Y and Alt+Y
- 2026-11-01 #116 — Answer an MCP server's forms and sign-in links in the ask box
- 2026-11-01 #123 — Stash the box's draft with Alt+S, Up brings it back (chat-decision-9)
- 2026-11-01 #124 — The working line names a running hook; a failed hook leaves a folded line
- 2026-11-01 #126 — TodoWrite drawn as a checklist
- 2026-11-01 #125 — /export copies the conversation to the clipboard or saves it to a file
- 2026-11-01 #121 — Fast mode toggle: /fast and Alt+F
- 2026-11-01 #128 — /copy [N] copies a whole Claude reply as markdown
- 2026-11-01 #135 — An exported file's name cuts the shared slug instead of its own copy
- 2026-11-01 #143 — The image-size notice and help blurb read the limit from IMAGE_LIMIT
- 2026-11-02 #176 — Pane links, and the foot's workers count and popup (Alt+W)
- 2026-11-05 #208 — Pane links in the screen's link colour, and Alt+G follows a selected entry's
  links
- 2026-11-05 #212 — The working line counts tool input and each message's real output tokens
- 2026-11-05 #215 — Agents key (Alt+A), each agent's conversation, and subagent tokens on the Agent
  call and the working line
- 2026-11-07 #229 — `dashboard project open` starts the project's main session and waits until it is
  reachable
- 2026-11-07 #232 — Every Claude screen takes the app's 7px scrollbar, and main's fills its column
  like a worker's
- 2026-11-08 #239 — A click on the foot's model, mode or effort opens a sheet of its choices
- 2026-11-08 #237 — A running workflow's bar on its strip row, and its phases and agents behind
  Alt+P
- 2026-11-09 #251 — Opening a background shell command or Monitor shows its output, followed live
  (chat-decision-17)
- 2026-11-09 #256 — The session's Claude runs in a systemd scope of its own, a worker screen's too
  (processes-decision-5)
- 2026-11-09 #265 — Main's session runs with `CLAUDE_CODE_EMIT_SESSION_STATE_EVENTS`, so a worker's
  stop notice can wait for main's turn to end (workers-decision-1)
- 2026-11-09 #271 — Claude screens get Claude in Chrome when Claude Code's config turns it on by
  default
- 2026-11-09 #264 — Remove any attached image from the prompt: an x on each thumbnail, Alt+D walks
  them
- 2026-11-16 #311 — A turn the session starts by itself, after a background task finishes, shows the
  working line
- 2026-11-16 — A log at its end goes to its end when its screen is shown again, so a reply that
  arrived out of sight is not left below the prompt
- 2026-11-26 — A slot's conversation is read in one place, `slot-conversation.ts`, so the session
  actions and `chat-sessions.ts` stop asking whether a slot is a page or a worker screen to find it
- 2026-11-29 — Main's session actions refuse a new conversation, /resume, /branch and /rewind
  under a running turn, read from each session's state events, which worker screens now send too:
  the refusal lived in two copies on the screen, and the key's copy would drift from the commands'
- 2026-11-29 — `chat-sessions.ts` split three ways: the pure rules to `chat-preferences.ts`, the
  screen's channels to `chat-channels.ts` behind one folder guard, so finding how a /model choice
  survives a resume no longer means paging past the SDK start and every channel
- 2026-12-01 — A launch that fails before init keeps the remembered conversation; only a resume
  Claude found no conversation for forgets it, after a broken install emptied four pages' chats
- 2026-12-01 — A job the conversation registers, and its result, are drawn as a live card rather
  than the call and a wall of text, one card per job that takes the result when it arrives: a job's
  result typed in was hard to read and looked typed by you
- 2026-12-07 — The plan meters open a usage popup listing every window the session reports (each
  model's own weekly one, Fable's included), the plan, the budget and the tokens by project: the
  foot showed two of the figures and the session's answer threw the rest away
- 2026-12-07 — A main over 150k tokens is compacted by the app after 50 idle minutes while its cache
  is warm, or ahead of the next notice once it is cold: a main woken after an hour rewrote its whole
  context, 3.2% of the week's tokens (chat-decision-18)
- 2026-12-08 — A review started or held on a working agent, and a queued start started, no longer
  wake main: they ride along with its next notice or your next message, since about 18% of a week's
  usage was mains acknowledging app notices (chat-decision-19)
- 2026-12-09 — A worker's report folds to one line, notices draw their markdown smaller and
  without italics, held notices lose their heading, and main's answers get a left line and a
  reading width: notices and reports took most of the screen and buried main's own questions
- 2026-12-09 — A part of a message meant for pasting, written as a ```paste <label> block, is a box
  with its own Copy (rich text, for Jira) and MD (markdown, for Notion and Slack) buttons, which
  Alt+Shift+C and Alt+Shift+M press; every session is told to write them: selecting a ticket body
  by hand missed lines or grabbed too much (chat-decision-20)
- 2026-12-15 — A background shell command's row leads with its Bash call's description, tagged
  `shell command`, its command line over its output; a finished one says its exit code and last
  line. A click beside a sheet opened from the strip or the agents list closes it: it reopened the
  list, which read as a second popup, and the row showed only the raw command and `local bash`
- 2026-12-19 — The strip over the box becomes a task panel: a header counting the tasks, each row
  its name (a short form of a nameless command), state and clock, an ended task shown a minute
  with its exit code, folded past four rows, and walked with the arrows once the task key enters
  it; four raw command lines pressed against the box read as a wall of shell
- 2026-12-19 — A file path in a Claude screen's message is a link to the file in the drawer's
  viewer, by click, Alt+G or Alt+O's letters: paths were named all the time and could not be opened
  from there
- 2026-12-19 — A message you sent runs the whole width of its box: held to the reading width, it
  left the box empty on its right, and a Persian one, aligned right of that width, sat mid-box
- 2026-12-20 — The @ file list ranks through quick open's rankFiles: on its own ranking it put
  page/a.ts above src/app/page.ts for `page`, where Ctrl+P put the file named page first
- 2026-12-20 — Persian, Arabic and Hebrew text reads right to left: each paragraph by its first
  letter, and a ```rtl paste box drawn and copied right to left (chat-decision-21)
- 2026-12-21 — A running task panel row ends in a stop mark a click stops it with, and stopping an
  agent or a workflow asks first: a background server ran with no way to stop it in sight
  (chat-decision-22)
- 2026-12-22 — The conversation splits into turns in a tested module, the first step of a summary
  view that is to be the screen's default: the transcript is mostly read for its outcomes. A
  worker's notice keeps the time it came, so a turn it opened has a duration
- 2026-12-22 — The Claude screen opens on a summary view, a row per turn with its work folded, and
  Alt+V switches to the full transcript, remembered per screen: the screen is mostly read for its
  outcomes, and the detail stays one key away (chat-decision-23)
- 2026-12-22 — In the summary view, worker reports and held notices that woke main together fold to
  one row with a line for each: three reports landing at once read as one event, not three rows
  before main's answer
- 2026-12-22 — `/copy` and the context popup's largest turns split turns where the summary view
  does, at a worker's report and the held notices: main's reply before a report and its reply after
  it copied as one, and weighed as one turn
- 2026-12-23 — A screen under a hidden page or view draws a streamed reply once it is back, not
  every frame: a worker answering in another project made typing in this one lag
- 2026-12-23 — The summary view ends on a live line while a job, task or turn of the agent's is
  still going, and a turn under way reads working: a worker waiting on its job read as idle
- 2026-12-23 — A turn the session starts by itself on a background task's end opens a turn of its
  own in the summary view, /copy and the context popup: the live stream sends no message for the
  notification, so the reply that ended the turn before folded into the woken turn's work
- 2026-12-23 — An unfolded turn's work sits in one box under its worked row, ending on a row that
  folds it: its thinking and tool rows read as the reply's neighbours, at the worked row's level
- 2026-12-23 — Agent SDK 0.3.357 (Claude Code 2.1.357): a Claude screen offers only the models its
  bundled CLI knows, so Opus 5.6 and Sonnet 5.6 were missing from its `/model` sheet and picker
- 2026-12-24 — Up and Down walk the prompts sent from the box's top and bottom rows as it draws
  them: a long prompt that wrapped had no newline, so Up on its third row recalled an old prompt
- 2026-12-25 — Information-only notices held for a main outlive a restart: they were in memory, so a
  quit dropped them
- 2026-12-25 — What the app gives a session comes from the `messages` table, and another session's
  message is drawn under its sender's name (messages-decision-1)
- 2026-12-25 — A question no longer takes the keyboard: it focused itself, so one that came up
  while you typed into a worker got your next Enter as its answer
- 2026-12-25 — The conversation, the box and the ask rows are pieces of their own, which an agent's
  screen holds too (agents-decision-11)
- 2026-12-25 — A diff's comments stand as chips over the box and go with the next message
  (drawer-decision-16)
- 2026-12-26 — The foot is one line and the plan's limits stand once on the status bar
  (chat-decision-24); the message box is never under two whole lines, where a short pane cut its
  placeholder in half
- 2026-12-26 — A folded worker's screen, and one scrolled out of the column, draw a streamed reply
  once they are back too: only a hidden page or view counted as out of sight, so a worker folded mid
  turn still drew its markdown while you typed in main
- 2026-12-27 — The Claude screen, its popups and its sheets in the v3 look, over the same markup,
  with the foot inside the message box and a send button for the pointer, as the approved mockup has
  them
- 2026-12-30 — A conversation is read when its screen is first looked at, from its end, and the rest
  as you go back to it: a launch read every open project's whole, and main held 700 MB
  (chat-decision-25)
- 2026-12-30 — A button beside each web link and file link on a Claude screen, and Alt+Shift+G,
  choose where that one thing opens
- 2026-12-31 — What needs you in the project stands in a strip over main's conversation: it was on
  the manager's page alone, and a decision main asked for scrolled away with its reply
- 2026-12-31 — The strip over main puts Review cards and failed jobs under To check, a red Review
  card once, and counts the workers under them: what to look at stood mixed with what waits on you
- 2026-12-31 — The strip over main folds to one line and leaves out workers' failed jobs: with five
  workers busy it took a large part of the pane for rows the person could do nothing about
- 2026-12-31 — A mermaid block in a finished message is drawn as a diagram: agents explained a
  structure in prose or in boxes made of dashes (chat-decision-26)
- 2026-12-31 — An agent's screen closed while it works is let go: the one-second clock of its live
  line, and on a Claude screen of its task strip, ran on and held its conversation until the window
  reloaded
- 2026-12-31 — A chat reads its log's size once a frame, after the browser's own layout, and a strip
  writes only what changed in a row: each streamed line had the whole window laid out again, and
  each progress message of an agent rebuilt every row, which closed the tooltip under the pointer
- 2027-01-01 — A log you scrolled up follows again when a fold, a taller window or a zoomed pane
  leaves it showing its end: the next reply landed below the view, with no scroll down to fix it
- 2027-01-01 — A click or the image key opens a diagram large, and the key steps through all of a
  message's pictures: it opened only the first, so an overview's part diagrams were out of its reach
- 2027-01-01 — Agents drawn as a chat are told that a mermaid block is drawn as a diagram, and how
  large to keep one: nothing said so, and they went on drawing boxes made of dashes
  (chat-decision-26)
- 2027-01-01 — The image and copy keys work in a subagent's conversation: they did nothing there, so
  its pictures and blocks needed the mouse. The tick of a block copied by key shows, there and on
  the screen: it was drawn on a button only the pointer made visible
- 2027-01-01 — A click on a file link in an agent's conversation puts the sheet away first: the
  file opened behind it, so nothing seemed to happen
