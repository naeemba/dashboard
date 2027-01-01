# Drawer

A side bar on the left of every page: a narrow rail with one button per tool,
Explorer on top, there unless the Files feature is off, and beside it the panel of the tool chosen
(drawer-decision-6, drawer-decision-13). Sessions lists the
Claude conversations the app started for the page, and Memory the gone ones
taken off it, each with what its last report said; Explorer lists the project's
files as a tree, every file and folder read a folder at a time, those git
ignores dimmed, or on the manager's page the files under `~/.dashboard` and
`~/.claude`. On a project page Explorer shows the checkout or one of its
worktrees, the files its branch changed coloured. A changed file opens on its diff in the
[changes panel](#the-changes-panel), beside the worker, whose lines take comments that go to the
branch's agent (drawer-decision-14, drawer-decision-15).
The tools are rows of `DRAWER_TOOLS`, each with
its own key. Over them on a project's page is main's button, which is no tool: it collapses main and
brings it back ([app](../app/README.md#main-and-the-view)), is lit while main is open, and has
main's state dot. Open, the panel pushes the page to its right; closed, only the rail is left. The
panel's right edge, or a pair of keys, makes it wider or narrower, and the width is kept across a
restart (drawer-decision-12). A project's file opens in a tab of its Files view, read only
(drawer-decision-10): markdown rendered, YAML and JSON highlighted with every object and array
foldable, any other text highlighted with its lines numbered, an image as itself, a PDF in
Chromium's own viewer. Quick open (Ctrl+P, docs/keys) and a Claude screen's file link open one there
too, unless Settings opens files in VS Code (nvim-decision-3). The manager's page has no Files view,
and its files open in the same viewer over the page.

## The changes panel

Cmd+D (Ctrl+Shift+R off a mac, keys-decision-9) opens a branch's changes to the right of a project's
terminals, and closes them; so does the branch button on a worker's frame. The panel has the branch,
its pull request and the changed files at the top, each with its A, M or D and its lines added and
removed, and under them every file's diff, one after another. It follows the focused worker as
Explorer does, and shows on the terminals view alone.

A diff is drawn in one column or split, the old code left and the new right; the choice is kept
across a restart. While the panel has the keyboard no key of the terminals view is heard (the `diff`
scope), so Escape goes back to the pane rather than stopping its turn.

## Files

Folders: `src/main/drawer/`, `src/renderer/drawer/`, `src/shared/drawer/`.

- The tools: `DRAWER_TOOLS` in `drawer.ts`, their keys in
  `src/shared/keys/drawer-actions.ts`, their looks in `drawer-view.ts`
- Lists and resume: `drawer-files.ts` (the Explorer's folders, quick open's
  files, the viewer's read), `drawer-ipc.ts`, `drawer.ts`
- The Files view: `file-tabs.ts` (tabs opened, closed, walked, read back from
  the saved layout), `files-view.ts`, its keys in `src/shared/keys/files-actions.ts`
- What a branch changed (drawer-decision-14): `branch-changes.ts` (what git is asked),
  `changes.ts` (its answers read, a diff's lines and numbers), `explorer-places.ts` (the
  folders, and the panes at work in each), `open-code.ts` (VS Code), all answered by
  `changes-ipc.ts`; on screen `explorer-changes.ts` (the rows over the tree, the
  changed-only tree, which folder Explorer stands in), `explorer-branch.ts` (when each is
  read again), `explorer-rows-view.ts`
- The changes panel: `diff-panel.ts`, `diff-panel-rows.ts` (its rows and the list's keys),
  `diff-stack.ts` (the diffs in one scroll: when each is read, where the keys land),
  `diff-layout.ts` (split or one column, kept), `diff-panel.css`, its keys in
  `src/shared/keys/diff-actions.ts`
- A viewer drawn into the page, a Files tab or a file of the changes panel: `sheet-host.ts`
- A diff and its comments: `diff-rows.ts` (its rows, keys, changes, ranges and split halves),
  `diff-chunks.ts` (the stretches drawn only near the view, drawer-decision-17),
  `diff-viewer.ts`, `line-comments.ts` (a comment), `comment-store.ts` (kept in the window's
  storage), `comment-message.ts` (a chip's words, and the comments written out), `comment-chips.ts`
  (which pane each is for), `comment-chip-strip.ts` (the chips over a box or in a pane's foot),
  `comment-chips.css`, `send-comments.ts`; whose they are, and typing them to a terminal, is
  `actions/pane/comment.ts`
- How a file is opened, from Explorer, quick open or a link: `file-doors.ts`
- The width: `drawer-edge.ts` (its bounds and where it is measured), over
  `src/renderer/app/edge-size.ts` (a size kept, held to a least and a share, stepped) and
  `src/renderer/app/resize-edge.ts` (the edge dragged, the keys, the size drawn and kept), both the
  terminal panel's too; the drag itself is `src/renderer/app/pointer-drag.ts`, the pane edges' too
- On screen: `drawer-rows.ts`, `drawer-view.ts`, `doc-viewer.ts`,
  `main-button.ts` (the rail's button for main, app-decision-5),
  `open-in-viewer.ts` (a read file shown by kind, in a Files tab or over the
  manager's page), `front-matter.ts` (the fields on top of a markdown file), `drawer.css` and
  `src/renderer/app/frame-v3.css` for the rail's look and the panel's colours, `doc-viewer.css` (the
  markdown page); the viewer's dialog over the manager's page is styled in
  `src/renderer/app/dialogs-v3.css` and `src/renderer/chat/chat-dialogs-v3.css`
- Text other than markdown: `data-folds.ts` (lines, folds, keys),
  `data-viewer.ts` (also the manager log's entry popup, which hands it a copy
  key)
- The viewer reuses the Claude screen's `chat-markdown.ts` and the sheet of
  `viewerOverlay` in `overlay.ts`; neither is this feature's
- Memory: `removedAt` and `report` on a row, `inMemory`, `removed` and
  `reportSummary` in `session-index.ts`, kept by the store's `reported` as a
  worker's stop lands; the move is session.remove (`actions/session/remove.ts`)
- A session's dot: `session-state.ts` in `src/shared/drawer/` (where it runs, its colour and word),
  answered with each row by `drawer-ipc.ts` from the roster's `statusOf` in `session-lines.ts`
- The session index it reads is the workers feature's: `session-index.ts`,
  `session-index-store.ts` (see [workers](../workers/README.md))

## Scenarios

- Given any page, the manager's included, then the drawer's button, its icon
  alone with "Sessions & files" as its tooltip, is at the left of the title row,
  so the row does not move between tabs.
- Given a project page, when you click the drawer's button at the left of the
  title row or press Ctrl+Shift+D, then the panel opens beside the rail on the tool
  it last showed (Explorer the first time), and the page moves to its right, the
  panes resized to the room left.
- Given any page, open or closed, then a rail down its left edge holds one icon per
  tool, Explorer, Sessions then Memory, the one shown lit while its panel shows, and
  the tool's name heads its panel.
- Given a project page with main open, when you click main's button at the top of the rail, then
  main collapses, wherever the keyboard is; clicked again, main is back with the keyboard in it.
- Given a collapsed main that asks something, then the button's dot is red; yellow is main at work
  and green main ready, as in its header.
- Given the manager's page, then the rail has no main's button.
- Given any page, when you click the gear at the foot of the rail, then the settings screen opens,
  as its key (Ctrl+,) does. It is no tool: it has no panel and never lights.
- Given any page, when you press a tool's key (Ctrl+Shift+S Sessions,
  Ctrl+Shift+F Explorer, Ctrl+Shift+M Memory) or click its icon in the rail, then the panel opens
  on that tool, or the open panel shows it with the filter emptied; pressed or clicked again while
  it shows, it hides the panel and leaves the rail, the panes resized to the room left.
- Given the drawer is open, when you switch to another tab, the manager's
  included, then it stays open on the same tool and lists that page; the
  keyboard goes to the page, as after any switch, and each project's open
  folders are as it left them.
- Given the open drawer, when you drag its panel's right edge, then the panel
  widens or narrows under the pointer, from 240 pixels to half the page, the rail
  kept as it is, and the panes are measured again at each new width; let go, the width is kept, and
  Escape while still holding puts it back as it was.
- Given the drawer has the keyboard, when you press Alt+= or Alt+-, then it is
  40 pixels wider or narrower, within the same bounds, on either tool, and kept.
- Given a width kept, when the app starts again and the drawer opens, then it
  opens at that width; a window too narrow for it shows half the page instead.
- Given the drawer is open, when you press Escape with the filter empty,
  Ctrl+Shift+D or the button, then the panel closes and only the rail is left.
- Given text in the drawer's filter, when you press Escape or delete it, then
  the filter is empty and the list is back at the row it had before you typed.
- Given the drawer, when you type, then the tool shown is narrowed to what
  matches; the arrows walk the rows and a click does what Enter does on the row
  it lands on.
- Given Explorer on a project page, then it lists every file and folder in the
  project's top folder, hidden ones and `.env` included, and reads a folder
  only when it is opened, so node_modules costs nothing until expanded
  (drawer-decision-7). What git ignores, node_modules or build output, is
  listed dimmed, and a dot file or folder slanted, a row both dimmed and
  slanted when it is both; `.git` is never listed. A folder that is not a
  repository lists everything, nothing dimmed. A submodule or a link to a
  folder is a folder row.
- Given Explorer, when you press Alt+Shift+I or Alt+. (or turn over the
  Explorer rows of the settings screen, `explorer.showIgnored` and
  `explorer.showHidden`), then what git ignores, or every dot file and what is
  inside a dot folder, leaves the tree and the filter, or comes back, and the
  status bar says which, e.g. "Explorer leaves out dot files". An ignored
  folder, node_modules or dist, goes with everything in it. Both are on as
  shipped (drawer-decision-11). On the manager's page `~/.claude` is a root,
  never hidden; dot files inside it are.
- Given a file anywhere on disk, a `.env`, another project's or one under
  `.git`, when a link names it or Explorer lists it, then the viewer opens it,
  read only (drawer-decision-8).
- Given Explorer with an empty filter, then the files are a tree: at each level
  its folders, closed, then its files, README first, each group by name as VS
  Code sorts it, case ignored and `file2` before `file10` (`tree-order.ts`); a
  folder opened stays open the next time the drawer opens.
- Given Explorer, then a folder's icon shows it closed or open, and a file's
  icon and colour its type, as VS Code's do: code blue, JSON and YAML yellow,
  a test green, markdown and text in the row's grey (`file-icons.ts`). Each
  colour is a theme colour by name, so a theme in settings repaints it.
- Given a closed folder row, when you press Right or Enter, then it opens; Right
  again steps to its first row. Given an open folder, when you press Left or
  Enter, then it closes; Left on a row inside one steps to that folder.
- Given Explorer on a project page, when you type part of a file's path, then
  every file quick open finds is searched, git's tracked files and the untracked
  ones it does not ignore, folders never opened included, and the best 100 are
  listed flat in quick open's order (`file-match.ts`, docs/keys): its name, its
  folder dim beside it, the matched letters marked. What git ignores,
  `node_modules/` or `out/`, is never matched, though the tree lists it dimmed
  (drawer-decision-9). In a folder that is not a repository it searches the
  folders read so far. Dot files are matched only while Explorer lists them.
  Left and Right move the caret in the filter.
- Given a match, when you press Enter or click it, then the filter empties,
  every folder its path runs through opens and its row is highlighted in the
  tree, and the file opens in the Files view as Enter on its row would.
- Given a file row on a project page, when you press Enter or click it, then the
  page goes to its Files view with the file in a tab beside the one in front,
  or its tab brought forward when it is open, and the file read again from the
  disk; the drawer stays open with the keyboard in its filter, so Down goes on
  to the next file.
- Given Explorer on a project page, then its first row names the branch it shows with the
  lines added and removed in all, its pull request and that one's checks are under it when
  there is one, then `Show changed files only`, `Send to agent` while a comment waits and
  `Open in VS Code`. They are rows the arrows walk; the highlight starts on the tree's
  first row below them.
- Given a focused worker at work in a worktree, when Explorer opens or that worker takes
  the focus, then Explorer shows that worktree. Focusing main, or a shell in no worktree,
  leaves the folder shown, and so does going to another tab and back.
- Given Explorer, when you press Enter on the branch's row or Alt+W, then a list of the
  checkout and every worktree opens, the panes at work in each beside it, and the chosen
  one is shown until another worker is focused.
- Given a branch with changes against its base, committed or not, then an added file is
  green with an A, a modified one yellow with an M, a deleted one red and struck through
  with a D, each with its lines added and removed, and a folder over one is coloured too.
  They are read again every 10 seconds, the pull request every minute.
- Given Explorer, when you press Alt+C or Enter on `Show changed files only`, then the
  tree is the changed files alone, its folders open; again, every file comes back.
- Given a changed file in Explorer, when you press Enter on it, then the changes panel opens at
  its diff from the base, the number before and after beside each line, and the keyboard stays in
  Explorer. Enter on a changed submodule shows the commit it moved to, and Right opens its folder.
- Given a project's terminals, when you press Cmd+D, then the changes of the focused worker's
  branch open right of them with the keyboard on the file list, and the panes are narrower; again,
  they close and the keyboard is back on the pane. On any other view it goes to the terminals first.
- Given a worker, when you click the branch button on its frame, then its changes open beside it,
  or close if they are what is showing.
- Given the changes panel, when you focus another worker, then it shows that worker's worktree;
  focusing main leaves it. When the page, the view or the project changes and you come back, then it
  is scrolled where it was.
- Given the file list, when you click a file or press Enter on it, then the panel scrolls to its
  diff and the keyboard is in it. The arrows walk the lines and go on into the next file, N and P
  walk the changes, F opens the whole file, O or Alt+V VS Code at the line, Enter on the file's row
  nvim or VS Code (nvim-decision-3), Tab goes between the list and the diff, and Escape back to the
  pane.
- Given a diff, when you press T, or Enter on the layout's row, then old and new are side by side,
  a changed line beside the one it replaced; again, one column. The next launch opens on the same.
- Given the panel, when you drag its left edge or press Alt+= or Alt+-, then it is wider or
  narrower, and keeps that width across a restart.
- Given a diff in sight whose file changes, then it is read again within 10 seconds, the line at the
  top of the view still there, and a comment being typed is left alone. An image is shown as itself;
  a file with no line to compare says why.
- Given a line of a diff, when you press C or click the + in its gutter, then a box opens
  under it: Enter keeps the comment, Shift+Enter starts a line, Escape drops what was
  typed. V, or a Shift click, chooses a range first. Enter on a comment not sent yet edits
  it, and Delete, there or on its row in Explorer, removes it. That row is under the file,
  or over the tree with the file's name when the file has no row there.
- Given a comment's row in Explorer, when you press Enter on it, then the changes panel opens on
  the comment, under its lines wherever they are now, with their numbers now.
- Given a comment, when Enter keeps it, then it is a chip over the message box of the agent at work
  in that folder, or of main when none is: the file's name, the line and your words, cut short.
  Several stand in the order written, and what you type in the box is left alone.
- Given a chip, when you point at it, click it, or select it with the attachments key (Alt+D, again
  to go on from the images), then the file, lines, quoted code and comment show over it. The arrows
  walk the chips; the x, Delete, or Backspace in the empty box deletes the comment, in the panel
  too. One edited in the panel changes on its chip.
- Given chips, when you press Enter in the box, S on the diff, or Alt+S or Enter on `Send to agent`
  in Explorer, then what you typed goes with every comment written out under it, asking for an
  answer to each in order, headed by its comment. They stay in the panel, marked sent. Each names
  its branch, and to main its folder too. S, Alt+S and the row also take the keyboard to the pane,
  and take in comments from before a restart, which have no chip yet.
- Given a slash command in the box, then it goes alone and the chips stay; S says so instead.
- Given a message taken back with Up before it was read, then your words are in the box and the
  comments are chips again.
- Given a worker running in a terminal, then its chips are at the foot of its pane, and its prompt
  holds nothing of them. S and the arrow at their end type all of them out to it as one prompt,
  those of a branch it has left too; Enter in the prompt sends only what is typed there. Once its
  agent is at work in none of their folders, the arrow sends nothing and says so.
- Given a worker closed with chips on it, then its comments wait in the panel, and the next pane
  given its number has none of them.
- Given a comment half typed, when you switch to another project, then it is a chip on its own
  project's agent: the other project's main never gets it.
- Given several agents in the folder, then the focused one gets them. With none of them focused
  a comment gets no chip and is not sent, and you are told which to choose from. An agent on this
  project's page is taken over one on another's. Text that could not be typed leaves them waiting.
- Given VS Code's `code` command on this machine, when you press Alt+V, then it opens the
  highlighted file, a comment's at its line, and Enter on `Open in VS Code` the folder.
  Without `code`, on Windows, or in a window on another machine, the row is not there. In the
  Files view Alt+V opens the file in front, in the window of the checkout or worktree that holds
  it. On a Claude screen it is the summary view's key.
- Given the Files view, when you press Ctrl+Tab or Ctrl+Shift+Tab, Ctrl+W
  (Cmd+W), or Ctrl+Shift+T (Cmd+Shift+T), then the next or previous tab comes
  forward, the tab in front closes, or the last one closed opens again where it
  was scrolled to. A click on a tab brings it forward.
- Given a project with file tabs open, scrolled, when you go to another project
  and back, or restart the app, then the same tabs are open, the same one in
  front, each scrolled where it was.
- Given a tab whose file can no longer be read (renamed, or gone with a branch
  switch), when it is shown, then its sheet says why under the Edit row, and the
  tab stays until you close it.
- Given files open in VS Code (Settings), when you open one from Explorer, quick open or a Claude
  screen's link, then it opens there and not in a tab. A changed file still opens on its diff.
- Given the Files view with no tab open, then it says how a file gets there.
- Given a markdown file row, when you press Enter or click it, then the file is
  shown rendered as markdown: tables, highlighted code, and the images the file
  points at.
- Given a markdown file with YAML front matter, when it opens, then its fields are a table above the
  text: names on the left, values as typed on the right, a list as tags, a map as YAML,
  `null`, nothing or an empty list as "empty". Front matter that does not parse is shown as written.
- Given a markdown file that opens on a `---` rule with a blank line under it, when it opens, then
  it has no fields and all of its text is shown.
- Given a card's file, when it opens, then the marker line above each comment is small and grey.
- Given any other text file, `src/main.ts` or a `Makefile`, when you press
  Enter, then it is shown highlighted as the language its extension (or, with
  none, its name) names, each line numbered; a language the highlighter does not
  know is shown as plain text, numbered.
- Given a text file with a line wider than the viewer, when it opens, then the
  line wraps inside the viewer, its number beside its first row. Each line takes
  its direction from its own first letter: a Persian line sits on the right and
  reads from its start, an English one on the left, and every number stays on
  the left.
- Given a file link with a line on the Claude screen (`src/main.ts:42`), when you
  click it, then its tab in the Files view opens on that line, centred, with the folds that
  hid it opened, and lights it a moment; the arrows and Enter start on the fold
  the line heads or sits in, else the last one shown above it. A markdown file,
  a pretty-printed JSON one or a line past the end opens at the top. A tab
  restored scrolled down starts the keys on the Edit row, so the first Down
  walks from the top of the file.
- Given a `.png`, `.jpg`, `.gif` or `.webp` file, when you press Enter, then the
  viewer shows the image, no wider than the window.
- Given a `.pdf` file up to 5 MB (the PDF tile's limit, `pdfRefusal`), when it
  opens, then its tab shows it in Chromium's PDF viewer, as the tile's sheet
  does; on the manager's page it opens on that sheet. One over 5 MB says so.
  With the keyboard in the PDF, the tab keys still walk, close and reopen tabs,
  and Escape gives the keyboard back to the tab (`viewerKey`).
- Given a binary file, one over 2 MB, or a pipe, socket or device, when you
  press Enter, then the viewer shows one line saying it cannot be shown and
  why; its Edit row still opens it in the editor, except a pipe, socket or device,
  which Edit refuses: only a regular file reaches an editor (`firstFile`).
- Given a YAML or JSON file row, when you press Enter, then it is shown
  highlighted: keys, strings, numbers, booleans, null and YAML comments each in
  their colour; JSON pretty-printed with a two-space indent and unnumbered, YAML
  as written and numbered.
- Given the YAML or JSON viewer, then every object and array (mapping and
  sequence) that spans lines has a fold marker on the line naming it; the arrows
  walk the Edit row and those lines, Right or Enter unfolds, Left or Enter
  folds, Left on a folded line steps out to the fold around it, and A folds all,
  or unfolds all once all are folded. A click on a fold line does what Enter
  does there. With nothing that folds, the arrows scroll and the keys line says
  only that.
- Given a YAML or JSON file over sixty lines, when it opens, then only its top
  level is in sight, every fold under it closed; a shorter one opens unfolded.
- Given a YAML or JSON file that does not parse, when it opens, then it is shown
  as plain text under one line saying where reading it failed.
- Given a YAML or JSON file over 500,000 characters, when it opens, then it is
  shown as written, unhighlighted and with nothing to fold, under one line
  saying it is too large to highlight; so is any other text file that size.
- Given a markdown file's tab, when you press the arrows or the Page keys, then
  the file scrolls; Escape closes nothing there.
- Given a file's tab, when you press Enter or click its Edit row at the top, then
  the file opens in the project's nvim, or in VS Code when Settings says so or nvim is turned off
  (nvim-decision-3). With neither, a tab read from then on has no such row, and a diff's row in the
  changes panel opens the file in Files. A tab
  already open keeps what it was drawn with, the row or none, until its file is opened again.
- Given the viewer over the manager's page, when you press Escape or click the
  dark margin, then the viewer goes and the keyboard is back in the drawer's
  filter.
- Given a link in the viewer, when you click it, then it opens in the browser; a
  link to another file is not followed.
- Given the Sessions list, then each row starts with a dot saying how the session stands: yellow
  working (paused on its own work, silent a while or waiting out the usage limit included), red
  needing an answer, green done, grey idle in its pane (an agent not yet prompted, or whose turn
  was interrupted, included), on the Claude screen, or closed when no pane runs it. The state is the
  one `pane list` reads, the dot's word is its tooltip and what a screen reader says, and it follows
  the session as its pane's state changes, a turn ended by Escape within about 35 seconds.
- Given a session row, when you press Enter, then a new worker pane opens in the
  folder the session ran in, carrying the conversation on as what it last ran
  as: a Claude screen for one that ran on a screen, `claude --resume <id>` in
  the terminal for one that ran in a terminal, and pane run's default (a screen
  off Windows) for a row from before the kind was recorded; started by
  pane.dispatch (actions-decision-5, workers-decision-8); the page goes to the
  terminals view with the keyboard in that pane; a busy pane is never used.
- Given the drawer, when you click a row that leaves it open (Load more, a
  refused resume), then the keyboard stays in the drawer's filter box.
- Given a session still running in a pane or on the Claude screen, when you
  press Enter on it, then it is refused and the status bar says where it runs.
- Given the Claude screen's session has ended, or has not started yet, when you
  press Enter on the conversation the Claude screen will resume, then it is
  refused as running on the Claude screen.
- Given a conversation the drawer resumed into a worker pane, when you pick it
  in the Claude screen's `/resume`, then it is refused and the status line says
  which pane runs it.
- Given a session row, when you press F2, then a box asks for its new name; an
  empty one is refused, and the new name is the one the Claude screen's
  `/resume` lists too (session.rename, actions-decision-7).
- Given a gone session in Sessions, its pane closed and its dot grey, when you
  press Delete with the filter empty or click the × at the end of its row, then
  it leaves Sessions for Memory (session.remove). One still running is refused
  with where it runs, and so is one that ran under a minute ago, which may be
  running where the half-minute sweep has not looked. Its row is kept, so its
  label is never handed out again.
- Given Memory (Ctrl+Shift+M), then each entry shows its label, the outcome its
  worker's last report gave (its `Outcome:` line, else its first line), the pull
  request its `Pull request:` line named (else the first one it links) and when
  it last ran. The report is cut down and written to the session index as each
  stop lands, so it outlives the pane and a restart. A later reply with no
  `Outcome:` line, such as "Yes, CI is green", never replaces a report that had
  one, and a report naming no pull request keeps the one already kept. The
  filter finds an entry by its outcome too.
- Given a Memory entry, when you press Enter or click it, then it resumes as a
  Sessions row would, and once it runs again it is back in Sessions: at once
  from the drawer, at the next sweep when resumed anywhere else.
- Given more than fifty sessions, when you reach the Load more row and press
  Enter, then fifty more are listed.
- Given the manager page, when you open Explorer, then it lists two closed
  folders, `.dashboard` and `.claude`; opening one reads that folder alone, its
  files and its folders, and the filter finds only files in folders read so
  far: there is no repository to list the rest.
- Given the manager page, when you press Enter on a file, then it is shown in
  the viewer with no Edit row, and Enter or Escape closes it; the manager has no
  nvim.
- Given the manager page, then its sessions are the manager's own conversations,
  or none with a line saying so.

## Open questions

- A link from one file to another prints as text in the viewer: the renderer
  keeps only links that open in the browser (drawer-decision-2).
- A Claude typed into a shell by hand is not the app's launch and is not
  listed (drawer-decision-1).
- On the manager's page the filter does not find a file in a folder never
  opened (drawer-decision-3); a project's Explorer does (drawer-decision-9).
- The filter never finds a file git ignores, though the tree lists it
  (drawer-decision-9).
