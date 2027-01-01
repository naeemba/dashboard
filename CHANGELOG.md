# Changelog

## v3.0.0-alpha.6 (2027-01-01)

### What's new

- v3 look: the new look is the only look, with no setting and no old look
- [Improve] The chat no longer works out the whole layout after every update
- v3 look: the terminal panel and the changes panel
- Agents are told that the chat draws mermaid blocks
- [Bug] Resetting one colour of an edited theme gives Default's colour, not that theme's
- Chat: open a diagram large, and step through a message's pictures with the image key
- v3 look: the board and its filter dialog
- A short worker pane cuts its foot off while a turn runs or the task strip is open
- [Bug] Closing an image opened by a click in the chat leaves the keyboard nowhere
- Links in an agent's sheet are the browser's dark blue
- Chat: draw a diagram in the answer a subagent hands back
- v3 look: the manager
- A file link in an agent's conversation opens the file behind the sheet
- [Feature] The message limit between two sessions is a setting
- Chat: the image and copy keys work in a subagent's sheet
- v3 look: drawer, browser, notes and nvim frame
- v3 look: a plain status bar notice has the red dot of an error
- [Bug] A web page's square bottom corners stick out over the browser panel's rounded corners
- [Bug] The empty worktree list's text does not line up with its heading
- [Bug] A web page's square bottom corners stick out over the round corners of the manager's Browser tab
- [Improve] The manager's Terminal tab has the project's one + button and empty hint
- [Bug] A PDF has a bright white scrollbar in a dark theme

### What's Changed
* [Feature] Make the v3 look the only look, with no setting by @naeemba in https://github.com/naeemba/dashboard/pull/889
* [Improve] Lay the page out once a frame, not at every chat update by @naeemba in https://github.com/naeemba/dashboard/pull/888
* [Feature] Draw the changes and terminal panels in the v3 look by @naeemba in https://github.com/naeemba/dashboard/pull/890
* [Feature] Tell agents that the chat draws mermaid blocks by @naeemba in https://github.com/naeemba/dashboard/pull/891
* [Fix] Reset a colour of an edited theme to that theme's own by @naeemba in https://github.com/naeemba/dashboard/pull/892
* [Feat] Open chat diagrams large and step through pictures by key by @naeemba in https://github.com/naeemba/dashboard/pull/894
* [Feature] Draw the board and its filter dialog in the v3 look by @naeemba in https://github.com/naeemba/dashboard/pull/893
* [Fix] Give the keyboard back after closing a clicked image or PDF by @naeemba in https://github.com/naeemba/dashboard/pull/895
* [Fix] Show links in an agent's sheet in the theme's blue by @naeemba in https://github.com/naeemba/dashboard/pull/898
* [Feature] Show a subagent's handed-back answer as a message by @naeemba in https://github.com/naeemba/dashboard/pull/897
* [Feature] Draw the manager in the v3 look by @naeemba in https://github.com/naeemba/dashboard/pull/896
* [Fix] Close an agent's conversation before opening its file link by @naeemba in https://github.com/naeemba/dashboard/pull/899
* [Feature] Make the message limit between two sessions a setting by @naeemba in https://github.com/naeemba/dashboard/pull/900
* [Feat] Step the image and copy keys through a subagent's sheet by @naeemba in https://github.com/naeemba/dashboard/pull/901
* [Feature] Draw the drawer, files, browser and notes in the v3 look by @naeemba in https://github.com/naeemba/dashboard/pull/902
* [Fix] Mute the status bar's dot for a line that is not an error by @naeemba in https://github.com/naeemba/dashboard/pull/903
* [Fix] Keep the browser panel's border whole under a web page by @naeemba in https://github.com/naeemba/dashboard/pull/904
* [Fix] Line the empty worktree list's text up with its heading by @naeemba in https://github.com/naeemba/dashboard/pull/905
* [Fix] Keep the manager's Browser tab border whole under a web page by @naeemba in https://github.com/naeemba/dashboard/pull/906
* [Feature] Give the manager's Terminal tab the one + button by @naeemba in https://github.com/naeemba/dashboard/pull/907
* [Fix] Darken a PDF's scrollbars under a dark theme by @naeemba in https://github.com/naeemba/dashboard/pull/908


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v3.0.0-alpha.5...v3.0.0-alpha.6

## v3.0.0-alpha.5 (2026-12-31)

### What's new

- A ship from the board that is queued walks its card home and is dropped
- [Bug] The title box closes and your text is lost when the board changes while you type a new card's title
- [Bug] A pane closed while its agent is working stays in memory until the window reloads
- Chat: draw a mermaid block as a diagram
- [Improve] Main pane: fold the "Needs you / To check / Running" box, and leave workers' failed jobs out of it
- v3 look: app frame, side rail, status bar and pane headers

### What's Changed
* [Fix] Keep a new card's title box open when the board changes by @naeemba in https://github.com/naeemba/dashboard/pull/883
* [Fix] Let go of a conversation closed while its agent works by @naeemba in https://github.com/naeemba/dashboard/pull/882
* [Feature] Draw a mermaid block in the chat as a diagram by @naeemba in https://github.com/naeemba/dashboard/pull/884
* [Improve] Fold the strip over main and drop workers' failed jobs by @naeemba in https://github.com/naeemba/dashboard/pull/885
* App frame: draw the title row, rail, status bar and pane headers in v3 by @naeemba in https://github.com/naeemba/dashboard/pull/886


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v3.0.0-alpha.4...v3.0.0-alpha.5

## v3.0.0-alpha.4 (2026-12-31)

### What's new

- Research (v3): agent runtimes behind one interface, so Codex, Gemini or a custom model can run main and workers
- [Bug] Closing a worker's pane leaves programs it started running
- The app starts no review of its own
- [Feature] Main can set up a board's columns by command and MCP tool
- [Improve] The job queue's look at the machine no longer holds the app
- Main pane: a pinned 'Needs you' strip at the top of the Claude screen
- [Bug] A zoomed worker shrinks back when you click text in its conversation
- Ship, Review and pull requests do nothing until a column says so
- [Improve] Bringing the checkout up to date with the remote no longer holds the app still
- [Improve] Main agents are no longer told to move merged cards to Done
- Main pane: 'To check' and 'Running' rows join the pinned strip
- [Bug] The Windows CI check fails at random and blocks merges
- Research: let agents draw diagrams in the app
- [Bug] The worker count is missing when main is an agent other than Claude Code

### What's Changed
* [Fix] End everything a worker left running when its pane closes by @naeemba in https://github.com/naeemba/dashboard/pull/869
* [Feature] Start no review of the app's own by @naeemba in https://github.com/naeemba/dashboard/pull/868
* [Feature] Main can set up a board's columns by command and MCP tool by @naeemba in https://github.com/naeemba/dashboard/pull/871
* [Improve] Keep the app going while the job queue looks at the machine by @naeemba in https://github.com/naeemba/dashboard/pull/873
* [Feature] List what needs you in a strip over main's conversation by @naeemba in https://github.com/naeemba/dashboard/pull/872
* [Fix] Keep a zoomed worker zoomed when you click its text by @naeemba in https://github.com/naeemba/dashboard/pull/876
* [Feature] Start and move nothing until a column's settings say so by @naeemba in https://github.com/naeemba/dashboard/pull/875
* [Improve] Keep the app going while the checkout is brought up to date by @naeemba in https://github.com/naeemba/dashboard/pull/874
* [Improve] Stop telling agents to move cards for their pull requests by @naeemba in https://github.com/naeemba/dashboard/pull/879
* [Feature] Add To check and Running to the strip over main by @naeemba in https://github.com/naeemba/dashboard/pull/878
* [Fix] Stop slow tests and a late write failing Windows CI at random by @naeemba in https://github.com/naeemba/dashboard/pull/877
* [Fix] Count main's workers whichever agent main is by @naeemba in https://github.com/naeemba/dashboard/pull/880
* [Docs] Add the approved spec for diagrams in the chat by @naeemba in https://github.com/naeemba/dashboard/pull/881


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v3.0.0-alpha.3...v3.0.0-alpha.4

## v3.0.0-alpha.3 (2026-12-30)

### What's new

- [Improve] Board columns are at least 280px wide
- [Improve] projects.yaml is parsed once, and records are saved without waiting for the disk
- Links and files in the app: a small dropdown button beside them, to open in the editor, the browser, or copy
- The app names no skill in what it tells an agent
- [Improve] The 5-second review sweep no longer reads whole boards of worktrees
- A better Markdown viewer: the fields on top drawn properly, and a cleaner page
- [Improve] Sending one changed card to the remote no longer parses the whole board
- [Improve] Main starts fewer programs, and none of them holds the window

### What's Changed
* [Fix] Keep a board column's heading and count on one line by @naeemba in https://github.com/naeemba/dashboard/pull/858
* [Improve] Make board columns at least 280px wide by @naeemba in https://github.com/naeemba/dashboard/pull/859
* [Improve] Parse projects.yaml once and save records without a disk wait by @naeemba in https://github.com/naeemba/dashboard/pull/861
* [Feat] Add a menu beside links to choose where they open by @naeemba in https://github.com/naeemba/dashboard/pull/860
* [Feat] Tell agents the work in plain words, naming no skill by @naeemba in https://github.com/naeemba/dashboard/pull/862
* [Improve] Stop the review sweep reading whole boards by @naeemba in https://github.com/naeemba/dashboard/pull/864
* [Feature] Show a markdown file's fields as a table on a cleaner page by @naeemba in https://github.com/naeemba/dashboard/pull/865
* [Improve] Parse only the changed cards when a board syncs by @naeemba in https://github.com/naeemba/dashboard/pull/866
* [Improve] Start fewer programs from main, and from a helper process by @naeemba in https://github.com/naeemba/dashboard/pull/867


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v3.0.0-alpha.2...v3.0.0-alpha.3

## v3.0.0-alpha.2 (2026-12-30)

### What's new

- Setting: open files and folders in nvim or VS Code
- Main becomes part of the project page, with nothing changed on screen
- Main stays on the left beside every project view
- Main collapses, from the left icon strip or a key
- One + button for New Terminal, New Claude and New Agent
- The project views are icons in the project row
- Every column has a type, and the app stops knowing Done and Cancelled by name
- A board can have any columns, with any names
- [Bug] A card added with n is lost when you press Enter on its title
- A card that enters a column with an instruction starts an agent, and its pass or fail moves the card
- An instruction you have not seen is shown to you before it runs
- The app asks you when an agent has a question or a card keeps failing
- A card shows its run, and can run its column again
- [Bug] A card moved out of a column and back stays in the wrong column on origin while the checkout has uncommitted changes
- Moving a card while its agent works asks: stop it, or let it finish
- Performance review of v3: measure the app again and rank what is slow or heavy
- A column says which pull requests bring cards to it
- A column chooses its agent and model, and where the card sits while it works
- A column's settings open in a form on the board
- Add, rename, reorder and delete columns in the app
- Start a column from an example: building a card, QA or review

### What's Changed
* settings: open files in nvim or VS Code, from every door by @beny1993 in https://github.com/naeemba/dashboard/pull/818
* docs: spec for main on the left of every project view by @naeemba in https://github.com/naeemba/dashboard/pull/827
* Move main out of the Terminals view, onto the project page by @naeemba in https://github.com/naeemba/dashboard/pull/828
* Main stays on the left beside every view of a project by @naeemba in https://github.com/naeemba/dashboard/pull/829
* [Feat] Collapse main from the left icon strip or by a key by @naeemba in https://github.com/naeemba/dashboard/pull/831
* Fold the new-pane buttons into one + menu on a project by @naeemba in https://github.com/naeemba/dashboard/pull/832
* feat(app): show a project's views as icons in the title row by @naeemba in https://github.com/naeemba/dashboard/pull/834
* [Docs] Add the spec for a workflow per board column by @naeemba in https://github.com/naeemba/dashboard/pull/836
* feat(board): give every column a type and stop asking for Done by name by @naeemba in https://github.com/naeemba/dashboard/pull/837
* A board can have any columns, with any names by @naeemba in https://github.com/naeemba/dashboard/pull/838
* fix(board): keep a card added with n when Enter saves its title by @naeemba in https://github.com/naeemba/dashboard/pull/840
* A column's instruction starts an agent, and pass or fail moves the card by @naeemba in https://github.com/naeemba/dashboard/pull/839
* feat(board): run a column's instruction only once you have read it by @naeemba in https://github.com/naeemba/dashboard/pull/841
* feat(board): ask the person when an agent asks or a card keeps failing by @naeemba in https://github.com/naeemba/dashboard/pull/842
* feat(board): a card shows its run, and can run its column again by @naeemba in https://github.com/naeemba/dashboard/pull/843
* Keep a card moved out of a column and back in that column on origin by @naeemba in https://github.com/naeemba/dashboard/pull/846
* Ask to stop a card's run or let it finish when the card is moved by @naeemba in https://github.com/naeemba/dashboard/pull/844
* [Fix] Keep the parsed boards of all folders in use in memory by @naeemba in https://github.com/naeemba/dashboard/pull/849
* [Docs] Report the second performance review and add its measurements by @naeemba in https://github.com/naeemba/dashboard/pull/847
* Let columns say which pull requests bring cards to them by @naeemba in https://github.com/naeemba/dashboard/pull/848
* [Fix] Open every project at launch before reading a board by @naeemba in https://github.com/naeemba/dashboard/pull/851
* [Perf] Read only the card files that changed by @naeemba in https://github.com/naeemba/dashboard/pull/850
* Let a column choose its agent and model, and where its card sits meanwhile by @naeemba in https://github.com/naeemba/dashboard/pull/852
* Open a column's settings in a form on the board by @naeemba in https://github.com/naeemba/dashboard/pull/854
* [Perf] Read a conversation when its screen is first shown by @naeemba in https://github.com/naeemba/dashboard/pull/853
* [Feat] Add, rename, reorder and delete columns in the app by @naeemba in https://github.com/naeemba/dashboard/pull/856
* [Feat] Start a new column from an example, on a new board of four by @naeemba in https://github.com/naeemba/dashboard/pull/857


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v3.0.0-alpha.1...v3.0.0-alpha.2

## v3.0.0-alpha.1 (2026-12-27)

### What's new

- Alt+N and Alt+O still hide pane keys on every Claude screen
- Hold workflow-rule-6's Windows skip spellings with a lint rule
- Base UI parts: spacing tokens, field row, select, editable text, chip, button
- Release tooling for v3: alphas and betas from main, patches from 2.x, an update channel
- Research (v3): what we have, every feature of the app and today's architecture
- Research (v3): what we want, every open wish and what it asks of the architecture
- Modifier+arrow keys in the Claude screen's box move the caret as each OS does
- v3 stage 0: trial of Claude over ACP inside the sandbox, go or stop
- v3 stage 1.4: one list of features that tabs, keys, help, commands and agent tools read
- v3 stage 1.1: one SQLite file for the app's own records, with layout steps and backups
- v3 stage 1.5: turn the browser off in settings, the first feature with a switch
- v3 stage 1.3: the app's core imports nothing from Electron
- v3 stage 1.2: sessions, layout, queue, messages, notices and usage move into SQLite, imported once
- v3 stage 2.1: talk to any ACP agent, versions 1 and 2, in one shared message format
- v3 stage 2.2: start any program in the sandbox, with a switch for every limit
- v3 stage 2.3: messages and worker reports are kept in the records, so a quit loses none
- v3 stage 2.7: profiles and rules, so the person decides which agent does what
- v3 stage 2.4: the runner, a process that keeps sandboxed agents working while the app is closed
- v3 stage 2.5: sandboxed agents push and open pull requests through the app, with no question
- v3 stage 2.6: after each turn, find and undo what an agent changed that would run outside the sandbox
- Redesign the settings screen
- v3: tell the person when settings behind a replaced settings link change later
- v3 stage 2.8: agent instructions and guides that do not assume Claude
- GitLab from the sandbox: glab, private clones, submodule remotes and Git LFS go through the app like gh
- v3 stage 2.9: one session screen for every agent, on the shared message format
- v3: tell of a change behind a link inside a settings folder that was there when the agent started
- Flaky test: door-gh.test.ts fails now and then
- Sandbox: glab api must not show a project's or group's runner token
- v3 stage 2: a sandboxed agent's dashboard command reaches the running app
- Cmd+J opens a terminal panel that slides up from the bottom, over everything, resizable
- Explorer shows a branch's changes: changed files marked, a diff in the viewer, line comments sent to the worker
- v3 stage 2: OpenCode as the second agent, its recipe written from real runs
- Main pane resize doesn't work: the split between main and the worker panes can't be dragged
- Update download resumes after a drop and shows its progress
- v3: ask an agent what it has inside the sandbox
- v3: can the account in OpenCode's database make it run a command, as its sign-in file can
- Settings → Features lists every optional feature, so nvim, Board, Notes, Files can be hidden
- Sandbox: clone private repositories, and fetch and push a submodule's remote
- pane start --terminal in a new pane often marks the agent as ended while it still runs
- Sandbox: hide a sign-in kept in GH_CONFIG_DIR or GLAB_CONFIG_DIR from agents
- v3: after a restart, pane list shows running for a pane whose agent was stopped
- Board cards are laid out whether on screen or not: arriving on a board freezes, and the drawer or a window resize relayouts every hidden board
- Folded and scrolled-out worker screens still repaint while you type
- The first project takes 5 seconds to open when the pane host cannot start (no $SHELL, or Windows without node)
- Flaky test: a download in update/install.test.ts drops its connection when the machine is busy
- Sandbox: hide cloud and GPG keys kept where a variable says (KUBECONFIG, AWS_SHARED_CREDENTIALS_FILE, GNUPGHOME and others)
- Sandbox: hide the Google service account key GOOGLE_APPLICATION_CREDENTIALS names
- Let a sandboxed worker push only to its own branch
- Card window redone on the base parts: spacing, hover and edit states, styled menus
- v3 stage 2: the welcome screen, for a first launch with or without Claude
- Board: choose which fields each card shows, from an eye icon on the top row
- Sandbox: Git LFS goes through the app
- v3 stage 2.10: pick the agent in the message box, and continue a chat on another agent
- New Agent fails when the login shell's node is version 20: Promise.withResolvers is not a function
- v3 stage 2: a project's main, the workers it dispatches and the manager run on the chosen agent
- After a restart, pane list shows running for a Claude screen or terminal worker that had finished
- Welcome screen can miss a repository on Windows: large file ids are rounded
- v3 stage 2: Antigravity's recipe, as far as it goes without a sign-in
- Worker panes read as separate cards: gap, header band with a state dot, focus, one-line footer
- v3 stage 2: test the app on a clean machine with no Claude, in CI
- v3: an agent's settings in a subfolder of the project are not closed
- v3 look: shared dialogs, help and notices
- v3 look: settings screen, with a switch part
- A broken profile opens main as a Claude screen with no sandbox, without a word
- T3-style diff panel beside the worker: split view, clickable file list, comments
- v3 look: Claude screen, its dialogs and popups
- A broken settings.json is replaced with an empty one at launch: do not start, say what is wrong

### What's Changed
* Base parts and tokens for the v3 look, behind appearance.v3 by @naeemba in https://github.com/naeemba/dashboard/pull/744
* Cut v3 alphas and betas from main, patches from 2.x, and add an update channel by @naeemba in https://github.com/naeemba/dashboard/pull/743
* List every feature and today's architecture, for the v3 decisions by @naeemba in https://github.com/naeemba/dashboard/pull/745
* docs: every open wish for v3, and what it asks of the architecture by @naeemba in https://github.com/naeemba/dashboard/pull/746
* docs: the plan for v3, for review by @naeemba in https://github.com/naeemba/dashboard/pull/749
* Settings: sections, a search over every row, and resets by @beny1993 in https://github.com/naeemba/dashboard/pull/748
* fix(keys): the Claude screen's box keeps its caret keys, and Up walks history by drawn row by @moharnadreza in https://github.com/naeemba/dashboard/pull/747
* docs: the v3 trial says go: Claude works in the sandbox over ACP by @naeemba in https://github.com/naeemba/dashboard/pull/750
* One list of the app's features that every door reads by @naeemba in https://github.com/naeemba/dashboard/pull/756
* Keep the app's own records in one SQLite file by @naeemba in https://github.com/naeemba/dashboard/pull/751
* The browser can be turned off, for you or for one project by @naeemba in https://github.com/naeemba/dashboard/pull/758
* Keep the app's state in its records file, read in once from 2.x's files by @naeemba in https://github.com/naeemba/dashboard/pull/759
* Start the app's core without Electron by @naeemba in https://github.com/naeemba/dashboard/pull/762
* Start any program in the sandbox, with a switch for every limit by @naeemba in https://github.com/naeemba/dashboard/pull/761
* agents: talk to any ACP agent, versions 1 and 2, in one message format by @naeemba in https://github.com/naeemba/dashboard/pull/760
* Keep every message to a session in the records, so a quit loses none by @naeemba in https://github.com/naeemba/dashboard/pull/763
* Profiles and rules, so the person decides which agent does what by @naeemba in https://github.com/naeemba/dashboard/pull/765
* Agents run in the sandbox, in a process that outlives the window by @naeemba in https://github.com/naeemba/dashboard/pull/764
* Sandboxed agents push and use gh through the app, with the keys hidden by @naeemba in https://github.com/naeemba/dashboard/pull/768
* v3: after each turn, find and undo what an agent changed that runs outside the sandbox by @naeemba in https://github.com/naeemba/dashboard/pull/767
* Settings: save and cancel on typed rows, a font list, and a gear on the rail by @beny1993 in https://github.com/naeemba/dashboard/pull/769
* Tell of a change to the settings behind a replaced settings link by @naeemba in https://github.com/naeemba/dashboard/pull/770
* agents: instructions and guides that any agent can follow by @naeemba in https://github.com/naeemba/dashboard/pull/771
* Agents in the sandbox use GitLab's glab through the app, as they use gh by @naeemba in https://github.com/naeemba/dashboard/pull/772
* One session screen for any agent of the runner's, in a worker pane by @naeemba in https://github.com/naeemba/dashboard/pull/774
* Tell of a change behind a link that a closed settings folder had at the start by @naeemba in https://github.com/naeemba/dashboard/pull/775
* Sandbox tests read what a script printed in the order it was printed by @naeemba in https://github.com/naeemba/dashboard/pull/776
* Hide tokens and secrets in what glab and gh api answer an agent by @naeemba in https://github.com/naeemba/dashboard/pull/778
* A sandboxed agent's dashboard command reaches the running app by @naeemba in https://github.com/naeemba/dashboard/pull/777
* Open a terminal panel over any view with Cmd+J by @beny1993 in https://github.com/naeemba/dashboard/pull/780
* Explorer shows a branch's changes, with comments sent to its agent by @beny1993 in https://github.com/naeemba/dashboard/pull/781
* Add OpenCode as the second agent by @naeemba in https://github.com/naeemba/dashboard/pull/782
* Fix the line between main and the workers not dragging by @beny1993 in https://github.com/naeemba/dashboard/pull/783
* Resume an update download after a drop and show its progress by @beny1993 in https://github.com/naeemba/dashboard/pull/784
* Ask an agent what it has inside the sandbox by @naeemba in https://github.com/naeemba/dashboard/pull/785
* sandbox: close OpenCode's database-account escape with its own OPENCODE_DB by @naeemba in https://github.com/naeemba/dashboard/pull/787
* settings: a row for every optional feature, and each one turns off cleanly by @beny1993 in https://github.com/naeemba/dashboard/pull/788
* sandbox: clone private repositories, and fetch and push submodules by @naeemba in https://github.com/naeemba/dashboard/pull/789
* An agent started in a new pane no longer reads as ended while it runs by @naeemba in https://github.com/naeemba/dashboard/pull/792
* sandbox: hide a sign-in kept in GH_CONFIG_DIR or GLAB_CONFIG_DIR by @naeemba in https://github.com/naeemba/dashboard/pull/794
* Lay out only the board cards on screen by @naeemba in https://github.com/naeemba/dashboard/pull/796
* Bring a runner's pane back from a restart in the state it was in by @naeemba in https://github.com/naeemba/dashboard/pull/791
* Hold a folded or scrolled-out worker screen's paint until it is back in view by @naeemba in https://github.com/naeemba/dashboard/pull/795
* Stop waiting for a pane host that could not start, and say why by @naeemba in https://github.com/naeemba/dashboard/pull/797
* Keep the bytes an update download got before a drop, and load core outside its test's limit by @naeemba in https://github.com/naeemba/dashboard/pull/799
* sandbox: hide cloud, cluster and GPG keys kept where a variable says by @naeemba in https://github.com/naeemba/dashboard/pull/802
* Let a sandboxed worker push only to its own branch by @naeemba in https://github.com/naeemba/dashboard/pull/801
* Card window in the v3 look: two columns, room between the parts, styled menus by @naeemba in https://github.com/naeemba/dashboard/pull/803
* Open a welcome screen at a new user's first launch by @naeemba in https://github.com/naeemba/dashboard/pull/800
* Choose the fields every board card shows, from a Display button by @naeemba in https://github.com/naeemba/dashboard/pull/807
* Carry Git LFS files through the app for an agent in the sandbox by @naeemba in https://github.com/naeemba/dashboard/pull/806
* Pick the agent in the message box, and continue a chat on another agent by @naeemba in https://github.com/naeemba/dashboard/pull/809
* Name the Node version agents need, before one starts by @naeemba in https://github.com/naeemba/dashboard/pull/811
* Main, its workers and the manager run on the chosen agent by @naeemba in https://github.com/naeemba/dashboard/pull/812
* Bring Claude screens and terminal workers back from a restart in the state they were in by @naeemba in https://github.com/naeemba/dashboard/pull/804
* Welcome: compare folder ids exactly, so none is missed on Windows by @naeemba in https://github.com/naeemba/dashboard/pull/814
* Antigravity is the third agent, not tried yet by @naeemba in https://github.com/naeemba/dashboard/pull/793
* Worker panes read as separate cards, with the plan's usage once on the status bar by @beny1993 in https://github.com/naeemba/dashboard/pull/790
* Test the app on a clean machine with no Claude, in CI by @naeemba in https://github.com/naeemba/dashboard/pull/815
* Tell of agents' settings that changed below the project's folder by @naeemba in https://github.com/naeemba/dashboard/pull/817
* Shared dialogs, help and notices in the v3 look by @naeemba in https://github.com/naeemba/dashboard/pull/819
* Settings: draw the screen in the v3 look behind appearance.v3 by @naeemba in https://github.com/naeemba/dashboard/pull/821
* Start nothing where a mistake in the rules left main without its sandbox by @naeemba in https://github.com/naeemba/dashboard/pull/823
* A branch's changes in a panel beside the worker, split or unified by @beny1993 in https://github.com/naeemba/dashboard/pull/786
* The Claude screen, its popups and sheets in the v3 look by @naeemba in https://github.com/naeemba/dashboard/pull/820
* settings: a settings.json that does not read stops the launch, and a schema for editors by @naeemba in https://github.com/naeemba/dashboard/pull/825


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.86.0...v3.0.0-alpha.1

## v2.86.0 (2026-12-23)

### What's new

- Manager pages: Markdoc pages with Vega-Lite charts, General the first, built by the manager's agent
- Manager tabs: Terminal, Browser, the pages, then More (Queues, Feedback, Log); Command and Notes removed
- Pick a theme from a list on the settings screen, applied live
- Card window: click a field to edit it (title, description, priority, column, milestone, assignee)

### What's Changed
* Manager pages: Markdoc pages with Vega-Lite charts, General first by @naeemba in https://github.com/naeemba/dashboard/pull/738
* Order the manager's tabs: terminal, browser, pages, More; drop command and notes by @naeemba in https://github.com/naeemba/dashboard/pull/741
* Pick a theme from a list on the settings screen, applied live by @beny1993 in https://github.com/naeemba/dashboard/pull/739
* Card window: click a field to edit it by @naeemba in https://github.com/naeemba/dashboard/pull/742


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.85.2...v2.86.0

## v2.85.2 (2026-12-23)

### What's new

- Linux .rpm build fails: rpm's strip rejects the Claude binary bundled with Agent SDK 0.3.357
- Research: existing formats for agent-built dashboard pages (components, live data, actions), before building manager pages

### What's Changed
* Stop the rpm build from stripping the bundled Claude binary by @naeemba in https://github.com/naeemba/dashboard/pull/737


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.85.1...v2.85.2

## v2.85.1 (2026-12-23)

### What's new

- Bump @anthropic-ai/claude-agent-sdk to 0.3.357 so screens offer the newer models

### What's Changed
* Bump @anthropic-ai/claude-agent-sdk to 0.3.357 by @naeemba in https://github.com/naeemba/dashboard/pull/736


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.85.0...v2.85.1

## v2.85.0 (2026-12-23)

### What's new

- Drawer: an icon rail that is always there, Explorer first; a click shows or hides that tool's content
- Dialogs share one frame: the same widths, header, body and key-hint footer
- Summary view shows a live line while an agent waits on a job, background task or subagent
- Milestones: a card names one, and the board shows one milestone at a time
- Summary view folds a reply into the next turn's "worked" block when a notice wakes the agent after it
- Board search shows enough to pick a card: column, priority, PR, age and a preview
- screenshot.mjs refuses while another worktree's demo instance holds ports 9433/9434
- Board top row, right side: search, sort and filter controls; Done shows the last 14 days
- Summary view: an unfolded turn's work sits inside one box under its "worked" row

### What's Changed
* Keep the drawer's tool rail on every page, Explorer first by @naeemba in https://github.com/naeemba/dashboard/pull/728
* Every dialog shares one frame: title row, scrolling body, key hints, four widths by @naeemba in https://github.com/naeemba/dashboard/pull/729
* Summary view ends on a live line while a job, task or turn goes on by @naeemba in https://github.com/naeemba/dashboard/pull/727
* Milestones: a card names one, and the board shows one at a time by @naeemba in https://github.com/naeemba/dashboard/pull/730
* Open a turn where a background task's end wakes the session by @naeemba in https://github.com/naeemba/dashboard/pull/732
* Board search shows column, priority, age, pull request and a preview by @naeemba in https://github.com/naeemba/dashboard/pull/731
* Screenshot demo picks its own DevTools ports and compositor per run by @naeemba in https://github.com/naeemba/dashboard/pull/734
* Board top row: search, one sort, filter button with quick filters; Done shows 14 days by @naeemba in https://github.com/naeemba/dashboard/pull/733
* Draw an unfolded turn's work in one box under its worked row by @naeemba in https://github.com/naeemba/dashboard/pull/735


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.84.1...v2.85.0

## v2.84.1 (2026-12-22)

### What's new

- Typing in main's Claude screen loses focus for a moment and the app lags while another project's worker runs

### What's Changed
* Stop another project's worker from taking the caret and the renderer by @naeemba in https://github.com/naeemba/dashboard/pull/725


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.84.0...v2.84.1

## v2.84.0 (2026-12-22)

### What's new

- Manager: the status line shows the usage-limit hold and how many starts are held
- Research: what Vercel's AI SDK (ai-sdk.dev) could do for the dashboard
- Research: a focused main pane that shows status, needs and outcomes instead of the full transcript
- Keep a worker's task name across an app restart
- Needs notice: chime only for asking; finished means really finished, clears once main reads the report, names the task
- Manager: a "while you were away" line sums up what happened since you last looked
- Manager: a job that failed in the last hour and a pane near its memory cap are needs
- Manager: the status line folds in the queue's running and held starts; decide on the Queues section
- Manager: the selected row's detail shows in a preview column on the right
- Manager: Enter on a project opens its panes and worktrees in the preview, not under its row
- A gone session can be removed from the drawer's Sessions list into a Memory section, and resumed from there
- Main pane: a tested module splits the conversation into turns
- The drawer (Sessions & files) is resizable: drag its right edge or use keys, and its width is kept
- whole-path.test.ts skips Windows with a bare it.runIf, unlike its heavy-runs twin
- The window's lookup never matches a Shift-too key pressed in the renderer
- project open refuses a folder name two known projects share, instead of picking one silently
- A card's pull request opens even when main has not asked gh about it since the restart
- Manager preview: a failed job's row shows the end of its log
- Tests: replace fixed sleeps with until() and ban them with an eslint rule
- Alt+F toggles fast mode instead of zooming the pane from any Claude screen
- Queues screen names a job in a project's configured worktrees folder by its project
- Main pane: a summary view, on by default, with a key back to the full transcript
- Keys: Alt+N and Alt+O on a Claude screen shadow the pane keys bound to them
- Lint: hold workflow-rule-6's Windows skip spellings with an eslint rule
- Main pane: worker reports that arrive together fold into one summary row
- /copy and the context popup split turns at a worker's notice, as the summary view does

### What's Changed
* Manager status line shows the usage-limit hold and the starts a gate holds by @naeemba in https://github.com/naeemba/dashboard/pull/702
* Needs notice: chime only for asking, finished on main's stop verdict by @naeemba in https://github.com/naeemba/dashboard/pull/699
* Manager: a while-you-were-away line sums up what happened since you last looked by @naeemba in https://github.com/naeemba/dashboard/pull/700
* List a failed job and a pane near its memory cap in Needs you by @naeemba in https://github.com/naeemba/dashboard/pull/701
* Status line unfolds the queue's waiting and running starts and jobs by @naeemba in https://github.com/naeemba/dashboard/pull/706
* Show the selected manager line's detail in a preview column by @naeemba in https://github.com/naeemba/dashboard/pull/703
* Manager: Enter on a project walks its panes and worktrees in the preview by @naeemba in https://github.com/naeemba/dashboard/pull/708
* Drawer: a gone session moves into a Memory tool, keeping its last report, and resumes from there by @beny1993 in https://github.com/naeemba/dashboard/pull/705
* Split the Claude screen's conversation into turns by @naeemba in https://github.com/naeemba/dashboard/pull/707
* The drawer is resizable: drag its right edge or Alt+= / Alt+-, and its width is kept by @beny1993 in https://github.com/naeemba/dashboard/pull/704
* Skip Windows in whole-path.test.ts through posixDriveLettersOnly by @naeemba in https://github.com/naeemba/dashboard/pull/710
* Match Shift-too keys pressed in the window by @naeemba in https://github.com/naeemba/dashboard/pull/711
* Refuse a project name two open or recent folders could go by by @naeemba in https://github.com/naeemba/dashboard/pull/713
* A card's pull request opens without a gh answer since the restart by @naeemba in https://github.com/naeemba/dashboard/pull/714
* Show the end of a failed job's log in the manager's preview by @naeemba in https://github.com/naeemba/dashboard/pull/716
* Wait on what tests wait for, and refuse a fixed sleep in a test by @naeemba in https://github.com/naeemba/dashboard/pull/717
* Leave Alt+F to the pane zoom on a Claude screen; fast mode is Alt+Shift+F by @naeemba in https://github.com/naeemba/dashboard/pull/719
* Name a job in a project's worktrees setting folder by its project by @naeemba in https://github.com/naeemba/dashboard/pull/715
* Open the Claude screen on a summary view, with Alt+V back to the full transcript by @naeemba in https://github.com/naeemba/dashboard/pull/718
* Leave Alt+O and Alt+N to the pane keys on a Claude screen by @naeemba in https://github.com/naeemba/dashboard/pull/722
* Refuse a bare Windows skip in a main test with lint by @naeemba in https://github.com/naeemba/dashboard/pull/721
* Fold worker reports that wake main together into one summary row by @naeemba in https://github.com/naeemba/dashboard/pull/723
* Split turns for /copy and the context popup where the summary view does by @naeemba in https://github.com/naeemba/dashboard/pull/724


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.83.0...v2.84.0

## v2.83.0 (2026-12-22)

### What's new

- A running task in the Claude screen's Tasks strip can be stopped by the person
- A pane that needs Benyamin plays a sound and shows a small notice at the top right
- The project browser opens local files: an .html with its relative images, an image, or a folder of images as a gallery
- A project chooses where its worktrees go, for example <repo>/.worktrees
- Sessions in the drawer show each session's state as a coloured dot

### What's Changed
* Task panel: a running row's ✕ stops it; all but a shell command or a Monitor ask first by @beny1993 in https://github.com/naeemba/dashboard/pull/694
* Panes: a pane that needs you chimes and is named at the top right; tabs mark done green by @beny1993 in https://github.com/naeemba/dashboard/pull/697
* Browser: open a local .html with its relative files, an image, or a folder of images as a gallery by @beny1993 in https://github.com/naeemba/dashboard/pull/693
* A project chooses where its worktrees go: projects.yaml worktrees by @beny1993 in https://github.com/naeemba/dashboard/pull/696
* Sessions in the drawer show each session's state as a coloured dot by @beny1993 in https://github.com/naeemba/dashboard/pull/698


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.82.0...v2.83.0

## v2.82.0 (2026-12-21)

### What's new

- Manager: an opened project's pane rows sit under the wrong column headers
- The Files view shows a PDF in Chromium's viewer instead of "This file is binary"
- Alt+J/K move between panes again; the Claude screen walks its conversation with Alt+Up/Down
- Manager: the market cards move to one line at the page's foot beside the version
- Manager: one status line replaces the overview tiles, led by the week's spend against the cap
- project open finds an open project when projects.yaml does not exist
- Warn when node is not on the PATH the app read from the login shell
- A card says who is working on it: the person and their agent
- Manager: a pull request whose checks failed is a need in "Needs you"
- Redesign the manager page
- Manager: z snoozes a need until its state changes or an hour passes
- Manager: each project's row becomes a fleet row of workers, cards and pull requests

### What's Changed
* Line the manager's column names up over their own cells by @naeemba in https://github.com/naeemba/dashboard/pull/684
* Show a PDF in the Files view in Chromium's viewer by @naeemba in https://github.com/naeemba/dashboard/pull/683
* Walk the Claude screen's conversation on Alt+Up/Down, leaving Alt+J/K to the panes by @naeemba in https://github.com/naeemba/dashboard/pull/687
* Move the market cards to one line at the manager page's foot by @naeemba in https://github.com/naeemba/dashboard/pull/686
* Manager: one status line replaces the overview tiles, led by the week against the budget cap by @naeemba in https://github.com/naeemba/dashboard/pull/690
* fix(projects): find an open or recent project by name when projects.yaml does not exist by @moharnadreza in https://github.com/naeemba/dashboard/pull/681
* Warn when node is not on the login shell's PATH by @moharnadreza in https://github.com/naeemba/dashboard/pull/682
* updates: the status bar says a download is under way by @beny1993 in https://github.com/naeemba/dashboard/pull/685
* A card's pull request whose checks failed is a need in Needs you by @naeemba in https://github.com/naeemba/dashboard/pull/691
* A card says who is working it: the person and their agent by @beny1993 in https://github.com/naeemba/dashboard/pull/689
* Snooze a Needs you row with Z until it changes or an hour passes by @naeemba in https://github.com/naeemba/dashboard/pull/692
* Make each manager project row a fleet line by @naeemba in https://github.com/naeemba/dashboard/pull/695

### New Contributors
* @moharnadreza made their first contribution in https://github.com/naeemba/dashboard/pull/681

**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.81.0...v2.82.0

## v2.81.0 (2026-12-20)

### What's new

- The file viewer cuts off long and right-to-left lines past its edge
- Three tests skip Windows with a bare it.skipIf instead of a windows-skips name
- The board's card view is wider and shows a card's data in a readable layout
- A Files view with tabs replaces the pop-up file viewer, keeping each project's open files and places
- The Explorer's filter searches the whole project, not only the folders already open
- Explorer lists folders before files in each folder
- Explorer icons by file type and open/closed folders, coloured
- Explorer: gitignored and dot files look different, with settings to show or hide each

### What's Changed
* Wrap long lines in the file viewer and lay each out by its own direction by @naeemba in https://github.com/naeemba/dashboard/pull/672
* Skip Windows through windows-skips names in the last bare skipIf tests by @naeemba in https://github.com/naeemba/dashboard/pull/673
* The board's card window is wider, with labelled fields and Markdown notes by @naeemba in https://github.com/naeemba/dashboard/pull/676
* A Files view of tabs replaces the pop-up file viewer, kept per project by @naeemba in https://github.com/naeemba/dashboard/pull/677
* The Explorer's filter searches the whole project, not only the folders already open by @naeemba in https://github.com/naeemba/dashboard/pull/675
* List each Explorer folder's folders before its files, in natural order by @naeemba in https://github.com/naeemba/dashboard/pull/678
* Explorer icons show a file's type in its theme colour and a folder open or closed by @naeemba in https://github.com/naeemba/dashboard/pull/679
* Explorer slants dot files and hides ignored or dot files by setting or key by @naeemba in https://github.com/naeemba/dashboard/pull/680


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.80.0...v2.81.0

## v2.80.0 (2026-12-20)

### What's new

- Explorer lists every file like VS Code's, and the viewer opens any file, secrets included

### What's Changed
* Explorer lists every file a folder at a time; the viewer opens any file by @naeemba in https://github.com/naeemba/dashboard/pull/670


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.79.0...v2.80.0

## v2.79.0 (2026-12-19)

### What's new

- After a release or rebuild the app asks before restarting onto the new build, never restarts by itself
- A restart onto a new build leaves sudo working in the app's terminals
- job run takes any heavy command; one it does not know as a check is judged by auto mode, not pre-approved
- The Claude screen's user message spans the screen's width, with no empty block beside it
- Research: how the board's card files should be stored, named and laid out
- A click or Enter on a board card opens the card's window, with its comments, instead of its title box
- CI's board check passes a stacked pull request: it compares the board with main, not with the PR's base branch
- The review brief passes pr-loop the PR number bare, not wrapped in quotes
- screenshot.mjs can type a prompt and set the window width, so a PR can show the Claude screen mid-task
- Hidden workers' corner buttons stay clickable over a zoomed pane
- The drawer becomes an activity bar: Sessions and an Explorer of every project file, any file opening in the viewer
- File paths in the Claude screen's messages are links that open the file in the viewer
- The board writes cards as Markdown named <id8>-<slug>.md, finished ones archived by month, and converts the old JSON cards
- A file link with :line opens the viewer scrolled to that line, highlighted
- The board reads cards stored as Markdown with YAML front matter, beside today's JSON (reader only, nothing writes it yet)
- project set --base can name the remote, not only the branch
- The Claude screen's running-tasks list above the input reads as a tidy list, not raw shell lines
- Ctrl+P opens a quick-open box that finds a project file by name and opens it in the viewer
- pr land and pr wait survive a moved base and a CI run queued behind one runner
- Settings saves from the window can put back a stale --remote host
- RTL blocks in the chat: a ```rtl fence (like ```paste) that renders Persian/Arabic text right-to-left, with copy buttons
- Background-task test fixture does not match the session's stream
- The prompt box's @ file list ranks files apart from quick open's rankFiles

### What's Changed
* Restart onto a new install only on the person's yes, through dashboard app restart by @naeemba in https://github.com/naeemba/dashboard/pull/647
* Restart on Linux without the no-new-privileges flag, so sudo works by @naeemba in https://github.com/naeemba/dashboard/pull/648
* Take any command that ends in job run; auto mode judges one that is no known check by @naeemba in https://github.com/naeemba/dashboard/pull/649
* Chat: a message you sent runs the whole width of its box by @naeemba in https://github.com/naeemba/dashboard/pull/650
* Enter and a click open a card's window; t edits its title by @naeemba in https://github.com/naeemba/dashboard/pull/651
* CI's board, version and README checks compare with main's merge base, not the PR's base by @naeemba in https://github.com/naeemba/dashboard/pull/657
* Pass pr-loop the bare pull request number in the review brief by @naeemba in https://github.com/naeemba/dashboard/pull/661
* The screenshot script types text, waits and narrows the page by @naeemba in https://github.com/naeemba/dashboard/pull/659
* The drawer becomes a strip of tools: Sessions, and an Explorer of every project file by @naeemba in https://github.com/naeemba/dashboard/pull/653
* File paths in the Claude screen's messages open the file in the viewer by @naeemba in https://github.com/naeemba/dashboard/pull/655
* Write cards as Markdown named by short id and title, archive finished ones by month by @naeemba in https://github.com/naeemba/dashboard/pull/662
* A file link naming a line opens the viewer on it, centred and marked by @naeemba in https://github.com/naeemba/dashboard/pull/660
* The board reads cards stored as Markdown with YAML front matter, beside JSON by @naeemba in https://github.com/naeemba/dashboard/pull/658
* project set --base <remote>/<branch> makes that remote the project's by @naeemba in https://github.com/naeemba/dashboard/pull/664
* Show Claude's running tasks as a panel with names, states and clocks by @naeemba in https://github.com/naeemba/dashboard/pull/652
* Ctrl+P opens a quick-open box that finds a project file by name by @naeemba in https://github.com/naeemba/dashboard/pull/654
* pr land survives a moved base and a re-merge, pr wait a queued run by @naeemba in https://github.com/naeemba/dashboard/pull/667
* Tell the window about settings main saves on its own by @naeemba in https://github.com/naeemba/dashboard/pull/666
* Draw Persian, Arabic and Hebrew text right to left, with an rtl paste box by @naeemba in https://github.com/naeemba/dashboard/pull/665
* Give the background-command test the listing the session really sends by @naeemba in https://github.com/naeemba/dashboard/pull/668
* Rank the @ file list through quick open's rankFiles by @naeemba in https://github.com/naeemba/dashboard/pull/669


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.78.0...v2.79.0

## v2.78.0 (2026-12-18)

### What's new

- start-task: one skill starts any ticket by proving it, planning it and only then building it

### What's Changed
* Start every ticket, shipped cards included, with one /start-task by @naeemba in https://github.com/naeemba/dashboard/pull/646


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.77.0...v2.78.0

## v2.77.0 (2026-12-16)

### What's new

- Research: T3 Code (open-source T3) vs Dashboard, and what to borrow
- A worker that hits the usage limit waits in the queue until it resets
- After a rebuild the app restarts itself on the new build, terminals included
- A worker's usage-limit hold reads only a fresh limit line and never outlasts 7 days

### What's Changed
* After a rebuild the app restarts itself on the new build, terminals included by @beny1993 in https://github.com/naeemba/dashboard/pull/644
* A worker that hits the usage limit waits in the queue until it resets by @beny1993 in https://github.com/naeemba/dashboard/pull/643
* A worker's usage-limit hold reads only a fresh limit line and never outlasts 7 days by @naeemba in https://github.com/naeemba/dashboard/pull/645


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.76.0...v2.77.0

## v2.76.0 (2026-12-15)

### What's new

- A second pnpm install takes the exec bit off node-pty's prebuilt spawn-helper
- Panes are resized, moved and reordered with the mouse
- A worker pane is named for the task main gave it
- A pane host from an older build is replaced on launch when it holds no shells
- Project tabs in the title bar are reordered by dragging them

### What's Changed
* Set node-pty's spawn-helper exec bit after every install by @naeemba in https://github.com/naeemba/dashboard/pull/639
* Panes are resized, moved and reordered with the mouse and by key by @beny1993 in https://github.com/naeemba/dashboard/pull/637
* Name a worker pane for the task main gave it by @beny1993 in https://github.com/naeemba/dashboard/pull/638
* Replace a pane host of an older build: quietly when empty, on asking when it holds shells by @beny1993 in https://github.com/naeemba/dashboard/pull/634
* Reorder project tabs by dragging them along the title bar by @beny1993 in https://github.com/naeemba/dashboard/pull/641


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.75.1...v2.76.0

## v2.75.1 (2026-12-15)

### What's new

- Plain terminals start in the installed app: node-pty finds its spawn-helper from app.asar.unpacked
- Cmd+= and Cmd+- zoom the whole window, Cmd+0 resets it
- Plain terminals start as login shells, so Homebrew tools like lazygit are found
- node-pty's spawn-helper loses its exec bit on install, in worktrees and maybe in the packaged app
- A warm pnpm cache restores node-pty without the spawn-helper exec bit
- Chat: a background Bash row reads poorly, and closing its popup opens a second one

### What's Changed
* Turn off pnpm's side-effects cache so a stale node-pty build is not restored by @naeemba in https://github.com/naeemba/dashboard/pull/635
* Chat: name a background command by its call, and close its sheet on a click beside by @naeemba in https://github.com/naeemba/dashboard/pull/636


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.75.0...v2.75.1

## v2.75.0 (2026-12-15)

### What's Changed
* Plain terminals start in the installed app: node-pty finds spawn-helper from app.asar.unpacked by @beny1993 in https://github.com/naeemba/dashboard/pull/629
* Cmd+=, Cmd+- and Cmd+0 zoom the whole window, kept across restarts by @beny1993 in https://github.com/naeemba/dashboard/pull/630
* Give node-pty's prebuilt spawn-helper its exec bit in the pnpm patch by @beny1993 in https://github.com/naeemba/dashboard/pull/632
* Plain terminals start as login shells; main runs gh on the login shell's PATH by @beny1993 in https://github.com/naeemba/dashboard/pull/631

### New Contributors
* @beny1993 made their first contribution in https://github.com/naeemba/dashboard/pull/629

**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.74.0...v2.75.0

## v2.74.0 (2026-12-09)

### What's new

- Research: make the main pane readable and good-looking — notices and reports stop burying questions
- Main pane chat: fold worker reports, render notice markdown, quiet held notices, better typography
- Main's replies can be copied whole: as rich text (Jira) or as markdown (Notion, Slack)
- A project's browser tabs come back after a restart
- Heavy-run hand-back keeps 'time (' before a cd, returning an unbalanced job line
- Heavy-run guard reads a heredoc's body as commands and hands its text back as the job
- Command docs: Files list misses flags.ts and sleep.ts
- Shell guards: a mid-word quote and mv's joined target folder get past them (#534)
- Notify hooks of a kept worker send a pane id that may be another project's after a restart (#435)
- pull-request-program uses readOnce instead of its hand-rolled lazy promise (#462)

### What's Changed
* Chat: fold worker reports, draw notice markdown, quiet held notices, better typography by @naeemba in https://github.com/naeemba/dashboard/pull/621
* Chat: paste boxes, each copied as rich text or markdown by @naeemba in https://github.com/naeemba/dashboard/pull/622
* Browser: a project's own tabs come back after a restart by @naeemba in https://github.com/naeemba/dashboard/pull/623
* Heavy-run hand-back: a cd behind `time (` comes back balanced by @naeemba in https://github.com/naeemba/dashboard/pull/624
* Heavy-run guard: a heredoc's body is text, never a run by @naeemba in https://github.com/naeemba/dashboard/pull/625
* Command docs: name flags.ts in the Files list, delete the unused sleep.ts by @naeemba in https://github.com/naeemba/dashboard/pull/626
* Shared-tooling guard: test the mid-word-quote cp cases from #534 by @naeemba in https://github.com/naeemba/dashboard/pull/627


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.73.0...v2.74.0

## v2.73.0 (2026-12-09)

### What's new

- The review prompt can say what each round fixed: it reads the commits the loop names
- A running main is told what an update added, the tool descriptions name the new verbs, and worker defaults have a command
- workers.model: a hand-written "none" is read as a model called none
- pane start --worktree takes --from <ref>, and a project names its worktree setup step
- A project's standing worker brief is appended to every pane start there
- A project says how to run its app in a worktree: a preview recipe work-card and the review prompt hand over
- A project's browser can go through a proxy, set from a command
- Browser docs: the file list misses page-loaded.ts and shot-size.ts
- Command docs: Files list misses pull-request-head.ts, base-moved.ts, workflow-triggers.ts
- /adopt-docs adds the union merge for history.md, and pr land merges the base itself when only those files conflict
- Small answers: the worktree refusal names the pane, board_show takes id, next-id is asked first

### What's Changed
* Review prompt says where each round's fixes are read by @naeemba in https://github.com/naeemba/dashboard/pull/609
* A running main is told what a new build added; workers --model and --effort set the defaults by @naeemba in https://github.com/naeemba/dashboard/pull/610
* A hand-written workers.model of none reads as no model by @naeemba in https://github.com/naeemba/dashboard/pull/611
* pane start --worktree takes --from <ref>; projects.yaml names a worktreeSetup by @naeemba in https://github.com/naeemba/dashboard/pull/612
* A project's .dashboard/worker-brief.md is added to every worker's instructions by @naeemba in https://github.com/naeemba/dashboard/pull/613
* Hand a project's preview recipe to a card's worker and its review by @naeemba in https://github.com/naeemba/dashboard/pull/614
* Show, set and clear the browser's proxy from the command by @naeemba in https://github.com/naeemba/dashboard/pull/615
* Browser docs: name page-loaded.ts, page-landings.ts and shot-size.ts by @naeemba in https://github.com/naeemba/dashboard/pull/616
* Command docs: name pull-request-head.ts, base-moved.ts and workflow-triggers.ts by @naeemba in https://github.com/naeemba/dashboard/pull/617
* /adopt-docs adds the union merge for history.md to .gitattributes by @naeemba in https://github.com/naeemba/dashboard/pull/619
* Small answers: worktree refusal names the agent, board_show takes id, next-id asked first, browser query where it is read by @naeemba in https://github.com/naeemba/dashboard/pull/620


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.72.0...v2.73.0

## v2.72.0 (2026-12-08)

### What's new

- job run answers: the verdict is the last line too, a subagent is told the --wait form, and --wait is not backgrounded
- A worker's build report reaches main before its review starts in the pane
- No second review of a pull request whose loop finished when only merges from the base came since
- Heavy-run guard hand-back keeps a cd that sat inside parentheses
- browser open and go say when the page failed to load, can answer with the read, and take the tab as they print it
- The usage cap holding the queue is said once, to main and on the status bar, with how far over it is
- A worker updates README.md before it opens a pull request that changes what a person runs or sees
- browser type works on the focused element, so text goes into an editor without a ref
- Information-only notices don't wake main: they ride along with its next turn

### What's Changed
* Job results end on their verdict; the guard keeps a wait's answer whole by @naeemba in https://github.com/naeemba/dashboard/pull/599
* A worker's report reaches main when its review starts in the pane seconds after it by @naeemba in https://github.com/naeemba/dashboard/pull/600
* Read a merge of the base as seen when git only places an added block elsewhere by @naeemba in https://github.com/naeemba/dashboard/pull/602
* Heavy-run guard: a cd inside ( … ) or sh -c ends there in the hand-back by @naeemba in https://github.com/naeemba/dashboard/pull/601
* browser open and go say a failed load, read the page on asking, and take the tab as they print it by @naeemba in https://github.com/naeemba/dashboard/pull/604
* Say once when the usage cap holds the queue, with how far over it is by @naeemba in https://github.com/naeemba/dashboard/pull/605
* pnpm check runs CI's README check, and /work-card says to update README.md by @naeemba in https://github.com/naeemba/dashboard/pull/607
* browser type with no ref types into the focused element by @naeemba in https://github.com/naeemba/dashboard/pull/606
* Information-only notices don't wake main: they ride along with its next turn by @naeemba in https://github.com/naeemba/dashboard/pull/608


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.71.0...v2.72.0

## v2.71.0 (2026-12-07)

### What's new

- pr create runs gh in the worktree it was called from, not the main checkout
- Catch release stoppers at pull request time: the README check, and a command bundle that cannot load under node
- Browser: a tab an agent holds scrolls, loads and answers when it is not the visible one
- Research: where the sessions burn tokens, and what the app or a tool could do in code instead
- pr land and pr wait answers: a kept pane is said, no fixed minute without CI, and a failed check names what failed
- Workers start without the plugins, synced skills and claude.ai connectors no worker used: about 10k tokens off every worker's prefix and 7k off each subagent's
- Heavy-run guard: a run over a few named paths is targeted, a literal variable is read, and the refusal prints the form that passes
- One script takes the app's pull request screenshots: stage, launch, dismiss What's new, shoot, tear down
- A worker report keeps its head: the done notice and pane report stop cutting the outcome off
- browser eval: the time a script gets is said and settable, each eval has its own scope, and a short answer comes inline
- A main past 150k tokens is compacted after 50 idle minutes, while its cache is still warm, so the next wake rewrites about 45k tokens, not all of it
- One setting runs every worker, review round and subagent on a chosen model; left unset, each stage keeps its own default
- job run takes a chain with one heavy part, and says "run it yourself" for a check it does not know
- The markdown width check can rewrap: a --fix the failure line names
- Main can change a running worker's model: pane send of a slash command reaches the worker as that command, and pane model <id> <name> switches a screen

### What's Changed
* pr create runs gh in the worktree it was called from, not the main checkout by @naeemba in https://github.com/naeemba/dashboard/pull/581
* Catch release stoppers at pull request time: the README check and command bundles requiring electron by @naeemba in https://github.com/naeemba/dashboard/pull/582
* Browser: each held tab gets a pixel of its own, and eval says when a tab draws no frame by @naeemba in https://github.com/naeemba/dashboard/pull/584
* pr land and pr wait: a kept pane in the verdict, no minute's wait where no CI is coming, a failed check as its tests by @naeemba in https://github.com/naeemba/dashboard/pull/585
* Workers start without the claude.ai connectors, synced skills and two unused plugins by @naeemba in https://github.com/naeemba/dashboard/pull/587
* Heavy-run guard: a few named paths are targeted, a literal variable is read, the refusal names what tripped it by @naeemba in https://github.com/naeemba/dashboard/pull/583
* One script takes a pull request's screenshots of the app: stage, launch, shoot both themes, push, tear down by @naeemba in https://github.com/naeemba/dashboard/pull/590
* A worker's report keeps its head: notices and pane views cut in the middle, pane report prints it whole by @naeemba in https://github.com/naeemba/dashboard/pull/592
* browser eval: --timeout gives the script its time, each script its own scope, a short answer comes inline by @naeemba in https://github.com/naeemba/dashboard/pull/589
* An idle main over 150k tokens is compacted while its cache is warm, or before the next notice once cold by @naeemba in https://github.com/naeemba/dashboard/pull/593
* One setting runs every worker, review round and subagent on a chosen model by @naeemba in https://github.com/naeemba/dashboard/pull/595
* job run takes a targeted check beside a whole one, and a project with no known check is told so by @naeemba in https://github.com/naeemba/dashboard/pull/598
* The markdown width check rewraps: --fix, named in each long line it prints by @naeemba in https://github.com/naeemba/dashboard/pull/597
* pane model moves a running worker onto another model; pane send asks no report of /model, /effort, /fast by @naeemba in https://github.com/naeemba/dashboard/pull/594


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.70.0...v2.71.0

## v2.70.0 (2026-12-07)

### What's new

- pane start and board ship take --model, --effort and --mode for the worker they start
- Usage is clickable: a popup with every usage figure, per model (Fable, Opus, Sonnet) and per window

### What's Changed
* pane start, pane run and board ship take --model, --effort and --mode by @naeemba in https://github.com/naeemba/dashboard/pull/578
* Usage popup: every plan window per model, the budget and tokens by project, from the plan meters or Alt+Q by @naeemba in https://github.com/naeemba/dashboard/pull/579
* README: worker model, effort and mode options; the usage popup by @naeemba in https://github.com/naeemba/dashboard/pull/580


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.69.1...v2.70.0

## v2.69.1 (2026-12-06)

### What's Changed
* Command bundles load again: move the browser file folder out of browser-page by @naeemba in https://github.com/naeemba/dashboard/pull/577


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.69.0...v2.69.1

## v2.69.0 (2026-12-06)

### What's new

- pane send answers typed when the pane's session is being replaced, and the text is lost
- Heavy-run guard: say the edits did not run, tell subagents about the queue, settle per-file loops, agree with job run
- Work in another project goes through that project's main session, which reports back
- Browser forms: snapshot shows required, invalid, section and dialogs; upload catches a file input made on click
- Refusal and output wording: idle pane holding a worktree, budget gate next step, board --help, board show --brief
- Browser eval: inline code, awaits a Promise, waits on a condition; read loads lazy content; clipboard writes work
- Parallel worktree workers on a project without pull requests race on main
- recordFriction has no row in the actions inventory
- pr land retries a merge refused only because board commits moved the base
- ship and review into a worktree an idle pane holds say so, not 'has an agent at work'
- Browser has a back button beside the address bar
- Shell guards read the line with a real shell parser instead of hand-rolled word splitting
- Guards read a nested shell body as the outer shell hands it on
- Heavy-run guard treats a test runner rooted at / or $HOME as a whole suite
- Guards cut a wrapper's quoted value with a space as two words
- browser read warns when the page text is suspiciously short, pointing at --scroll
- browser screenshot --full warns when the page is too tall to read once shrunk
- Browser snapshot reaches forms in iframes, including frames from another site
- browser read --find returns only the sections of the page that match
- browser click and type answer what changed, and snapshot takes a region
- Shell guards: readers outside the shared loops still match the raw line
- Guards do not expand the Windows home folder ($USERPROFILE, $env:USERPROFILE, %USERPROFILE%)
- Shell guards: the last three raw-line readers (redirect into the installed app, cgroup write, pwsh $'-c')
- Guards: an upper-case .EXE (CMD.EXE, PowerShell.EXE) hides a Windows shell

### What's Changed
* Refuse pane send while a review is replacing the pane's session by @naeemba in https://github.com/naeemba/dashboard/pull/548
* Heavy-run guard: say the edits did not run, refuse per-file loops, tell subagents the queue, agree with job run by @naeemba in https://github.com/naeemba/dashboard/pull/549
* Work in another project goes through that project's main by @naeemba in https://github.com/naeemba/dashboard/pull/550
* Browser forms: snapshot shows sections, required and invalid; upload answers a button's file chooser by @naeemba in https://github.com/naeemba/dashboard/pull/551
* Refusal and output wording: idle pane holding a worktree, run's next step, board help and show --brief, feedback over several ids by @naeemba in https://github.com/naeemba/dashboard/pull/552
* Browser eval: inline code, awaited promises, --until, --timeout, --out; read scrolls lazy content by @naeemba in https://github.com/naeemba/dashboard/pull/553
* Tell a --worktree worker who else is at work in the project's worktrees by @naeemba in https://github.com/naeemba/dashboard/pull/554
* docs(actions): inventory row for recordFriction by @naeemba in https://github.com/naeemba/dashboard/pull/555
* pr land merges again when only board commits moved the base by @naeemba in https://github.com/naeemba/dashboard/pull/556
* ship and review into a worktree an idle pane holds say so, as pane run does by @naeemba in https://github.com/naeemba/dashboard/pull/557
* Browser: back, forward and reload buttons beside the address bar by @naeemba in https://github.com/naeemba/dashboard/pull/559
* Shell guards cut words at bash's blanks and read $'…' as bash does by @naeemba in https://github.com/naeemba/dashboard/pull/558
* Guards dequote a cmd or PowerShell body as bash hands it on by @naeemba in https://github.com/naeemba/dashboard/pull/562
* Heavy-run guard treats a test runner rooted at /, home or /tmp as heavy by @naeemba in https://github.com/naeemba/dashboard/pull/561
* Guards cut a wrapper's quoted value with a space as one word by @naeemba in https://github.com/naeemba/dashboard/pull/564
* browser read: note a short read of a tall page and point at --scroll by @naeemba in https://github.com/naeemba/dashboard/pull/565
* browser screenshot --full: say when the page is too tall to read once shrunk by @naeemba in https://github.com/naeemba/dashboard/pull/567
* Browser snapshot reaches forms in iframes, a frame from another site included by @naeemba in https://github.com/naeemba/dashboard/pull/566
* browser read --find: print only the blocks of the page that match by @naeemba in https://github.com/naeemba/dashboard/pull/568
* browser: click, type and press answer what changed; snapshot takes --selector or --near by @naeemba in https://github.com/naeemba/dashboard/pull/569
* Shell guards: read find's -delete, -fprint, -exec end and open -a from the words bash hands the verb by @naeemba in https://github.com/naeemba/dashboard/pull/570
* Shell guards: read the Windows home folder and PowerShell/cmd removals and moves by @naeemba in https://github.com/naeemba/dashboard/pull/571
* Shell guards: read redirects into the app or a cgroup.procs, and a Windows shell's -c, from the words bash hands them by @naeemba in https://github.com/naeemba/dashboard/pull/572
* Shell guards: read a Windows shell's .exe suffix in any case by @naeemba in https://github.com/naeemba/dashboard/pull/574
* README: browser buttons and agent verbs, cross-project work via its main, pr land past board commits, board show --brief, job loops by @naeemba in https://github.com/naeemba/dashboard/pull/576


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.68.0...v2.69.0

## v2.68.0 (2026-12-04)

### What's new

- Release: keep re-running a leg GitHub gave no runner until it builds, capped
- A review whose agent dies before the loop finishes is restarted once at re-review, then main is told
- Read a quoted --target-directory="…" value in the shell write reader
- One reader of nested shell commands for every guard
- One set of failure matchers for pnpm check and the job-finished message
- The queues screen reads at a glance: status icons, project and worktree names, grouped by state
- Interpolate LONGEST_BASH_MS in the three prompts that spell out 600000
- Feedback tab polish: filter chips, local time, width
- docs next-id verb for the next free decision or rule id
- Heavy-run guard reads wrappers through the shared reader; backslash and quoted verbs
- Feedback triage: link an entry to a card, tick it handled, see only what is new
- Release keeps the README current with what the release changes
- Friction log fixes from its first day: levels, duplicates, demo kills, package build, folder runs

### What's Changed
* Release: publish without a leg GitHub gave no runner, and re-run it until it builds by @naeemba in https://github.com/naeemba/dashboard/pull/531
* Restart a review whose agent dies before its loop finishes, once, at re-review by @naeemba in https://github.com/naeemba/dashboard/pull/532
* Shell guards: read a quoted --target-directory="…" folder by @naeemba in https://github.com/naeemba/dashboard/pull/533
* One reader of nested shell commands for every guard by @naeemba in https://github.com/naeemba/dashboard/pull/536
* One set of failure matchers for pnpm check and a job's Failed: block by @naeemba in https://github.com/naeemba/dashboard/pull/538
* Queues screen reads at a glance: groups, two-line rows, relative times by @naeemba in https://github.com/naeemba/dashboard/pull/535
* Prompts read the Bash ceiling from LONGEST_BASH_MS by @naeemba in https://github.com/naeemba/dashboard/pull/539
* Feedback section: filter chips, local time, rows span the section by @naeemba in https://github.com/naeemba/dashboard/pull/540
* Add docs next-id: the next docs id free on the base branch and in open pull requests by @naeemba in https://github.com/naeemba/dashboard/pull/541
* Guards read wrappers, quoted verbs and backslash escapes through one reader by @naeemba in https://github.com/naeemba/dashboard/pull/542
* Feedback triage: link an entry to a card, tick it handled, see only what is new by @naeemba in https://github.com/naeemba/dashboard/pull/544
* Release stops when the README did not follow user-facing changes; README caught up to 2.67 by @naeemba in https://github.com/naeemba/dashboard/pull/546
* Friction log fixes from its first day: levels, duplicates, demo kills, package build, folder runs by @naeemba in https://github.com/naeemba/dashboard/pull/547


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.67.0...v2.68.0

## v2.67.0 (2026-12-03)

### What's new

- Research: a review loop running past a worker's memory cap, and who resumes it
- Research: what agents still do by hand that the app could do for them
- board in a worktree of a project whose board is not committed reads the checkout's board
- A worker pane cannot change the shared tooling under ~/.claude
- Job-finished message lists what failed
- A whole test run in a subshell or through xargs goes to the job queue, and an agent's vitest runs two workers
- Deliver a worker's last message to main when its turn ends
- job run: drop a NODE_OPTIONS heap, and resolve a relative cd from the worktree root
- Worker prompt carries the card and any in-flight overlap
- Every screen and popup reads well under a user theme such as Catppuccin Mocha
- Board and shared-tooling guards: catch writes through xargs, find -exec and time
- job run --wait: a workflow subagent can wait on its job instead of polling
- release.sh re-runs a runnerless macOS leg once
- App does the review loop's draft and 'started' comment
- Guard registers a lone whole test run as a job itself and answers 'registered jN'
- Friction log: the app records what agents run into, and agents can send feedback

### What's Changed
* board: a worktree with no .dashboard works on its checkout's board by @naeemba in https://github.com/naeemba/dashboard/pull/516
* Refuse a worker's writes to ~/.claude and the folders its links point at by @naeemba in https://github.com/naeemba/dashboard/pull/515
* Lead a job's result with what its log says failed by @naeemba in https://github.com/naeemba/dashboard/pull/518
* A whole test run in a subshell or through xargs goes to the job queue, and an agent's vitest runs two workers by @naeemba in https://github.com/naeemba/dashboard/pull/517
* Hand main a finished worker's last message as its report by @naeemba in https://github.com/naeemba/dashboard/pull/519
* job run drops a NODE_OPTIONS heap, and tries a cd from the worktree's top by @naeemba in https://github.com/naeemba/dashboard/pull/520
* Ship prompt carries the card and what else is in flight by @naeemba in https://github.com/naeemba/dashboard/pull/521
* Every screen reads well under a user theme such as Catppuccin Mocha by @naeemba in https://github.com/naeemba/dashboard/pull/523
* Read writes behind time, stdbuf, xargs and find -exec in the board and shared-tooling guards by @naeemba in https://github.com/naeemba/dashboard/pull/522
* job run --wait: a workflow subagent waits on its job in its call by @naeemba in https://github.com/naeemba/dashboard/pull/525
* release.sh re-runs a runnerless macOS leg once by @naeemba in https://github.com/naeemba/dashboard/pull/528
* App marks a GitHub review's draft and posts its start comment by @naeemba in https://github.com/naeemba/dashboard/pull/527
* Guard registers a lone whole run with the job queue itself by @naeemba in https://github.com/naeemba/dashboard/pull/529
* Friction log: the app records what agents run into, and agents can send feedback by @naeemba in https://github.com/naeemba/dashboard/pull/530


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.66.0...v2.67.0

## v2.66.0 (2026-12-01)

### What's new

- Keep the remembered main conversation when Claude fails to launch
- The manager shows the pane start queue and the job queue across every project
- A job shows in the Claude screen as a status card: waiting, running, passed or failed, its output a click away

### What's Changed
* Keep the remembered main conversation when Claude fails to launch by @naeemba in https://github.com/naeemba/dashboard/pull/512
* The manager shows the pane start queue and the job queue across every project by @naeemba in https://github.com/naeemba/dashboard/pull/513
* Draw a job on the Claude screen as a live status card by @naeemba in https://github.com/naeemba/dashboard/pull/514


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.65.1...v2.66.0

## v2.65.1 (2026-12-01)

### What's Changed
* Stage the package under out/, so a pane's TMPDIR no longer empties app.asar.unpacked by @naeemba in https://github.com/naeemba/dashboard/pull/511


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.65.0...v2.65.1

## v2.65.0 (2026-12-01)

### What's new

- A job registration with a heap flag or a build's env var is refused, and the agent registers it again
- A pane's temp folder path is long enough to break unix sockets made under it

### What's Changed
* A job takes a plain VAR=value and type-check:backend, names the heap when it refuses NODE_OPTIONS, refuses a cd to a missing folder by @naeemba in https://github.com/naeemba/dashboard/pull/509
* Run the test suite's temporary folder in /var/tmp, so its sockets fit in a pane by @naeemba in https://github.com/naeemba/dashboard/pull/510


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.64.0...v2.65.0

## v2.64.0 (2026-11-30)

### What's new

- Worker panes run without Claude Code's TypeScript language server, or share one
- Each pane's temp folder lives on disk, not in the RAM-backed /tmp
- Jobs give node a heap that fits their memory cap
- Heavy runs that got past the job guard in the first day
- An agent pane over its memory share is stopped fast, not swapped until the whole machine stalls

### What's Changed
* Start workers without Claude Code's language-server plugins by @naeemba in https://github.com/naeemba/dashboard/pull/505
* Each pane's temporary folder lives on disk, not in the RAM-backed /tmp by @naeemba in https://github.com/naeemba/dashboard/pull/504
* Give node a heap that fits its scope's memory cap by @naeemba in https://github.com/naeemba/dashboard/pull/506
* Read a workspace flag's value and several folders as a heavy run by @naeemba in https://github.com/naeemba/dashboard/pull/507
* Kill a capped scope at its cap instead of swapping it past a high mark by @naeemba in https://github.com/naeemba/dashboard/pull/508


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.63.0...v2.64.0

## v2.63.0 (2026-11-30)

### What's new

- False 'stopped without sending you a report' after a report read seconds before (third time)
- Never start a review on a pull request that is already merged or closed
- Stall warning: no 'paused 30 minutes' for a worker waiting on CI
- Research: a box for each pane and a job runner outside it for heavy commands
- Main is told when a review starts, and what holds one that has not
- pr land and pr wait: a pull request no workflow runs on is merged, not refused
- Workers use the app's browser even when a project's own docs or brief say Claude in Chrome
- Agent scopes: OOMPolicy=continue, so one out-of-memory job no longer kills the whole pane
- pr ready refuses a pull request GitHub reports as conflicting
- Command answers: ship names its pane, pane queue <id> says where it went, pr comment takes --body-file
- Port ranges are leased per pane, not derived from its place
- Each pane gets its own port range in its environment
- board set takes --title, so a card can be renamed
- A terminal agent pane that dies tells main why, whatever the cause
- Panes on one machine: test runs wait instead of refusing, and each pane gets its own port
- App watchdog: interrupt and resume a turn whose model request has had no answer for 15 minutes
- Cap each pane's CPU and memory
- A signal-killed pane is logged as a clean exit (code 0)

### What's Changed
* Hear a worker's report from main's prompt hook, so one read mid-turn is not told as no report by @naeemba in https://github.com/naeemba/dashboard/pull/489
* Never start a review on a pull request that is already merged or closed by @naeemba in https://github.com/naeemba/dashboard/pull/487
* A pause only on the worker's own CI waits has no 30-minute ceiling by @naeemba in https://github.com/naeemba/dashboard/pull/490
* Tell main when a review starts, and what holds one by @naeemba in https://github.com/naeemba/dashboard/pull/491
* pr land and pr wait: a pull request no workflow runs on is merged, and skipped-only checks are no run by @naeemba in https://github.com/naeemba/dashboard/pull/488
* Workers use the app's browser even when a brief or the project's docs say Claude in Chrome by @naeemba in https://github.com/naeemba/dashboard/pull/492
* pr ready refuses a pull request GitHub reports as conflicting by @naeemba in https://github.com/naeemba/dashboard/pull/494
* Capped scopes run OOMPolicy=continue, and an agent killed for memory is reported as that by @naeemba in https://github.com/naeemba/dashboard/pull/493
* Command answers: ship names its pane, pane queue <id> says where it went, pr comment takes --body-file by @naeemba in https://github.com/naeemba/dashboard/pull/496
* Each pane gets its own port range in its environment by @naeemba in https://github.com/naeemba/dashboard/pull/495
* board set takes --title, so a card can be renamed by @naeemba in https://github.com/naeemba/dashboard/pull/498
* Tell main of every terminal agent death, with its exit code and last printed lines by @naeemba in https://github.com/naeemba/dashboard/pull/499
* Heavy runs go through a machine-wide job queue the app runs by @naeemba in https://github.com/naeemba/dashboard/pull/497
* App watchdog: interrupt and resume a turn whose model request had no answer for 15 minutes by @naeemba in https://github.com/naeemba/dashboard/pull/501
* Box each agent at 3G/4G with per-project caps, and say when the box kills a command by @naeemba in https://github.com/naeemba/dashboard/pull/502
* Log a pane's end by its cause: a signal, the memory or the pane host lost, at warn by @naeemba in https://github.com/naeemba/dashboard/pull/503


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.62.0...v2.63.0

## v2.62.0 (2026-11-29)

### What's new

- pr wait and pr land name the commit whose checks they actually watched
- One card-id reader for every door: short ids work everywhere
- pane queue says why each entry waits, not only the first
- Browser: short eval answers inline, and full-page screenshots that capture the whole page
- Ship refusal names the uncommitted files, and research that writes files never runs in the main checkout
- Queue cap held: no fifth pane past workers.cap, and pane finish right after a Done move
- Route command-run-in-panes (Ctrl+Enter) to the command screen
- One pull request number parser with its refusal in board.ts
- Dialog letter keys ignore Caps Lock through one shared helper
- One worktree-busy predicate for pane run and ship, comparing real paths
- create-task publishes through the board sync core, not its own worktree loop
- Write settings.json atomically through replaceFile in every writer
- project.close stops scopes through stopOrWarn
- docs:read refusal built from the roots it checks
- Split editor hand-over answers into refused and failed
- Move settings-view finish() parsing into settings-rows with tests
- create-task reuses DEFAULT_PRIORITY, isTitle and noSuchPriority
- The queue starts reviews of open pull requests before new ships
- Move single-process modules out of src/shared
- One pane-id input and shared refusal texts across pane, browser and card actions
- Notify hooks send the project and resolve through livePane
- One memoised login-shell PATH
- One comment-blind callsOf for the call-pinning tests
- Move pane-input.ts to actions/input.ts
- host:connect answers { refused } or { joined }
- Main's CI fails the source scan test on input.test.ts and read-once.test.ts
- Drop unused action exports and correct actions-decision-3
- Tests that still fail only under load, despite the heavy-check lock
- Keep the pane failed hook from starting the app
- Hold pane run to the restart and budget gates like the queue
- Split chat-sessions.ts into preferences, channels and lifecycle
- Move the guard runner and hook-answer to src/main/workflow
- Needs-you reads main's stall state instead of its own 30-minute output rule
- One project-folder check for the doors that need a project's folder
- One flag reader for --name=value across pane, pr and board --project
- Split session-requests.ts along worktree matching and read-only lines
- Move wholePath to src/main/app/whole-path.ts
- Interpolate the default worker caps into the usage texts
- unqueue's field becomes queueId so 'id' means a pane
- Move main.ts inline decisions into tested modules
- One configFolder for settings.json and the packaged .env
- Build PANE_ADDRESS and DONE_REPORT from terminals.ts's pane-id pattern
- One restartPane for the Enter path and startEditor
- New-conversation key reuses refusedWhileWorking
- queue.test.ts hand-builds a board that test-board.ts already builds

### What's Changed
* pr wait and pr land name the commit whose checks they watched by @naeemba in https://github.com/naeemba/dashboard/pull/437
* One card-id reader for every door: short ids work everywhere by @naeemba in https://github.com/naeemba/dashboard/pull/438
* Browser: short eval answers inline, and full screenshots of a page still loading by @naeemba in https://github.com/naeemba/dashboard/pull/442
* pane queue says why each entry waits, not only the first by @naeemba in https://github.com/naeemba/dashboard/pull/439
* An untracked file stops no ship, and a dirty-checkout refusal names its files by @naeemba in https://github.com/naeemba/dashboard/pull/441
* Hold the worker cap: no fifth pane past workers.cap, and pane finish right after a Done move by @naeemba in https://github.com/naeemba/dashboard/pull/443
* One pull request reader owns the empty-clears rule and its refusal by @naeemba in https://github.com/naeemba/dashboard/pull/446
* Route Ctrl+Enter to the command screen by @naeemba in https://github.com/naeemba/dashboard/pull/445
* Dialog letter keys work with Caps Lock on, through one caselessKey by @naeemba in https://github.com/naeemba/dashboard/pull/448
* One worktree-busy predicate for pane run and ship, comparing real paths by @naeemba in https://github.com/naeemba/dashboard/pull/447
* create-task publishes through the board's sync core, not its own worktree loop by @naeemba in https://github.com/naeemba/dashboard/pull/449
* Write settings.json whole, through replaceFile, from every writer by @naeemba in https://github.com/naeemba/dashboard/pull/444
* Stop a closed project's scopes through stopOrWarn by @naeemba in https://github.com/naeemba/dashboard/pull/450
* Build the docs:read refusal from the roots and kinds it checks by @naeemba in https://github.com/naeemba/dashboard/pull/451
* Decide what a settings box's text means in settings-rows, under a test by @naeemba in https://github.com/naeemba/dashboard/pull/453
* Split the nvim hand-over answer into refused and failed by @naeemba in https://github.com/naeemba/dashboard/pull/452
* create-task asks board.ts for its default priority, title check and priority refusal by @naeemba in https://github.com/naeemba/dashboard/pull/454
* Start queued reviews ahead of queued ships and runs by @naeemba in https://github.com/naeemba/dashboard/pull/456
* Move single-process modules out of src/shared, and fail the next one by @naeemba in https://github.com/naeemba/dashboard/pull/457
* One pane-id check and one sentence each for a missing pane, a missing tab and an unknown card by @naeemba in https://github.com/naeemba/dashboard/pull/460
* Read a pane's own id as this run numbers it, for every command it sends by @naeemba in https://github.com/naeemba/dashboard/pull/455
* Read the login shell's PATH once for the whole app by @naeemba in https://github.com/naeemba/dashboard/pull/459
* Source scans read code through one comment-blind codeOf; key tests share readsKey by @naeemba in https://github.com/naeemba/dashboard/pull/458
* Move the actions' shared input checks to actions/input.ts by @naeemba in https://github.com/naeemba/dashboard/pull/467
* host:connect answers { refused } or { joined } by @naeemba in https://github.com/naeemba/dashboard/pull/465
* Read the isFilledText and readOnce scans through codeOf by @naeemba in https://github.com/naeemba/dashboard/pull/473
* Unexport the action symbols nothing else names, and guard against new ones by @naeemba in https://github.com/naeemba/dashboard/pull/468
* Tests wait on what they wait for, not on the machine's load by @naeemba in https://github.com/naeemba/dashboard/pull/461
* Hold pane run to the restart and budget gates the queue reads by @naeemba in https://github.com/naeemba/dashboard/pull/472
* Keep the pane failed hook from starting the app by @naeemba in https://github.com/naeemba/dashboard/pull/469
* Split chat-sessions.ts into preferences, channels and lifecycle by @naeemba in https://github.com/naeemba/dashboard/pull/471
* Move the board guard runner and hook-answer to src/main/workflow by @naeemba in https://github.com/naeemba/dashboard/pull/474
* Needs you reads main's stall state instead of its own 30-minute output rule by @naeemba in https://github.com/naeemba/dashboard/pull/475
* One project-folder check for the doors that need a page's folder by @naeemba in https://github.com/naeemba/dashboard/pull/477
* Read every typed flag as --name value or --name=value, through one reader by @naeemba in https://github.com/naeemba/dashboard/pull/476
* Split session-requests.ts along worktree matching and read-only lines by @naeemba in https://github.com/naeemba/dashboard/pull/478
* Move wholePath to src/main/app/whole-path.ts by @naeemba in https://github.com/naeemba/dashboard/pull/480
* Read the default worker caps from settings in the usage texts by @naeemba in https://github.com/naeemba/dashboard/pull/479
* Call unqueue's queue id queueId, so a command's id always names a pane by @naeemba in https://github.com/naeemba/dashboard/pull/481
* Move main.ts's inline decisions into tested modules by @naeemba in https://github.com/naeemba/dashboard/pull/482
* One configFolder for settings.json and the packaged .env by @naeemba in https://github.com/naeemba/dashboard/pull/483
* Build PANE_ADDRESS and DONE_REPORT from terminals.ts's pane-id pattern by @naeemba in https://github.com/naeemba/dashboard/pull/484
* Clear a dead pane when main says its new shell started by @naeemba in https://github.com/naeemba/dashboard/pull/466
* Refuse a change of conversation mid-turn in main's session actions by @naeemba in https://github.com/naeemba/dashboard/pull/464
* Build the default-column test boards with one shared boardWith by @naeemba in https://github.com/naeemba/dashboard/pull/485


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.61.0...v2.62.0

## v2.61.0 (2026-11-28)

### What's new

- Bring the README and its screenshots up to date
- Worker stop notices carry the worker's state, and worker reports stay short
- The command keeps working against the running app after a rebuild
- board review with a short card id gives the real refusal
- Work-card skill numbers new doc ids instead of writing -next
- pr wait and pr land stop reporting conflicts git merges cleanly
- A review blocked on a dirty worktree waits forever and tells nobody
- Work-card and browser skills: confirm the review started, and give long commands a timeout
- The review start never takes the worktree of a worker paused on its own checks
- A worker or main turn that ends on an API error is resumed by the app
- Stall warning ignores a worker waiting on its own background work, and lost background notices

### What's Changed
* Refresh the lockfile within the declared dependency ranges by @naeemba in https://github.com/naeemba/dashboard/pull/424
* Bring the README and its screenshots up to date by @naeemba in https://github.com/naeemba/dashboard/pull/425
* Worker notices carry the worker's state; worker reports stay short by @naeemba in https://github.com/naeemba/dashboard/pull/427
* Panes keep running the app's own commands after a rebuild by @naeemba in https://github.com/naeemba/dashboard/pull/426
* A short card id is made whole by the app's card actions, --after included by @naeemba in https://github.com/naeemba/dashboard/pull/429
* Work-card numbers a new docs id before its commit, not as -next by @naeemba in https://github.com/naeemba/dashboard/pull/430
* pr wait and pr land merge and push a conflict git merges cleanly by @naeemba in https://github.com/naeemba/dashboard/pull/428
* A review swap carries untracked files across and tells main of a long dirty wait by @naeemba in https://github.com/naeemba/dashboard/pull/431
* Main confirms a card's review started, and long commands get the longest background timeout by @naeemba in https://github.com/naeemba/dashboard/pull/432
* The review sweep never takes the worktree of a worker paused on its own checks by @naeemba in https://github.com/naeemba/dashboard/pull/434
* Resume a turn that ends on a transient API error by @naeemba in https://github.com/naeemba/dashboard/pull/433
* Name the tool call a stalled worker is in, and tell a silent machine once by @naeemba in https://github.com/naeemba/dashboard/pull/436


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.60.0...v2.61.0

## v2.60.0 (2026-11-27)

### What's new

- Pane queue keeps an entry whose card file briefly fails to parse
- Split main.ts along its seams before it takes more
- Worker panes deny permission prompts instead of waiting on them
- Workers popup shows the pane queue, with a withdraw key
- Flag a worker pane that has gone silent as stalled
- Update every dependency: patches first, then each minor and major with its changelog
- Project browser: send listed sites through a proxy, everything else direct
- Workers popup marks a stalled worker
- Decide idle compaction for worker sessions
- Track terminal-mode workers through Claude Code's Program Status Protocol (OSC 7501)
- Pane pool: a cap per project plus a total, and a CI wait gives its slot back
- Count a pane whose shell failed to spawn as ended, not working
- board-files test times out on the Windows CI job
- finished-work tests: give the stale-origin block a 60 s timeout

### What's Changed
* docs: keep four research reports in docs/research by @naeemba in https://github.com/naeemba/dashboard/pull/409
* Hold a queued ship while its card file does not parse by @naeemba in https://github.com/naeemba/dashboard/pull/410
* Split main.ts along its seams before it takes more by @naeemba in https://github.com/naeemba/dashboard/pull/411
* Workers deny a permission prompt instead of waiting on it by @naeemba in https://github.com/naeemba/dashboard/pull/412
* Workers popup shows the pane queue, with a withdraw key by @naeemba in https://github.com/naeemba/dashboard/pull/414
* Show a worker silent past a setting as stalled, and tell main once by @naeemba in https://github.com/naeemba/dashboard/pull/415
* Update every dependency: patches, then each minor with its notes by @naeemba in https://github.com/naeemba/dashboard/pull/416
* Send the hosts browser.proxy lists through a proxy, every other site direct by @naeemba in https://github.com/naeemba/dashboard/pull/417
* Mark a stalled worker in the workers popup by @naeemba in https://github.com/naeemba/dashboard/pull/418
* Turn idle compaction off for worker sessions by @naeemba in https://github.com/naeemba/dashboard/pull/420
* Read Claude Code's OSC 7501 program status off each pane's pty by @naeemba in https://github.com/naeemba/dashboard/pull/421
* Pane pool: a cap per project plus a total, and a CI wait gives its slot back by @naeemba in https://github.com/naeemba/dashboard/pull/419
* End a pane whose shell failed to spawn, so its worker is released by @naeemba in https://github.com/naeemba/dashboard/pull/413
* Give the folder board-files tests the 60 s timeout the other blocks have by @naeemba in https://github.com/naeemba/dashboard/pull/422
* Give the stale-origin finished-work tests a 60 s timeout by @naeemba in https://github.com/naeemba/dashboard/pull/423


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.59.0...v2.60.0

## v2.59.0 (2026-11-26)

### What's new

- Board card writes never leave the main checkout dirty
- Review workers run their set-up and wrap-up inside pr-loop
- pane run --worktree survives one failed git fetch
- pr wait refuses a draft PR; pr create, ready and comment retry GitHub 5xx safely
- dashboard status: one call for panes, cards, PRs and CI
- Heavy checks wait on a machine-wide lock instead of flaking under load
- browser eval's script-file read gets a tested decision
- pr land hands its conflicts to the branch's worker and lands again
- Card ship's fetch gets the same timeout as the throwaway's
- Name the nine bare Windows skips
- Running-app guard: match the mac install path case-insensitively
- Split board-view.ts along its drag-and-drop seam
- Check exact dependency pins with a test
- Name the five suite-level Windows skips after their reason
- The manager page gets a browser of its own
- Workers popup follow-ups: anchor it to the count, keyboard pane links, live refresh
- Worktree sweeps treat board-only leftovers as nothing to keep
- One conversation port per slot in chat-sessions.ts
- Research: an app-held pane pool with a queue and a 4-running cap
- Make the POSIX path-literal tests portable instead of skipping them on Windows
- Deleting a board-only worktree from the list asks first when its board edits never reached GitHub
- Cache the usage sweep's per-file counts so a launch rereads only changed session logs
- Keep less terminal scrollback once a heap snapshot shows it dominates
- Experiment: keep the hidden manager page painted so Ctrl+1 skips the GPU repaint
- Window transparency setting (for example 0.7 opacity)
- The review's worktree removal (swap/clear) asks first when board edits never reached GitHub
- finished-work tests time out on the Windows CI job
- App-held pane pool: a 4-running cap and a queue, through one action
- Browser tabs are closed by asking the agent that owns them, never silently

### What's Changed
* Fast-forward the checkout past untracked files after a board sync by @naeemba in https://github.com/naeemba/dashboard/pull/379
* Review workers run the loop's set-up and wrap-up in two fixed calls by @naeemba in https://github.com/naeemba/dashboard/pull/382
* pane run --worktree survives one failed git fetch by @naeemba in https://github.com/naeemba/dashboard/pull/378
* pr wait refuses a draft; pr create, ready and comment retry GitHub 5xx safely by @naeemba in https://github.com/naeemba/dashboard/pull/380
* pane status: panes, cards, PRs and CI in one call by @naeemba in https://github.com/naeemba/dashboard/pull/383
* Heavy checks wait on a machine-wide lock instead of flaking under load by @naeemba in https://github.com/naeemba/dashboard/pull/384
* browser eval's script-file read gets a tested decision by @naeemba in https://github.com/naeemba/dashboard/pull/386
* pr land hands its conflicts to the branch's worker and lands again by @naeemba in https://github.com/naeemba/dashboard/pull/385
* Card ship's fetch gets the same timeout as the throwaway's by @naeemba in https://github.com/naeemba/dashboard/pull/387
* Name the bare Windows skips after their reason by @naeemba in https://github.com/naeemba/dashboard/pull/388
* Running-app guard: match the mac install path in any case by @naeemba in https://github.com/naeemba/dashboard/pull/390
* Move the board's drag and drop out of board-view.ts by @naeemba in https://github.com/naeemba/dashboard/pull/392
* Fail a test when a held dependency loses its exact pin by @naeemba in https://github.com/naeemba/dashboard/pull/394
* Name the five suite-level Windows skips after their reason by @naeemba in https://github.com/naeemba/dashboard/pull/395
* The manager page gets a browser of its own by @naeemba in https://github.com/naeemba/dashboard/pull/391
* Open the workers popup above the count, and refresh it when a worker's agent exits by @naeemba in https://github.com/naeemba/dashboard/pull/396
* Worktree sweeps treat board-only leftovers as nothing to keep by @naeemba in https://github.com/naeemba/dashboard/pull/393
* Read a slot's conversation in one place by @naeemba in https://github.com/naeemba/dashboard/pull/399
* Make the POSIX path-literal tests portable instead of skipping them on Windows by @naeemba in https://github.com/naeemba/dashboard/pull/398
* Ask before d removes a worktree whose board edits never reached origin by @naeemba in https://github.com/naeemba/dashboard/pull/400
* Build the finished-work tests' git repository once and copy it per test by @naeemba in https://github.com/naeemba/dashboard/pull/404
* Save the usage sweep's per-file counts so a launch rereads only changed logs by @naeemba in https://github.com/naeemba/dashboard/pull/401
* Give a worker 5000 lines of scrollback, half of the editor's by @naeemba in https://github.com/naeemba/dashboard/pull/403
* Record that keeping the hidden manager painted does not speed up Ctrl+1 by @naeemba in https://github.com/naeemba/dashboard/pull/402
* Window opacity setting: a see-through window behind solid text by @naeemba in https://github.com/naeemba/dashboard/pull/407
* Keep a reviewed worktree whose board edits never reached origin by @naeemba in https://github.com/naeemba/dashboard/pull/405
* Hold main's workers to a cap of 4 and queue starts past it by @naeemba in https://github.com/naeemba/dashboard/pull/408
* Browser tabs are closed by asking the agent that holds them, never on a timer by @naeemba in https://github.com/naeemba/dashboard/pull/406


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.58.0...v2.59.0

## v2.58.0 (2026-11-25)

### What's new

- browser: open data: URLs, so a worker can check a fixture page
- checks: posixPathsOnly shared from src/main/testing/; check.log opens with the summary
- work-card: report to main once the PR opens; a coverage-line file gets a test or a reason
- Workers close when main's own command finishes their work, never on a timer
- Agent browser tabs: never take the keyboard, and render as a foreground tab while off screen

### What's Changed
* browser: open data: URLs, so a worker can check a fixture page by @naeemba in https://github.com/naeemba/dashboard/pull/372
* checks: posixPathsOnly shared from src/main/testing/; check.log opens with the summary by @naeemba in https://github.com/naeemba/dashboard/pull/373
* work-card: report to main once the PR opens; a coverage-line file gets a test or a reason by @naeemba in https://github.com/naeemba/dashboard/pull/374
* Workers close when main's own command finishes their work, never on a timer by @naeemba in https://github.com/naeemba/dashboard/pull/376
* Agent browser tabs never take the keyboard, and run as a foreground tab while held by @naeemba in https://github.com/naeemba/dashboard/pull/377


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.57.0...v2.58.0

## v2.57.0 (2026-11-25)

### What's new

- browser upload: set a file input's files, so a form with a CV upload is filled in a Dashboard tab

### What's Changed
* browser upload: set a file input's files, so a form with a CV upload is filled in a Dashboard tab by @naeemba in https://github.com/naeemba/dashboard/pull/370


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.56.0...v2.57.0

## v2.56.0 (2026-11-24)

### What's new

- Agents pick the Dashboard browser on their own: a skill and a when-to-use block
- Tidy-ups: the .dashboard folder name, one read-or-null helper, Promise.withResolvers in tests
- A browser release leaves an agent's page size on the person's tab
- Running-app guard: cover the Windows Squirrel install and Windows process killers
- shellBody reads powershell -Command, pwsh -c and cmd /c bodies for every guard
- Ship and review on a GitLab project: /work-card ends in gh pr create
- Review worker asks before landing a loop's design change when merging is on
- Sessions get the SSH agent even when the app was launched without SSH_AUTH_SOCK

### What's Changed
* Agents pick the Dashboard browser on their own: a skill and a when-to-use block by @naeemba in https://github.com/naeemba/dashboard/pull/360
* Tidy-ups: the .dashboard folder name, one read-or-null helper, Promise.withResolvers in tests by @naeemba in https://github.com/naeemba/dashboard/pull/363
* A browser release clears the page size an agent set by @naeemba in https://github.com/naeemba/dashboard/pull/362
* Running-app guard: cover the Windows Squirrel install and Windows process killers by @naeemba in https://github.com/naeemba/dashboard/pull/364
* shellBody reads powershell -Command, pwsh -c and cmd /c bodies for every guard by @naeemba in https://github.com/naeemba/dashboard/pull/367
* Ship and review a GitLab project's card through glab and /mr-loop by @naeemba in https://github.com/naeemba/dashboard/pull/366
* Review pane asks before landing a loop's design change when merging is on by @naeemba in https://github.com/naeemba/dashboard/pull/368
* Sessions get the SSH agent even when the app was launched without SSH_AUTH_SOCK by @naeemba in https://github.com/naeemba/dashboard/pull/369


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.55.0...v2.56.0

## v2.55.0 (2026-11-24)

### What's new

- The package-manager guard follows cd
- Workers check for overlapping cards and PRs, and start from codegraph
- pnpm check shows why a check failed, and changed branches get a coverage line
- pane run --worktree and ship work on a project whose remote is not origin
- Budget: an optional daily pace toward the weekly reset
- Agents reach for the Dashboard browser, and it can run a page script
- One cd-following helper for the three Bash guards, ending a cd at a subshell's close
- pr wait, a land that survives network blips, and commands across a version gap
- A docs check refuses a duplicate docs id or a leftover -next id

### What's Changed
* Follow a cd in the package-manager guard by @naeemba in https://github.com/naeemba/dashboard/pull/349
* /work-card: start from codegraph, check for overlapping cards and PRs, take docs ids last by @naeemba in https://github.com/naeemba/dashboard/pull/352
* pnpm check shows why a check failed, and a coverage line for the change by @naeemba in https://github.com/naeemba/dashboard/pull/351
* Ship and pane run --worktree on a project whose remote is not origin by @naeemba in https://github.com/naeemba/dashboard/pull/353
* Budget: a weekly cap, a daily pace since the weekly reset, or none by @naeemba in https://github.com/naeemba/dashboard/pull/355
* Agents reach for the Dashboard browser, and it can run a page script by @naeemba in https://github.com/naeemba/dashboard/pull/356
* One cd walk for the three Bash guards, and Git Bash drive paths on Windows by @naeemba in https://github.com/naeemba/dashboard/pull/359
* pr wait, a land that survives network blips, and commands across a version gap by @naeemba in https://github.com/naeemba/dashboard/pull/357
* Lint refuses a duplicate docs heading id and a leftover -next id by @naeemba in https://github.com/naeemba/dashboard/pull/358


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.54.0...v2.55.0

## v2.54.0 (2026-11-23)

### What's new

- Browser: an agent's background tab lays out, screenshots and reads like a visible one
- Dashboard as an MCP server: every command verb as a tool
- Throwaway worktrees stop piling up

### What's Changed
* Browser: an agent's background tab screenshots, resets and reads like a visible one by @naeemba in https://github.com/naeemba/dashboard/pull/345
* Dashboard as an MCP server: every command verb as a tool by @naeemba in https://github.com/naeemba/dashboard/pull/346
* Throwaway worktrees go with their pane unless they hold work by @naeemba in https://github.com/naeemba/dashboard/pull/348
* Remove merged worktrees: a reviewed card's in the same run, squash-merged throwaways, and unrecorded leftovers by @naeemba in https://github.com/naeemba/dashboard/pull/347


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.53.0...v2.54.0

## v2.53.0 (2026-11-21)

### What's new

- Research: a built-in browser per project that agents can drive
- One test run at a time per worktree
- Main sessions from an earlier launch are stopped, and a launch never starts a second main
- Browser mode: a per-project browser with tabs, beside board and nvim
- Browser: sign-in popups finish (Sign in with GitHub, SSO)
- dashboard browser command: agents claim tabs, read, screenshot, act, release

### What's Changed
* One test run at a time per worktree by @naeemba in https://github.com/naeemba/dashboard/pull/340
* Main sessions from an earlier launch are stopped, and a launch never starts a second main by @naeemba in https://github.com/naeemba/dashboard/pull/342
* Browser mode: a per-project browser with tabs by @naeemba in https://github.com/naeemba/dashboard/pull/341
* Browser: sign-in popups finish (Sign in with GitHub, SSO) by @naeemba in https://github.com/naeemba/dashboard/pull/343
* dashboard browser: agents claim tabs, read, screenshot, act, release by @naeemba in https://github.com/naeemba/dashboard/pull/344


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.52.0...v2.53.0

## v2.52.0 (2026-11-19)

### What's new

- Worker skills: subtasks in board show, PR recorded at once, codegraph, grep docs, history line before the PR
- App: card worktrees get their packages installed, a clearer early-review refusal, main told about dashboard --version
- pnpm check prints a three-line summary, and lint holds markdown line width
- board review looks for the card's pull request before refusing
- Main brings a review loop's design change to the user before landing

### What's Changed
* Worker skills: subtasks in board show, codegraph, docs by grep, history line before the PR by @naeemba in https://github.com/naeemba/dashboard/pull/335
* Card worktrees get their packages installed, a clearer early-review refusal, main told about dashboard --version by @naeemba in https://github.com/naeemba/dashboard/pull/334
* pnpm check prints a line a check, and lint holds markdown to 100 columns by @naeemba in https://github.com/naeemba/dashboard/pull/336
* board review looks for the card's pull request before refusing by @naeemba in https://github.com/naeemba/dashboard/pull/337
* Main's prompt: ask before landing a review loop's design change; add a project before working in it by @naeemba in https://github.com/naeemba/dashboard/pull/338


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.51.0...v2.52.0

## v2.51.0 (2026-11-18)

### What's new

- board command: list hides Done and Cancelled, short card ids, and usage says no git pull
- Guardrails: CI refuses card files in PR diffs, pre-commit stops without node_modules, release.sh waits for CI
- dashboard command: pr land fast-forwards the checkout, --version, pane list --reports, usage fixes
- rebuild.sh installs dependencies before packaging
- release.sh checks for a running app before it updates the checkout

### What's Changed
* rebuild.sh: install on Windows (Git Bash) by @sanabandi in https://github.com/naeemba/dashboard/pull/325
* board: list hides Done and Cancelled, short card ids, and usage says no git pull by @naeemba in https://github.com/naeemba/dashboard/pull/327
* Guardrails: CI refuses card files in PR diffs, pre-commit stops without node_modules, release.sh waits for CI by @naeemba in https://github.com/naeemba/dashboard/pull/328
* dashboard command: pr land fast-forwards the checkout, --version, pane list --reports, usage fixes by @naeemba in https://github.com/naeemba/dashboard/pull/329
* rebuild.sh installs dependencies before packaging by @naeemba in https://github.com/naeemba/dashboard/pull/331
* release.sh checks for a running app before it updates the checkout by @naeemba in https://github.com/naeemba/dashboard/pull/333


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.50.0...v2.51.0

## v2.50.0 (2026-11-17)

### What's new

- pane send refuses text that starts claude
- Board guard refuses npm/yarn in a pnpm project
- Board guard refuses removing its own worktree and editing another worktree
- board ship commits the card, column Ship, onto the work branch
- Refresh every project's stale .dashboard/CLAUDE.md (still says edit board.json)
- A board write that cannot reach origin writes a worktree's card file in place, and it can ride a merge
- Review loop merges through pr land
- Warn when /pr-loop is missing or out of date, and refuse a review without it

### What's Changed
* pane send refuses text that starts claude by @naeemba in https://github.com/naeemba/dashboard/pull/318
* board guard refuses another package manager than the lockfile names by @naeemba in https://github.com/naeemba/dashboard/pull/319
* Board guard refuses removing its own worktree and editing another worktree by @naeemba in https://github.com/naeemba/dashboard/pull/320
* A ship commits no board move onto the card's branch by @naeemba in https://github.com/naeemba/dashboard/pull/321
* Rewrite the seeded .dashboard docs whenever they are not the current text by @naeemba in https://github.com/naeemba/dashboard/pull/317
* Board: a write that cannot reach origin is refused in a worktree, and a dropped connection is retried by @naeemba in https://github.com/naeemba/dashboard/pull/322
* Review with merging on lands through pr land by @naeemba in https://github.com/naeemba/dashboard/pull/323
* Refuse a review without /pr-loop, and warn when it is out of date by @naeemba in https://github.com/naeemba/dashboard/pull/324


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.49.0...v2.50.0

## v2.49.0 (2026-11-17)

### What's new

- pane run --in <folder>: a Claude screen in an existing worktree

### What's Changed
* pane run --in <folder>: a worker in an existing worktree by @naeemba in https://github.com/naeemba/dashboard/pull/316


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.48.0...v2.49.0

## v2.48.0 (2026-11-16)

### What's new

- budget verb: 7-day usage against a cap set once
- The close key on a pane hides a scope pane.close could not stop
- After a restart, a cross-project worker's done notice goes to the wrong main
- Hold focus inside confirmOverlay and promptOverlay so Shift+Tab cannot leave them
- Bring the manager's worker panes back after a restart
- Agent state per pane from Claude Code hooks, answered from the manager list
- Two open projects with the same folder name share one main session name
- Finish what the pane host left: stale session socket, editor, orphans
- pr land checks the PR state after a merge call that fails
- Salvaging a second broken board.json overwrites the first board.json.broken
- The sweep closes a --worktree worker whose PR merged
- projects:open refuses by throwing, so the remote screen reads Electron's invoke prefix
- board command crashes with EPIPE when its output is cut off (| head)
- Add the missing #258 to its workers history line
- renderer.ts project-close comment points at CLAUDE.md instead of keys-decision-2
- Worker screens: check the last turn is drawn after a pane send
- Turn off the terminal cursor blink that costs idle CPU
- A turn the session starts by itself shows on no Claude screen
- Skip xterm's selection redraw on scroll when nothing is selected
- A card in Review gets its review even when the sweep closed its worker's pane

### What's Changed
* budget verb: 7-day usage against a cap set once by @naeemba in https://github.com/naeemba/dashboard/pull/296
* pane.close warns in the log when a pane's scope will not stop by @naeemba in https://github.com/naeemba/dashboard/pull/297
* Tell a restored worker's report to the main that dispatched it by @naeemba in https://github.com/naeemba/dashboard/pull/299
* Hold the focus in every dialog openOverlay builds by @naeemba in https://github.com/naeemba/dashboard/pull/298
* Bring the manager's worker panes back after a restart by @naeemba in https://github.com/naeemba/dashboard/pull/301
* Answer a Claude screen's question from the manager row by @naeemba in https://github.com/naeemba/dashboard/pull/302
* Give each open project a session name of its own by @naeemba in https://github.com/naeemba/dashboard/pull/300
* Keep the editor in the pane host, and end kept shells nobody takes back by @naeemba in https://github.com/naeemba/dashboard/pull/303
* pr land reads a failed merge back from the pull request by @naeemba in https://github.com/naeemba/dashboard/pull/304
* A second broken board.json or worktrees.json no longer overwrites the first set-aside copy by @naeemba in https://github.com/naeemba/dashboard/pull/305
* The sweep closes a --worktree worker whose PR merged by @naeemba in https://github.com/naeemba/dashboard/pull/306
* Test that projects:open answers its refusals instead of throwing by @naeemba in https://github.com/naeemba/dashboard/pull/307
* End the commands quietly when their output is cut off (| head) by @naeemba in https://github.com/naeemba/dashboard/pull/308
* Add #258 to its workers history line; point the project-close comment at keys-decision-2 by @naeemba in https://github.com/naeemba/dashboard/pull/310
* Keep a pinned Claude screen at its end when it is shown again by @naeemba in https://github.com/naeemba/dashboard/pull/309
* Turn off the terminal cursor blink that costs idle CPU by @naeemba in https://github.com/naeemba/dashboard/pull/312
* A turn the session starts by itself shows as working on the Claude screen by @naeemba in https://github.com/naeemba/dashboard/pull/311
* Skip a shown terminal's selection redraw when nothing is selected by @naeemba in https://github.com/naeemba/dashboard/pull/313
* A card in Review gets its review after a refused start by @naeemba in https://github.com/naeemba/dashboard/pull/315


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.47.0...v2.48.0

## v2.47.0 (2026-11-16)

### What's new

- Audit 10: hook that refuses a zsh path= assignment (dotfiles)
- App-owned /work-card skill; version bump is a per-project setting
- pane run refuses a just-claimed pane as busy (systemd-run seen as a command)
- App holds pane-command permissions; review prompt stops moving cards to Done
- Review worker merges only with review.autoMerge on (off by default; global + per-project)
- board move/comment/add commit and push by themselves, so the board never conflicts
- Wait on CI without polling, and stop pr-loop's blocked run-cancel step
- Add a pre-commit hook and a typecheck script
- Worker notices: one per turn, only when the worker has no background work left
- Move the manager's /tmp scripts into the CLI: dispatch, finish, land, budget

### What's Changed
* Windows: pnpm start opens the app, plus a step-by-step setup guide by @sanabandi in https://github.com/naeemba/dashboard/pull/287
* App-owned /work-card skill; version bump is a per-project setting by @naeemba in https://github.com/naeemba/dashboard/pull/288
* pane run refuses a just claimed pane as bus by @naeemba in https://github.com/naeemba/dashboard/pull/289
* App holds pane-command permissions; review prompt stops moving cards to Done by @naeemba in https://github.com/naeemba/dashboard/pull/290
* Review worker merges only with review.autoMerge on by @naeemba in https://github.com/naeemba/dashboard/pull/291
* Wait on CI with one background watch in the review prompt by @naeemba in https://github.com/naeemba/dashboard/pull/292
* Add a pre-commit hook and a typecheck script by @naeemba in https://github.com/naeemba/dashboard/pull/293
* Worker notices carry the last message, skip turns you typed, and pane report by @naeemba in https://github.com/naeemba/dashboard/pull/294
* Move the manager's /tmp scripts into the CLI: pane finish, pr land by @naeemba in https://github.com/naeemba/dashboard/pull/295


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.46.0...v2.47.0

## v2.46.0 (2026-11-09)

### What's new

- The manager's log page: copy button per entry, and a click opens the entry formatted in a popup
- Opening a shell or monitor task on the Claude screen shows its output
- Notices and errors on the status bar go away by themselves, are logged, and notify
- Run each pane and agent session in its own systemd scope: slices, the scope decision, panes
- Stop a pane's systemd scope when the pane closes or is released
- The board command keeps the board in step with git itself
- Scope the Claude sessions the SDK starts and the manager's tasks
- Stop every scope a pane leaves: on project close and when a dispatch replaces a pane's shell
- Stop the old scope when a shell restarts (pty:restart) or a kept shell is not adopted on restore
- Every worker reports to the main that gave it work, and the app closes finished worker panes
- A card's column follows its pull request; the app writes the ship comment
- Enforce the board with a hook and the app's session instructions, then delete the CLAUDE.md board rules
- Pull request status on the Ship card, found from the branch through gh
- unicode-bidi: plaintext skips worker Claude screens
- Audit every CLAUDE.md rule: move what a tool or hook can carry, delete it from CLAUDE.md
- Remove any attached image from the Claude screen's prompt
- Show each pane's and session's memory from its systemd scope
- pane release prints 'session release failed: spawn git ENOENT'
- Audit 2: test that every input and textarea gets dir = 'auto'
- Claude screens get Claude in Chrome when the user has it on
- Audit 1: lint String(error) outside the failure files, and fix board-view.ts
- Audit 4: test that adopt-docs-skill.ts carries the CLAUDE.md docs pattern
- A main that read a worker's report but kept it running still gets a false stop notice
- Audit 5: CI fails a pull request that moves package.json version
- Audit 3: test that every IPC channel is <noun>:<verb>
- Audit 7: test that every renderer key handler checks isModified first
- Audit 6: eslint max-lines at 600 code lines
- Audit 8: test that every display class has its [hidden] rule
- Audit 12: shrink the seeded .dashboard/CLAUDE.md to the board command
- Audit 9: hook that refuses quitting, killing or restarting the running app
- Two sessions run in one worker pane
- Resuming a conversation opens the kind it was: a screen stays a screen
- Audit 13: delete the CLAUDE.md rules the audit moved or found already enforced
- Audit 11: load the final-message rule once, from its hook (dotfiles)

### What's Changed
* The log page: a click opens an entry formatted, a key copies it by @naeemba in https://github.com/naeemba/dashboard/pull/250
* Opening a shell or monitor task on the Claude screen shows its output by @naeemba in https://github.com/naeemba/dashboard/pull/251
* Status-bar messages fade, are logged, and an error notifies while away by @naeemba in https://github.com/naeemba/dashboard/pull/252
* Run each pane's shell in a systemd scope of its own by @naeemba in https://github.com/naeemba/dashboard/pull/253
* Stop a pane's systemd scope when the pane closes or is released by @naeemba in https://github.com/naeemba/dashboard/pull/255
* The board command keeps the board in step with git itself by @naeemba in https://github.com/naeemba/dashboard/pull/254
* Run Claude screens' sessions and the manager's tasks in their own systemd scopes by @naeemba in https://github.com/naeemba/dashboard/pull/256
* Stop every scope a pane leaves: on project close and when a dispatch replaces a pane's shell by @naeemba in https://github.com/naeemba/dashboard/pull/257
* Stop the old scope when a shell restarts or a kept shell is not taken back by @naeemba in https://github.com/naeemba/dashboard/pull/260
* Report handed-over work to its main, and close finished worker panes by @naeemba in https://github.com/naeemba/dashboard/pull/258
* A card's column follows its pull request, and the app writes the ship comment by @naeemba in https://github.com/naeemba/dashboard/pull/261
* Enforce the board with a hook and session instructions, retire board-rule-2 by @naeemba in https://github.com/naeemba/dashboard/pull/262
* Bidi plaintext reaches a worker's Claude screen by @naeemba in https://github.com/naeemba/dashboard/pull/263
* A card shows its pull request's checks and review as one glyph by @naeemba in https://github.com/naeemba/dashboard/pull/266
* Audit every CLAUDE.md rule: keep, move to a tool, or delete by @naeemba in https://github.com/naeemba/dashboard/pull/270
* Remove any attached image from the Claude screen's prompt by @naeemba in https://github.com/naeemba/dashboard/pull/264
* Release a worker whose throwaway worktree a merge already removed by @naeemba in https://github.com/naeemba/dashboard/pull/267
* Test that every input and textarea gets dir = 'auto' by @naeemba in https://github.com/naeemba/dashboard/pull/273
* Claude screens get Claude in Chrome when the user has it on by @naeemba in https://github.com/naeemba/dashboard/pull/271
* Lint String(error) outside the failure files, and fix board-view.ts by @naeemba in https://github.com/naeemba/dashboard/pull/274
* Hold a worker's stop notice while its main is mid-turn by @naeemba in https://github.com/naeemba/dashboard/pull/265
* Test that every IPC channel is <noun>:<verb> (app-rule-1) by @naeemba in https://github.com/naeemba/dashboard/pull/275
* Test that /adopt-docs carries the CLAUDE.md docs pattern by @naeemba in https://github.com/naeemba/dashboard/pull/276
* Audit 5: CI fails a pull request that moves package.json version by @naeemba in https://github.com/naeemba/dashboard/pull/277
* eslint: refuse a file over 600 code lines (Audit 6) by @naeemba in https://github.com/naeemba/dashboard/pull/278
* Show each pane's and session's memory from its systemd scope by @naeemba in https://github.com/naeemba/dashboard/pull/268
* Audit 7: test that every renderer key handler checks isModified first by @naeemba in https://github.com/naeemba/dashboard/pull/280
* Audit 8: test that every display class has its [hidden] rule by @naeemba in https://github.com/naeemba/dashboard/pull/279
* Shrink the seeded .dashboard/CLAUDE.md to the board command by @naeemba in https://github.com/naeemba/dashboard/pull/282
* Refuse quitting, killing or replacing the running app in the board guard hook by @naeemba in https://github.com/naeemba/dashboard/pull/281
* One session per worker pane when the screen host dies by @naeemba in https://github.com/naeemba/dashboard/pull/283
* Resuming a conversation opens the kind it was: a screen stays a screen by @naeemba in https://github.com/naeemba/dashboard/pull/284
* Audit 13: delete the CLAUDE.md rules a check now holds by @naeemba in https://github.com/naeemba/dashboard/pull/285


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.45.0...v2.46.0

## v2.45.0 (2026-11-08)

### What's new

- settings.json has one writer: a settings.write action
- Tests leak temp folders into /tmp until it fills
- A Cancelled column for cards that will not be done
- Tell the user a newer release is out and update from the UI
- Closing a project fails: 'An object could not be cloned'
- Log entries carry the details an error needs: stack, cause, where it came from
- board move <id> Review on a worktree's board exits 1 after moving

### What's Changed
* Stop tests leaking temporary folders into /tmp by @naeemba in https://github.com/naeemba/dashboard/pull/244
* settings.json has one writer: a settings.write action by @naeemba in https://github.com/naeemba/dashboard/pull/243
* A Cancelled column for cards that will not be done by @naeemba in https://github.com/naeemba/dashboard/pull/245
* Tell the user a newer release is out and update from the UI by @naeemba in https://github.com/naeemba/dashboard/pull/246
* Send only pane index and name over projects:close by @naeemba in https://github.com/naeemba/dashboard/pull/247
* Log entries carry the details an error needs: stack, cause, where it came from by @naeemba in https://github.com/naeemba/dashboard/pull/248
* board: a move on a worktree's board is only a move, and exits 0 by @naeemba in https://github.com/naeemba/dashboard/pull/249


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.44.0...v2.45.0

## v2.44.0 (2026-11-08)

### What's new

- One pane.dispatch action that every agent start goes through
- Every change goes through an action: inventory and plan for panes, projects, worktrees and the rest
- Every pane change goes through a pane action: dispatch's door, resume, claim, open, send, release, close, restore
- Every worktree change goes through a worktree action: make and remove
- release.sh dies silently on a GitHub blip and --resume refuses after the release commit
- Show a running workflow's progress on the Claude screen
- Change model, mode and effort by clicking them in the Claude screen's foot
- False 'stopped without sending you a report' after a worker that did report is released
- Every project change goes through a project action: open, close, focus
- Every session change goes through a session action: start, reset, resume, branch, rewind, rename

### What's Changed
* One pane.dispatch action that every agent start goes through by @naeemba in https://github.com/naeemba/dashboard/pull/233
* Inventory every state change and pin the rule that it goes through an action by @naeemba in https://github.com/naeemba/dashboard/pull/234
* Every pane change goes through a pane action by @naeemba in https://github.com/naeemba/dashboard/pull/235
* Every worktree change goes through a worktree action: make and remove by @naeemba in https://github.com/naeemba/dashboard/pull/236
* release.sh survives a GitHub blip, and --resume accepts the release commit by @naeemba in https://github.com/naeemba/dashboard/pull/238
* Show a running workflow's progress on the Claude screen by @naeemba in https://github.com/naeemba/dashboard/pull/237
* Change model, mode and effort by clicking them in the Claude screen's foot by @naeemba in https://github.com/naeemba/dashboard/pull/239
* Take back a false stop notice when main releases the worker by @naeemba in https://github.com/naeemba/dashboard/pull/241
* Every project change goes through a project action: open, close, focus by @naeemba in https://github.com/naeemba/dashboard/pull/240
* Every session change goes through a session action: start, reset, resume, branch, rewind, rename by @naeemba in https://github.com/naeemba/dashboard/pull/242


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.43.1...v2.44.0

## v2.43.1 (2026-11-07)

### What's new

- One scrollbar and one width for every Claude screen

### What's Changed
* One scrollbar and one width for every Claude screen by @naeemba in https://github.com/naeemba/dashboard/pull/232


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.43.0...v2.43.1

## v2.43.0 (2026-11-07)

### What's new

- Run workers as Claude screens by default
- project open starts the project's main session
- Split the new-pane button into New Terminal and New Claude
- One command to cut a release: scripts/release.sh and /release

### What's Changed
* Run workers as Claude screens by default by @naeemba in https://github.com/naeemba/dashboard/pull/227
* Start a project's main session on dashboard project open by @naeemba in https://github.com/naeemba/dashboard/pull/229
* Split the new-pane button into New Terminal and New Claude by @naeemba in https://github.com/naeemba/dashboard/pull/228
* One command to cut a release: scripts/release.sh and /release by @naeemba in https://github.com/naeemba/dashboard/pull/231


**Full Changelog**: https://github.com/naeemba/dashboard/compare/v2.42.0...v2.43.0

## v2.42.0 (2026-11-06)

### What's Changed
* Terminal dashboard v1 by @naeemba in https://github.com/naeemba/dashboard/pull/1
* Add Option+hjkl pane navigation and a Ctrl+S project picker by @naeemba in https://github.com/naeemba/dashboard/pull/2
* Open projects from a searchable list instead of a config file by @naeemba in https://github.com/naeemba/dashboard/pull/3
* Make Cmd+Backspace clear the shell's current line by @naeemba in https://github.com/naeemba/dashboard/pull/4
* Give the window Ghostty's header by @naeemba in https://github.com/naeemba/dashboard/pull/5
* Take dropped files as paths, open links, and run the checks in CI by @naeemba in https://github.com/naeemba/dashboard/pull/6
* Give each project three modes: terminals, nvim and a board by @naeemba in https://github.com/naeemba/dashboard/pull/7
* Fix the editor pane's PATH, ask before closing, reopen where you left off, and give board cards priority and a description by @naeemba in https://github.com/naeemba/dashboard/pull/8
* Ctrl+H lists the keys for the screen you are on by @naeemba in https://github.com/naeemba/dashboard/pull/9
* Give board cards subtasks by @naeemba in https://github.com/naeemba/dashboard/pull/10
* Settings: one file, one table, one screen by @naeemba in https://github.com/naeemba/dashboard/pull/11
* Mark a terminal pane that rings its bell by @naeemba in https://github.com/naeemba/dashboard/pull/12
* Make the waiting-pane notification actually appear by @naeemba in https://github.com/naeemba/dashboard/pull/13
* Ask the quit question without stopping the main process by @naeemba in https://github.com/naeemba/dashboard/pull/14
* Clicking a notification takes you to the pane that rang by @naeemba in https://github.com/naeemba/dashboard/pull/15
* A card carries its dates, its branch and its pull request by @naeemba in https://github.com/naeemba/dashboard/pull/16
* A first tab that is not a project by @naeemba in https://github.com/naeemba/dashboard/pull/17
* The manager page lists what wants you by @naeemba in https://github.com/naeemba/dashboard/pull/18
* One clamp, in one file, for every list by @naeemba in https://github.com/naeemba/dashboard/pull/20
* Text the app draws reads in the direction it is written in by @naeemba in https://github.com/naeemba/dashboard/pull/21
* manager: a waiting pane's last lines, and a key that answers it by @naeemba in https://github.com/naeemba/dashboard/pull/22
* manager: every open project's board, editable where it sits by @naeemba in https://github.com/naeemba/dashboard/pull/23
* settings: the file keeps what you chose, not what we shipped by @naeemba in https://github.com/naeemba/dashboard/pull/26
* Ship a card into its own worktree, with an agent in one of the project's panes by @naeemba in https://github.com/naeemba/dashboard/pull/27
* A command run across projects, and a named strip to reach it by @naeemba in https://github.com/naeemba/dashboard/pull/28
* manager: what each pane last printed, and how long ago by @naeemba in https://github.com/naeemba/dashboard/pull/29
* Run the command in a free pane of each marked project by @naeemba in https://github.com/naeemba/dashboard/pull/30
* Zoom the focused pane to fill the page, and back by @naeemba in https://github.com/naeemba/dashboard/pull/31
* Close a project from the manager list by @naeemba in https://github.com/naeemba/dashboard/pull/32
* A command line for the board, so agents can work it by @naeemba in https://github.com/naeemba/dashboard/pull/33
* Close the project you are on by @naeemba in https://github.com/naeemba/dashboard/pull/34
* Ctrl+` opens the focused pane's scrollback in nvim by @naeemba in https://github.com/naeemba/dashboard/pull/35
* panes: a name from the program in it, or one you type by @naeemba in https://github.com/naeemba/dashboard/pull/36
* worktrees: main says when the record changes, instead of the board asking by @naeemba in https://github.com/naeemba/dashboard/pull/37
* Ctrl with a digit: what macOS does with it, written down where defaults are picked by @naeemba in https://github.com/naeemba/dashboard/pull/38
* A card keeps a comment trail, written from the app and from the command line by @naeemba in https://github.com/naeemba/dashboard/pull/39
* Token usage per project, and per pane by @naeemba in https://github.com/naeemba/dashboard/pull/40
* board: move a card with the mouse by @naeemba in https://github.com/naeemba/dashboard/pull/41
* ship: git's output keeps the blank column an unstaged change starts with by @naeemba in https://github.com/naeemba/dashboard/pull/42
* A fourth mode: notes, one page of them per project by @naeemba in https://github.com/naeemba/dashboard/pull/43
* board: a read that fails is a failure, not an empty board by @naeemba in https://github.com/naeemba/dashboard/pull/46
* board: a board nobody read refuses the keys by @naeemba in https://github.com/naeemba/dashboard/pull/48
* A fifth column, Review: a finished card goes there and a pr-loop worktree carries its pull request to merged by @naeemba in https://github.com/naeemba/dashboard/pull/49
* Hold a modifier and see what it starts by @naeemba in https://github.com/naeemba/dashboard/pull/50
* The review pane merges the pull request instead of approving it by @naeemba in https://github.com/naeemba/dashboard/pull/51
* A pane is free when nothing is running in it by @naeemba in https://github.com/naeemba/dashboard/pull/52
* Clean up the numbers on the manager list and fill the empty page by @naeemba in https://github.com/naeemba/dashboard/pull/54
* One answer to whether a pane is busy, not three by @naeemba in https://github.com/naeemba/dashboard/pull/55
* A review that cannot take the worktree yet tries again, instead of giving up by @naeemba in https://github.com/naeemba/dashboard/pull/56
* Search cards on the board by @naeemba in https://github.com/naeemba/dashboard/pull/57
* Show the build version along the foot of the manager page by @naeemba in https://github.com/naeemba/dashboard/pull/58
* Notes mode on the manager page, kept in the home directory by @naeemba in https://github.com/naeemba/dashboard/pull/59
* A failed readWorktrees truncates worktrees.json on launch by @naeemba in https://github.com/naeemba/dashboard/pull/60
* Contain a failure so one broken part cannot take the app with it by @naeemba in https://github.com/naeemba/dashboard/pull/61
* A ship leaves main's board.json the way it found it by @naeemba in https://github.com/naeemba/dashboard/pull/62
* A board of the manager's own, kept in the home directory by @naeemba in https://github.com/naeemba/dashboard/pull/63
* Redesign the manager page: board counts, worktrees, recent activity, token trend by @naeemba in https://github.com/naeemba/dashboard/pull/64
* Manager page: name every column and every figure by @naeemba in https://github.com/naeemba/dashboard/pull/65
* Manager: a queue of what needs you, and a key to the next one by @naeemba in https://github.com/naeemba/dashboard/pull/66
* Manager lists every git worktree of each open project by @naeemba in https://github.com/naeemba/dashboard/pull/67
* Manager: cards for the date and weather, Bitcoin, Tether in toman and gold by @naeemba in https://github.com/naeemba/dashboard/pull/68
* Update dependencies to latest; Electron Forge 8 by @naeemba in https://github.com/naeemba/dashboard/pull/69
* Manager cards drawn as cards, with icons and a Persian date read the right way by @naeemba in https://github.com/naeemba/dashboard/pull/70
* Sign with a local certificate so folder access survives rebuilds by @naeemba in https://github.com/naeemba/dashboard/pull/71
* Draw every screen outside the panes as an app rather than a terminal by @naeemba in https://github.com/naeemba/dashboard/pull/72
* Copy and paste in a pane with Ctrl+Shift+C and Ctrl+Shift+V off a mac by @naeemba in https://github.com/naeemba/dashboard/pull/74
* Backlog column, board filter and a sort button by @naeemba in https://github.com/naeemba/dashboard/pull/73
* Open a file path printed in a pane in the project's nvim by @naeemba in https://github.com/naeemba/dashboard/pull/75
* Resume each pane's Claude session after a restart by @naeemba in https://github.com/naeemba/dashboard/pull/76
* Read a link wrapped onto the next row as one, whether the terminal wrapped it or the agent printed the rest indented by @naeemba in https://github.com/naeemba/dashboard/pull/77
* Measure a cut row against the width the pane had when it was printed, not the pane's width now by @naeemba in https://github.com/naeemba/dashboard/pull/78
* Strip the spaces a program wrote at the end of a row, so a path Claude Code cut is joined back whole by @naeemba in https://github.com/naeemba/dashboard/pull/79
* Add an application log and a log section in the manager by @naeemba in https://github.com/naeemba/dashboard/pull/81
* A second screen: connect one Dashboard to another's session by @naeemba in https://github.com/naeemba/dashboard/pull/82
* Claude screen: an Agent SDK session drawn as HTML by @naeemba in https://github.com/naeemba/dashboard/pull/83
* Main session that dispatches tasks into worker panes by @naeemba in https://github.com/naeemba/dashboard/pull/84
* Fix the worker layout from #84: fixed main pane, scrolling worker list, button and status row by @naeemba in https://github.com/naeemba/dashboard/pull/85
* Claude screen: fix what it got wrong, add slash commands, plan mode and /resume by @naeemba in https://github.com/naeemba/dashboard/pull/86
* Claude screen: model picker, full status line, dropped and viewable images by @naeemba in https://github.com/naeemba/dashboard/pull/87
* Claude screen: working line, flowing text, cleaner foot, any file dropped by @naeemba in https://github.com/naeemba/dashboard/pull/90
* Keep the main pane half the terminals view after a worker is zoomed by @naeemba in https://github.com/naeemba/dashboard/pull/92
* Make the project's main session the Claude screen by @naeemba in https://github.com/naeemba/dashboard/pull/93
* Claude screen: draw ! commands properly, keep tool names whole, copy code blocks by @naeemba in https://github.com/naeemba/dashboard/pull/94
* Claude screen: fold messages Claude Code injects into one line each by @naeemba in https://github.com/naeemba/dashboard/pull/95
* Close a worker pane, and fold one to give its room to the others by @naeemba in https://github.com/naeemba/dashboard/pull/96
* New-pane button in the title row; the chat lists running agents and tidies Claude Code's own messages by @naeemba in https://github.com/naeemba/dashboard/pull/97
* Add screenshots to the README by @naeemba in https://github.com/naeemba/dashboard/pull/98
* Show PDF attachments in the chat pane as a tile that opens in the built-in viewer by @naeemba in https://github.com/naeemba/dashboard/pull/99
* Give each feature a docs folder with its rules, decisions and history by @naeemba in https://github.com/naeemba/dashboard/pull/100
* Show Claude's suggested next prompt in the Claude screen's box by @naeemba in https://github.com/naeemba/dashboard/pull/101
* Fold long user messages in the Claude pane's thread by @naeemba in https://github.com/naeemba/dashboard/pull/102
* Show Claude's thinking in the Claude pane by @naeemba in https://github.com/naeemba/dashboard/pull/104
* Rewind the Claude pane to an earlier prompt: code, conversation or both by @naeemba in https://github.com/naeemba/dashboard/pull/106
* @ file autocomplete in the Claude pane's box by @naeemba in https://github.com/naeemba/dashboard/pull/103
* Effort level and ultrathink in the Claude pane by @naeemba in https://github.com/naeemba/dashboard/pull/105
* Stop or background a running task from the Claude screen's task strip by @naeemba in https://github.com/naeemba/dashboard/pull/109
* Open a subagent in the Claude pane to see its own steps by @naeemba in https://github.com/naeemba/dashboard/pull/107
* Search prompt history in the Claude pane, across conversations by @naeemba in https://github.com/naeemba/dashboard/pull/108
* Real line diffs for edits in the Claude pane by @naeemba in https://github.com/naeemba/dashboard/pull/110
* Timestamp and model on each message in the Claude pane by @naeemba in https://github.com/naeemba/dashboard/pull/115
* Branch the Claude screen's conversation with /branch by @naeemba in https://github.com/naeemba/dashboard/pull/112
* chat: /diff reviews every file Claude changed in the conversation by @naeemba in https://github.com/naeemba/dashboard/pull/111
* Show API retry and rate-limit notices in the Claude pane by @naeemba in https://github.com/naeemba/dashboard/pull/120
* /mcp in the Claude pane: server status, reconnect, disable and enable by @naeemba in https://github.com/naeemba/dashboard/pull/117
* Rename the conversation from the Claude screen with /rename by @naeemba in https://github.com/naeemba/dashboard/pull/122
* Queue a message sent while Claude is busy, shown grey until picked up by @naeemba in https://github.com/naeemba/dashboard/pull/114
* Edit the Claude pane's prompt in the project's nvim by @naeemba in https://github.com/naeemba/dashboard/pull/113
* chat: /btw side question kept out of the conversation by @naeemba in https://github.com/naeemba/dashboard/pull/118
* Readline kill and yank keys in the Claude screen's boxes by @naeemba in https://github.com/naeemba/dashboard/pull/127
* chat: answer MCP elicitation forms and sign-in links by @naeemba in https://github.com/naeemba/dashboard/pull/116
* Stash the Claude box's draft with Alt+S, Up brings it back by @naeemba in https://github.com/naeemba/dashboard/pull/123
* Show hook progress in the Claude pane by @naeemba in https://github.com/naeemba/dashboard/pull/124
* Draw TodoWrite as a checklist in the Claude pane by @naeemba in https://github.com/naeemba/dashboard/pull/126
* chat: /export the conversation to the clipboard or a file by @naeemba in https://github.com/naeemba/dashboard/pull/125
* Fast mode toggle in the Claude pane by @naeemba in https://github.com/naeemba/dashboard/pull/121
* chat: /copy [N] copies a whole Claude reply as markdown by @naeemba in https://github.com/naeemba/dashboard/pull/128
* Split chat-view.ts under the 600-code-line limit by @naeemba in https://github.com/naeemba/dashboard/pull/130
* Move src into process and feature folders by @naeemba in https://github.com/naeemba/dashboard/pull/131
* Move the types that cross processes into src/shared and split chat-rename.ts by @naeemba in https://github.com/naeemba/dashboard/pull/132
* Drop the 18 exports nobody outside their file uses by @naeemba in https://github.com/naeemba/dashboard/pull/133
* Spell out args as a full word in locals and parameters by @naeemba in https://github.com/naeemba/dashboard/pull/136
* Split board.test.ts into column, tree and remaining tests by @naeemba in https://github.com/naeemba/dashboard/pull/137
* Merge the two slug helpers in dispatch.ts and ship.ts by @naeemba in https://github.com/naeemba/dashboard/pull/135
* Lint the process boundaries between src/main, src/renderer and src/shared by @naeemba in https://github.com/naeemba/dashboard/pull/134
* Split renderer.ts under 600 code lines by @naeemba in https://github.com/naeemba/dashboard/pull/139
* Move worktree bookkeeping out of main.ts by @naeemba in https://github.com/naeemba/dashboard/pull/140
* Rename chat:commands and chat:sessions IPC channels by @naeemba in https://github.com/naeemba/dashboard/pull/141
* Build the image-size refusal from the limit it enforces by @naeemba in https://github.com/naeemba/dashboard/pull/143
* Keep written spaces in the file-link-open test buffer, as xterm does by @naeemba in https://github.com/naeemba/dashboard/pull/142
* Skip a dropped file with no path on disk instead of typing '' into the pane by @naeemba in https://github.com/naeemba/dashboard/pull/144
* Spell out args locals and parameters in test files by @naeemba in https://github.com/naeemba/dashboard/pull/147
* Rank the project picker, /model and /rewind with ranked by @naeemba in https://github.com/naeemba/dashboard/pull/146
* Answer the folder dialog refusal instead of throwing it by @naeemba in https://github.com/naeemba/dashboard/pull/149
* Rename the projects:recent IPC channel to recent-projects:read by @naeemba in https://github.com/naeemba/dashboard/pull/151
* Log screen help blurb reads the log caps from their constants by @naeemba in https://github.com/naeemba/dashboard/pull/152
* Rank /resume, the @ file list and the board search with ranked by @naeemba in https://github.com/naeemba/dashboard/pull/153
* One dashboard command with board and pane subcommands by @naeemba in https://github.com/naeemba/dashboard/pull/154
* Manager terminals: a main session and worker panes in ~/.dashboard by @naeemba in https://github.com/naeemba/dashboard/pull/155
* Manager terminals 1: ~/.dashboard/projects.yaml and dashboard project find/list by @naeemba in https://github.com/naeemba/dashboard/pull/156
* dashboard project init: a first projects.yaml from the open and recent projects by @naeemba in https://github.com/naeemba/dashboard/pull/157
* Claim a worker pane in any project by name, and list every project's panes by @naeemba in https://github.com/naeemba/dashboard/pull/158
* Manager terminals 5: open and close a project from the command by @naeemba in https://github.com/naeemba/dashboard/pull/159
* Update every dependency: Electron 45, TypeScript 7 by @naeemba in https://github.com/naeemba/dashboard/pull/160
* Drawer of a project's docs and Claude sessions by @naeemba in https://github.com/naeemba/dashboard/pull/161
* Drawer: push the panes aside, docs as a tree, read docs in a full-screen viewer by @naeemba in https://github.com/naeemba/dashboard/pull/162
* Drawer: an icon on every page, and on the manager the markdown under ~/.dashboard and ~/.claude by @naeemba in https://github.com/naeemba/dashboard/pull/163
* Keep the drawer open across a tab switch by @naeemba in https://github.com/naeemba/dashboard/pull/164
* Review every decision in the app from first principles by @naeemba in https://github.com/naeemba/dashboard/pull/165
* Profile the app and report what makes it slow or heavy by @naeemba in https://github.com/naeemba/dashboard/pull/166
* Merge docs/**/history.md with the union driver by @naeemba in https://github.com/naeemba/dashboard/pull/167
* Stamp the build's commit in its version instead of bumping on every card by @naeemba in https://github.com/naeemba/dashboard/pull/168
* Refresh button on each market card of the manager page by @naeemba in https://github.com/naeemba/dashboard/pull/169
* Move the board selection without rebuilding the whole board by @naeemba in https://github.com/naeemba/dashboard/pull/171
* Bind the remote host to localhost by default and compare tokens in constant time by @naeemba in https://github.com/naeemba/dashboard/pull/173
* Run the usage sweep on its own thread by @naeemba in https://github.com/naeemba/dashboard/pull/172
* Tell main when its worker finishes; link worker panes and list them from the Claude screen by @naeemba in https://github.com/naeemba/dashboard/pull/176
* Let pane shells outlive the app by @naeemba in https://github.com/naeemba/dashboard/pull/174
* Open a typed folder path from the project picker by @naeemba in https://github.com/naeemba/dashboard/pull/178
* Stop hidden projects laying out and painting their terminals by @naeemba in https://github.com/naeemba/dashboard/pull/179
* Add a Content-Security-Policy to the window by @naeemba in https://github.com/naeemba/dashboard/pull/181
* Show what fills the context window from the Claude screen's context meter by @naeemba in https://github.com/naeemba/dashboard/pull/180
* Cap each help dialog blurb at 60 words by @naeemba in https://github.com/naeemba/dashboard/pull/184
* Make Ctrl+C stop a flooding pane at once and spare main's core by @naeemba in https://github.com/naeemba/dashboard/pull/185
* Write the board as the change against a fresh read in main by @naeemba in https://github.com/naeemba/dashboard/pull/183
* Start a page's Claude CLI only when its screen is shown by @naeemba in https://github.com/naeemba/dashboard/pull/186
* Draw only the unsettled tail of a streaming Claude reply by @naeemba in https://github.com/naeemba/dashboard/pull/188
* Show whether the Claude prompt cache is warm, and for how long by @naeemba in https://github.com/naeemba/dashboard/pull/189
* Take the single-instance lock and write session.json atomically by @naeemba in https://github.com/naeemba/dashboard/pull/175
* Add a handwriting page to the notes by @sanabandi in https://github.com/naeemba/dashboard/pull/190
* Start and package on Windows by @sanabandi in https://github.com/naeemba/dashboard/pull/191
* Run CI on Windows by @naeemba in https://github.com/naeemba/dashboard/pull/197
* Start workers under Windows PowerShell by @sanabandi in https://github.com/naeemba/dashboard/pull/195
* End a session request at its newline, not at a half close by @sanabandi in https://github.com/naeemba/dashboard/pull/196
* Ship /create-task and its card program with the app by @naeemba in https://github.com/naeemba/dashboard/pull/199
* Install the create-task program as an executable by @naeemba in https://github.com/naeemba/dashboard/pull/200
* Move the project to pnpm with the hoisted linker by @naeemba in https://github.com/naeemba/dashboard/pull/201
* Keep the manager's section strip out of the keyboard by @naeemba in https://github.com/naeemba/dashboard/pull/202
* Pane commands stop waiting on an older app and refuse another build by @naeemba in https://github.com/naeemba/dashboard/pull/203
* Run the pane host on Windows over a named pipe by @naeemba in https://github.com/naeemba/dashboard/pull/204
* Drive the app from any terminal with the dashboard command by @naeemba in https://github.com/naeemba/dashboard/pull/205
* Give each card its own file so parallel pull requests stop conflicting on the board by @naeemba in https://github.com/naeemba/dashboard/pull/206
* Make pane links readable on the Claude screen and reachable from the keyboard by @naeemba in https://github.com/naeemba/dashboard/pull/208
* Stop waking main for a worker that only paused by @naeemba in https://github.com/naeemba/dashboard/pull/209
* Show YAML and JSON files in the doc drawer, formatted and foldable by @naeemba in https://github.com/naeemba/dashboard/pull/210
* Tell main at once when a worker is truly done, using the Stop hook's background_tasks by @naeemba in https://github.com/naeemba/dashboard/pull/211
* Count tool input and real output tokens in the Claude screen's working line by @naeemba in https://github.com/naeemba/dashboard/pull/212
* Refresh button and key for the Claude screen's usage meters by @naeemba in https://github.com/naeemba/dashboard/pull/213
* Open what is behind each row of the context popup by @naeemba in https://github.com/naeemba/dashboard/pull/214
* Agents key, each agent's conversation, and subagent tokens on the Claude screen by @naeemba in https://github.com/naeemba/dashboard/pull/215
* Import replaceFile from app/replace-file, not the board store by @naeemba in https://github.com/naeemba/dashboard/pull/216
* Run worker panes as Claude screens behind pane run --screen by @naeemba in https://github.com/naeemba/dashboard/pull/218
* One place for the board's actions: card.move, ship and review from the app and the command by @naeemba in https://github.com/naeemba/dashboard/pull/219
* Show what changed in a what's-new popup after an update or rebuild by @naeemba in https://github.com/naeemba/dashboard/pull/220
* Split renderer.ts under the 600-line limit by @naeemba in https://github.com/naeemba/dashboard/pull/222
* Worker screens ask permission as terminal workers do by @naeemba in https://github.com/naeemba/dashboard/pull/224
* Build and publish releases for Linux, Windows and macOS from GitHub Actions by @naeemba in https://github.com/naeemba/dashboard/pull/221
* Add, change and remove projects.yaml entries from the project command by @naeemba in https://github.com/naeemba/dashboard/pull/223
* Ship /adopt-docs with the app by @naeemba in https://github.com/naeemba/dashboard/pull/225
* Run worker screens' sessions in a screen host so their turn outlives the app by @naeemba in https://github.com/naeemba/dashboard/pull/226

### New Contributors
* @naeemba made their first contribution in https://github.com/naeemba/dashboard/pull/1
* @sanabandi made their first contribution in https://github.com/naeemba/dashboard/pull/190

**Full Changelog**: https://github.com/naeemba/dashboard/commits/v2.42.0
