# What we want for v3

2026-12-23: a point-in-time study, not a rule. Card a9de8823. Its companion, card 3f4d878c, lists
what the app does today.

## In short

The board holds 26 open cards besides the two v3 research cards. Most are small or belong to the
new look. Seven wishes are large enough to shape the architecture, and five questions about them
come before any design:

1. **Does v3 need an agent other than Claude Code, and for main or only for workers?** (row 1)
2. **Does main move to the left of every view before the new look is drawn, or after?** (row 12)
3. **Are feature toggles for you, or for other people who install the app?** (row 3)
4. **When a card's pull request opens or merges while a column's workflow still holds the card, does
   the card move at once or wait?** (row 2)
5. **Must the app ever run without its window: as a server, or seen from a browser?** (row 6)

Each is spelled out under [Questions for you](#questions-for-you).

How to use this: fill in the last column of each table with **v3**, **later** or **no**. Rows are
numbered so you can answer in a message ("1 later, 2 v3"). Row 84 was added last and sits after row
43, where it belongs by theme.

What the columns mean:

- **From**: every place the wish was found. Eight characters are a card id, `#n` is an issue or pull
  request, "feedback" is an entry in `dashboard feedback list`.
- **Asked by**: *owner* only where a card, comment or decision says so. *Agent* is a worker, a study
  or a review that proposed it. *Not recorded* means the source does not say.
- **In v3/alpha**: whether a card with that milestone carries it today.

## The wishes

### Large ones

Each has half a page under [The large ones in depth](#the-large-ones-in-depth).

| # | Wish | From | Asked by | In v3/alpha | v3 / later / no |
|---|---|---|---|---|---|
| 1 | Run Codex, Gemini or another agent behind one interface, not only Claude Code | bae98679, #628 (closed unmerged, branch kept), 2150ad2b | Not recorded | yes | |
| 2 | A workflow per board column: a card that enters a column is picked up by an agent, which passes it on or sends it back | ec2a39a0 | Owner, 2026-12-10 | no | |
| 3 | Turn app features off in settings, and have the screen, the command, the agents' tools and their instructions all respect it | 4b19fc41 | Not recorded | no | |
| 4 | The new look, with Linear as the reference, across the whole app (its parts are rows 7 to 11, 13 and 15 to 17) | a8c7f3db, #744 | Owner, 2026-12-23 | yes | |
| 5 | A record of what happened: which panes ran when, what each card's outcome was, shown as a timeline | b5bdf4ea (concept C), a6f82c29 (concept C) | Agent; parked on both cards | no | |
| 6 | The app beyond its own window: a server as host, a browser as client, encrypted connections | `docs/superpowers/specs/2026-10-28-remote-host-design.md`, remote-host-decision-3, `docs/review/2026-11-01.md` | Not recorded; the spec leaves them as "later cards" | no | |

Row 12, main on the left of every view, is the seventh. It sits with the look because it changes
what the look is drawn on.

### The look and the layout

| # | Wish | From | Asked by | In v3/alpha | v3 / later / no |
|---|---|---|---|---|---|
| 7 | Shared parts to build screens from (spacing, field row, select, chip, button), behind `appearance.v3` | a8c7f3db, #744 | Owner | yes | Done, merged 2026-12-23 |
| 8 | App frame, side rail, status bar and pane headers in the new look | 8ca3c296 | Agent's split of row 4 | yes | |
| 9 | The board and its filter dialog in the new look | 949dc491 | Agent's split of row 4 | yes | |
| 10 | The card window redone on the shared parts | bdc78d58 | Owner's complaint started it | yes | |
| 11 | The Claude screen, its dialogs and popups in the new look | c4a0b18a | Agent's split of row 4 | yes | |
| 12 | Main stays on the left of every project view; the board, files, browser and others open beside it as tabs, and main can be collapsed | 3e3dadd0 | Owner, 2026-12-21 | no | |
| 13 | The settings screen in the new look, with an on/off switch | 60fa101d | Agent's split of row 4 | yes | |
| 14 | Redesign the settings screen. What bothers you about it is not written down | 20eb9edc | Owner, 2026-12-21 | no | |
| 15 | Shared dialogs, help and notices in the new look | 3e9ea465 | Agent's split of row 4 | yes | |
| 16 | The manager in the new look | 0100da78 | Agent's split of row 4 | yes | |
| 17 | Drawer, browser, notes and the nvim frame in the new look | f45ec24a | Agent's split of row 4 | yes | |
| 18 | Choose which fields every card on the board shows, from a labelled Display button | 73983fd0 | Owner, 2026-12-23 | yes | |

### The board and planning

| # | Wish | From | Asked by | In v3/alpha | v3 / later / no |
|---|---|---|---|---|---|
| 19 | A way to add, rename or remove a column. The board reads custom columns, but no key, screen or command makes one, and agents may not edit the file | ec2a39a0 takes it as given | Agent (a gap found here) | no | |
| 20 | A roadmap view with a column per release, and a release script that lists the planned cards still open | 6836b5b6, 2cabab81 | Owner asked for a roadmap; milestones were the answer. The view and the script are an agent's | no | |
| 21 | `board add` safe to run twice, so a retry does not make a second card | `vercel-board-comparison.md` | Agent | no | |
| 22 | An agent schedules its own follow-up ("look at this again tomorrow") | `vercel-board-comparison.md` | Agent | no | |
| 23 | Setting a card to the priority it already has stops marking it as just edited | 4466942c | Agent, found on #742 | no | |
| 24 | The subtask box keeps its text when you switch to another app and come back | 67ec0bff | Agent, found on #742 | no | |

### Main's screen and the manager

| # | Wish | From | Asked by | In v3/alpha | v3 / later / no |
|---|---|---|---|---|---|
| 25 | A strip pinned at the top of main's screen listing what needs you | 9017016c, b5bdf4ea, 8090f977 | Agent's design; the owner chose the summary view it belongs to, 2026-12-22 | no | |
| 26 | "To check" and "Running" rows in that strip | a8722abf, b5bdf4ea | Same | no | |
| 27 | Open a manager row's pull request with a key | 81b9483b, follow-up of #714 | Agent | no | |
| 28 | Manager pages first in the tab order | manager-decision-11, 4a0750a8 | Owner, "may want later" | no | |
| 29 | Judge what a worker's report means with a small, cheap model call instead of main reading it | 01ef2c8b | Agent, "if anything is taken from this" | no | |
| 30 | Group notices by pull request | 8090f977 | Agent; the summary view covers part of it | no | |
| 31 | Clear sessions that are gone without being asked | 07e83702; #705 left it out | Benyamin, a contributor, 2026-12-21 | no | |

### Workers, review and shipping

| # | Wish | From | Asked by | In v3/alpha | v3 / later / no |
|---|---|---|---|---|---|
| 32 | Wake a card's worker when its pull request needs it: a failed check, a comment, a conflict. Today, when CI fails after a finished review, no worker is told | 2150ad2b, feedback 1b865bd3 | Agent | no | |
| 33 | Comment on a line of a worker's diff and send the comment back as its next prompt | 2150ad2b | Agent | no | |
| 34 | More than one subscription, so work goes on when one account reaches its limit | 2150ad2b; workers-decision-25 leaves it out | Agent | no | |
| 35 | Stop the review loop when a round finds only nits | 38caaea8 (the change belongs to `/pr-loop`'s own repository) | Agent, "the person's call" | no | |
| 36 | `board review` makes a worktree from the card's branch when there is none. Today it refuses: "ship it first" | Feedback 7eba697b and several failed starts | Agent | no | |
| 37 | `pane start --from <branch>` finds a branch that is only on another remote | Feedback 7adad92a, e3fa25f1, 8986d882 | Agent | no | |
| 38 | Workers stop for each other only when they touch the same functions, not the same files | Feedback 0b771b79 | Owner agreed, 2026-12-06; `/start-task` still says "same files or area" | no | |
| 39 | `pr land` on a pull request whose base changed stops waiting for CI that never starts | Feedback c9be32c5 | Agent | no | |
| 40 | A card moves to Done when its pull request merged while the app missed it | Feedback e8590b37 | Agent | no | |
| 41 | A worktree never starts with half its packages installed | Feedback 7efd648e | Agent | no | |
| 42 | Plain shell and terminal workers: a shell comes back after a restart, and a terminal worker gets the app's tools | `docs/workers/`, command-decision-9 | Agent (recorded limits) | no | |
| 43 | Move the user's other projects to the `docs/` pattern with `/adopt-docs`. Not confirmed finished | 1dfa6aae, skills-decision-1 | Not recorded | no | |
| 84 | Correct the docs that contradict the app or each other, so agents stop acting on the wrong one | 282fb07c, from the study on card 3f4d878c (#745) | Agent | no | |

### Speed and memory

| # | Wish | From | Asked by | In v3/alpha | v3 / later / no |
|---|---|---|---|---|---|
| 44 | Lay out only the board cards on screen. Today arriving on a board freezes for 330 to 500 ms, and 1.7 to 4.1 s on the manager's; a small CSS fix is measured on the card | 8b161147 | Agent, measured | no | |
| 45 | Stop the manager re-reading every board while idle (15 MB every 20 s) | 8b161147, its follow-up | Agent, measured | no | |
| 46 | Worker screens that are folded or scrolled away stop repainting while you type | 0cade6c9, #726 | Agent | no | |
| 47 | Stop a Claude session that has been idle for long. Each holds about 100 MB when just started (chat-decision-1), and 230 to 350 MB in an app that had run for 21 hours (`rust-or-tauri-rewrite.md`; RSS, so part of it is shared) | Those two, and performance finding 3 | Agent | no | |
| 48 | Put idle browser tabs to sleep | `rust-or-tauri-rewrite.md` | Agent; browser-decision-10 says a tab is never closed for being idle | no | |
| 49 | Long conversations cost less to lay out per frame | `docs/performance/` ("Not done here") | Agent | no | |

### Keys, settings and the release

| # | Wish | From | Asked by | In v3/alpha | v3 / later / no |
|---|---|---|---|---|---|
| 50 | Alphas and betas from `main`, fixes from `2.x`, and a setting to receive early versions | f1787018, #743 in review | Owner, 2026-12-23 | yes | |
| 51 | Rebinding a Claude-screen key onto a pane's key takes the key and says so, instead of hiding the pane's | 2ec31d9e, follow-up of #722 | Agent | no | |
| 52 | The settings screen stops scrolling sideways when remote host is on | 3f811651, #740 | Agent, review of #739 | no | |
| 53 | The screenshot script can press punctuation keys, so it can open settings | 30900643, #740 | Agent, review of #739 | no | |

### Newer Claude Code features not used yet

From the shortlist in `claude-releases-2026-09-27-to-11-27.md`. All agent-proposed, none in
`v3/alpha`, and none named anywhere in `src/` today.

| # | Wish | v3 / later / no |
|---|---|---|
| 54 | Warn before a Claude sign-in expires, rather than after a worker fails on it | |
| 55 | A guard hook that breaks refuses the action instead of letting it through (`onFailure: "block"`) | |
| 56 | The remaining three: skills served over MCP, a hook before a skill's shell command, and our own command in Claude Code's resume hint | |
| 57 | "Always deliver" for messages held between sessions | |

### Small faults and limits

Agents reported these or a doc records them as a known limit. None is on a card, none is in
`v3/alpha`, and none shapes the architecture. One answer for the whole table is enough.

| # | What happens today | From | v3 / later / no |
|---|---|---|---|
| 58 | A notice says no process is left while the worker's background server still runs | Feedback dee1e589 | |
| 59 | `pr create --body-file -` hangs | Feedback 74897666 | |
| 60 | Main cannot ask for a fresh usage reading | Feedback da03210f | |
| 61 | `pnpm` fails on a corepack signature in a fresh pane | Feedback 542831ab | |
| 62 | In the project browser: typing into a date field does nothing, a filled number field reads as empty, and a held tab fires no scroll event | Feedback 686e09b0, f53e0f1f, 2dcb2af2 | |
| 63 | In the project browser: Google refuses its sign-in, a reopened tab loses its history, and two hosts' projects at one path share sign-ins | `docs/browser/` | |
| 64 | A merge request skill runs a `glab` command that fails (another repository's fix) | Feedback 65913bb5 | |
| 65 | On a remote host, a pane can stay blank until its next print. Keys typed while disconnected are dropped on purpose, so a late `rm` never runs | `docs/remote-host/`, its spec | |
| 66 | On Windows worker sessions die with the app, because there is no screen host | workers-decision-6 | |
| 67 | After a killed screen host, its leftover sessions end only at the next start | `docs/workers/` | |
| 68 | A Claude started by hand in a shell is not in the drawer, on purpose: it lists only sessions the app started | drawer-decision-1 | |
| 69 | In the file viewer, a link to another file is plain text; on the manager's page, and in a project without git, the filter misses unopened folders. That no filter finds git-ignored files is your decision of 2026-12-20 | `docs/drawer/` | |
| 70 | A script named `verify` or `ci` skips the jobs queue, and a job left in a pane's background is not seen as busy | `docs/jobs/` | |
| 71 | A progress notice fades after 8 seconds while the work goes on, and the bar holds one line | `docs/errors/` | |
| 72 | The guard misses two PowerShell spellings, left out on purpose | f16e30f0 | |
| 73 | No test can draw the app, so focus and layout are checked by hand | `CLAUDE.md` | |
| 74 | Never checked by hand: relaunch and performance on macOS, relaunch on Windows, jobs across a real restart | `docs/app/`, `docs/jobs/`, `docs/performance/` | |

## Cancelled, and worth a second look

Seven feature cards were cancelled within about 40 seconds on 2026-11-09, with no reason on any of
them. They may be a "no", or a tidy-up.

| # | Wish | Card | v3 / later / no |
|---|---|---|---|
| 75 | Find a pane by what is in it | 7b6df78b | |
| 76 | Search every open project at once | d0e0ed2d | |
| 77 | A project remembers what its panes run | 7d2ec2d4 ("low for now") | |
| 78 | Throw away a card's worktree with one key | 5344c823 | |
| 79 | Read a worktree's diff in tig | b58f0d69 | |
| 80 | Search a pane's scrollback (opening it in nvim covers part) | f086140c | |
| 81 | Read a file with right-to-left text (the Files view covers it) | 5864b231 | |

Two more wait on the Agent SDK. Both cards say to add them again when it allows them, and the
installed version, 0.3.357, still does not:

| # | Wish | Card | What is missing | v3 / later / no |
|---|---|---|---|---|
| 82 | See and edit permission rules from the Claude screen | 2f3a9d1c | The rules request is in the type file, but `Query` has no method for it | |
| 83 | Add a note to a permission "yes" | b70e7641 | The "allow" answer has no message field | |

The other cancelled cards are duplicates, were done under another card, or are engineering chores.

## The large ones in depth

### Other agents behind one interface (row 1)

**The wish.** Every place the app uses Claude Code goes through one interface, so main and workers
can run on Codex, Gemini or any other agent.

**What the study found.** #628 looked at every place the app touches Claude Code and advises against
the whole-app version. It gives a conditional yes to one part: Codex as a terminal worker, if
somebody needs it. Main, the Claude screen, the review loop and the budget would stay on Claude.

**What it asks of the architecture.**

- One module that starts, resumes, stops and reads a worker, with everything Claude-specific behind
  it. Today 262 of 726 non-test files in `src/` name Claude, and 32 import its SDK.
- Each agent states what it can do. The app hides what is missing; it never imitates it.
- Model names, effort levels and usage readings that belong to an agent rather than to the app.

**What it conflicts with.**

- A worker is a Claude screen by default (workers-decision-5). A Codex worker in a terminal would be
  second class: no summary view, no questions drawn in the app.
- The board's guards are Claude hooks. Without a working equivalent, a Codex worker could edit the
  board's files by hand and break a card.
- `/pr-loop` runs on Claude's own Workflow tool. A Codex worker's pull request would still be
  reviewed by Claude.
- The two studies disagree. #628 starts with Codex in a terminal. Card 2150ad2b says to talk to
  Codex's server mode, which gives a real screen but is more work.

**What it depends on.** The capability part wants the registry of row 3 first. Three hand checks of
Codex were never made: trusting our hooks, its end-of-turn output, and calling a skill by name.

**Undecided.** Who needs an agent other than Claude, and what for. Nothing on the board answers
that, and #628 makes it the first step.

### A workflow per board column (row 2)

**The wish.** You drag a card into a column such as Design or QA. An agent picks it up with that
column's instructions, then moves it on, sends it back, or asks for you.

**What it asks of the architecture.**

- A definition per column and per project, in a file, the way `.dashboard/worker-brief.md` works.
- State that survives a restart: which step a card is on, who holds it, how often it was sent back.
  Without it, a restart in the middle of QA leaves a card that nobody owns.
- One place that decides what entering a column does. Today that is `columnEntry`
  (`src/shared/board/column-entry.ts`), which knows three answers: ship, review, nothing. The column
  names are used in 17 files.
- A way to make a column (row 19).

**What it conflicts with.**

- A card's column follows its pull request, once per change of its state (board-decision-6). A card
  you move from Review to QA stays there while the pull request is open. Two moments take it out
  from under the agent holding it: a pull request that opens while the card is in QA sends it to
  Review, and one that merges while QA is still testing sends it to Done.
- A card moved to Done while its pull request is open goes back to Review every time
  (board-decision-6). With a QA column after Review, a card that passes and is moved to Done is
  waiting for review again about a minute later. QA has to pass it on by merging, or leave it where
  it is.
- Workers may not stop to ask (workers-decision-12). "Needs a person" has to be a state on the card.
- Role agents and the `/ship` pipeline were dropped on 2026-11-01 because handoffs added waiting
  without faster work. The card asks how this avoids the same end. Card 2150ad2b judged a similar
  feature elsewhere not worth copying, since columns and jobs cover it.

**What it depends on.** The worker queue and its cap, which exist. It gets simpler if row 5's record
exists, and harder if row 1 changes what a worker is.

**Undecided.** Which columns you want first, how many times a card may be sent back, and whether the
built-in Ship and Review become workflows too or stay special.

### Feature toggles (row 3)

**The wish.** Turn the browser off, and its view, keys, help, commands, agent tools and the lines
about it in the agents' instructions all go away.

**What it asks of the architecture.**

- One list in `src/shared/` that says what each feature owns. Today that is spread over
  `PROJECT_MODES`, `ACTIONS`, `DASHBOARD_TOOLS`, the command's nouns and several instruction texts,
  and each is a fixed list.
- A page that can exist without a given view. `Page` holds all of them now.
- Dependencies: turn workers off, and shipping and reviewing have nothing to run in.

**What it conflicts with.**

- Agents get their tools when their session starts. Turn the browser off, and a worker already
  running still has the tools until it restarts, so its calls need a refusal too.
- Switches of this kind exist one by one (`review.autoLoop`, `updates.check`, `errors.notify`,
  `appearance.v3`, on `main` since #744). Without a rule for which are features, you get two ways
  to turn a thing off.

**What it depends on.** Nothing. Rows 1, 12 and 14 all get easier after it: a runtime's
capabilities, the list of tabs and the settings screen would read the same list.

**Undecided.** Which features are core, whether a project can differ from the user's setting
(`projects.yaml` could hold that), whether a flip is live, and what happens to an off feature's
data.

### The new look (row 4 and its parts)

**The wish.** Your words on the card window: "elements are stuck together, with no padding … there
is no soul, just action and working". You approved a mockup with Linear as the reference, for the
whole app.

**What it asks of the architecture.** Little in the main process. In the window: shared parts and
spacing values instead of each screen building its own, and one place that decides old look or new.

**What it conflicts with.**

- The cards say "look only, behaviour stays", while the approved mockup changes behaviour. It moves
  the model, mode and usage into the message box, puts number keys in menus, and adds a filter line
  at the top of a menu. A worker that follows the card leaves those out; one that follows the mockup
  adds them.
- Card bdc78d58 still asks for quiet labels. It was written before you approved the mockup, whose
  properties have no labels, so its text needs updating or its worker builds what you replaced.
- The 36-pixel pane header replaces the thin frame line chosen in panes-decision-5, so each pane
  shows about a row of text less.
- app-decision-3 fixes four dialog widths. Each moved dialog either keeps them or that decision
  changes.
- The rule on #744 keeps every screen's old drawing beside the new one while `appearance.v3` is off.
  Each fix to a moved screen is made twice until the old one goes.

**What it depends on.** Nothing more: the shared parts merged with #744. The order
against rows 12 and 14 matters: the frame, the tabs and the settings screen would otherwise be
drawn twice.

**Undecided.** When `appearance.v3` becomes the default and the old drawing is deleted. `2.x`
already keeps the old look for whoever wants it.

### Main on the left of every view (row 12)

**The wish.** You read the board or a file while main stays visible beside it, and can still
collapse main for the full width.

**What it asks of the architecture.** A page becomes a frame with two sides. Today `showMode` in
`src/renderer/app/page.ts` shows one view at a time, and only the terminals view contains main. The
split, the collapsed state, focus and session restore move from the terminals view to the frame.

**What it conflicts with.**

- Mode keys go through to the pane when you are already in that mode (keys-rule-1). With two sides,
  "already in" needs a new meaning.
- The browser's page is a native view that draws over everything (browser-rule-1). When the split
  moves it has to be resized with it, or it covers main.
- Row 8 draws the frame and row 9 the board for the layout this replaces.

**What it depends on.** Nothing before it. Rows 8, 9, 11 and 17 should come after.

**Undecided.** Whether the collapsed state belongs to each view, as the card says, and what a narrow
window does when both sides no longer fit.

### A record of what happened (row 5)

**The wish.** Look back at a day: what ran, what finished, what failed, on a timeline.

**What it asks of the architecture.** An append-only log per project of pane states, pull request
events and outcomes. The app mostly knows the present: a pane is working now, a check failed now.
After a restart much of that is gone, so a timeline cannot be drawn from it.

**What it conflicts with.** No recorded decision. The board's files are the record of cards, so the
log must not become a second one that disagrees.

**What it depends on.** Nothing, and it can only show what happened after it was added. Rows 2 and
32 need part of the same thing: "this happened to this card, act on it once".

**Undecided.** Whether you want the timeline at all. Both studies parked it.

### The app beyond its window (row 6)

**The wish.** Today a second computer can show the app through the running one. The remote host spec
leaves for later a server as host, a browser as client, and an encrypted connection.

**What it asks of the architecture.** The part that owns projects, the board and sessions has to run
without Electron. The spec chose the opposite on purpose: "The laptop's app is the host. No separate
daemon." Panes and worker screens already run in their own processes; the rest does not.

**What it conflicts with.** The project browser is a native Electron view, so a browser client would
have none. The host listens only on the machine itself unless told otherwise
(remote-host-decision-3), and without encryption a wider setting sends everything you type in the
clear.

**What it depends on.** Nothing, but it is the most expensive one to add afterwards.

**Undecided.** Whether you still want any of it. If not, one line in the target architecture can say
so and remove the question.

### What they share

| Need | Rows that ask for it |
|---|---|
| One list of features that every door reads | 1, 3, 12, 14 |
| One module between the app and the agent program | 1, 47 |
| Events and state per card that survive a restart | 2, 5, 32 |
| A page frame separate from its views | 3, 8, 12 |
| Shared parts for screens | 7 to 18, 25 |
| Main-process logic that does not need Electron | 6 |

State changes already go through one place per kind of thing, `src/main/actions/`
(actions-decision-4). The first three needs can build on that.

## Questions for you

### These shape the architecture

1. **Does v3 need an agent other than Claude Code? For main, or only for workers?** Card bae98679
   wants both; its own study advises workers only, and only if there is a need. *Pick:* later, but
   keep new Claude-specific code out of the shared parts.
2. **Main on the left (row 12): before the look cards or after?** After means the frame and the
   board are drawn twice. *Pick:* before.
3. **Who are toggles for?** If only for you, a few on/off rows will do. If other people install the
   app, they also need per-project settings, dependencies and a clear core. *Pick:* build the one
   list either way, and wire the browser first, as the card says.
4. **A card's pull request opens or merges while a column's workflow still holds the card. Does the
   card move at once?** Today it does: a merge during QA puts the card in Done with QA unfinished.
   *Pick:* a merge ends the workflow, since the app cannot stop one made on GitHub. A pull request
   that opens leaves the card where it is until the workflow passes it on.
5. **Will the app ever run without its window?** *Pick:* no for v3, written down as a decision.

### These settle a contradiction

6. **The look cards say "look only"; the mockup you approved changes behaviour.** Do the message box
   with model and usage inside it, number keys and the menu filter belong to the look cards, or to
   cards of their own?
7. **When does the new look become the default, and the old one leave `main`?** First beta is one
   answer. Never means every screen fix is made twice.
8. **Settings: one card or two?** 20eb9edc is a redesign, 60fa101d a repaint. What bothers you about
   the screen today?
9. **Idle browser tabs:** a study proposes putting them to sleep, and browser-decision-10 says
   never to close one for being idle. Is sleeping allowed?
10. **Overlapping workers (row 38):** you agreed they stop only for shared functions, and the skill
    still says files. Change the skill?

### These fill a gap

11. **Milestones.** ec2a39a0, 4b19fc41, 3e3dadd0, 20eb9edc and 9017016c are not in `v3/alpha`,
    though the first two are described as v3 work. Which join it?
12. **Were the seven cancellations of 2026-11-09 a "no"?** (rows 75 to 81)
13. **Is a milestone enough of a roadmap, or do you still want the view?** (row 20)
    board-decision-13 says a milestone is only a name and the board knows nothing of releases.
14. **May the app stop an idle Claude session, if it resumes when you come back?** (row 47) You
    would wait a few seconds for the first answer.

## What was searched

- Every card outside Done and Cancelled with its comments, all 47 cancelled cards, and the research
  and follow-up notes in Done cards.
- The two open issues (#740, #726), the two pull requests open then (#743, #744) and the four closed
  without merging (#628, #314, #194, #193).
- `docs/research/`, `docs/review/2026-11-01.md`, the "out of scope" lists in the specs, and a text
  search of every feature's docs for "later", "follow-up", "not done" and open questions. A limit
  worded some other way can be missing.
- The feedback list: 1026 entries, 128 still marked new. 27 of the new ones are written by agents;
  the rest are automatic records of a refusal or failure. Reports that a later change already covers
  are left out, for example `pr create` without `--head`.

Checked against the code of 2026-12-23: that rows 19, 36, 52 and 53 are still true. The others
are as their source describes them. The speed figures are from the cards and were not measured
again.

## Ideas of mine

Not found in any source. Each is one line on purpose.

- Decide the order of the v3 cards from the "What they share" table: the feature list and the page
  frame first, then the look, then workflows.
- Before building workflows for every column, try one: a QA column between Doing and Review, before
  a pull request exists. If the pull request opens only after QA passes, question 4 never comes up.
- Give the feedback list a sweep before v3 starts. Most entries marked new are automatic, and the 27
  real ones are hard to see among them.
