# Drawer: decisions

Settled questions. Read the entry before re-litigating it.

## drawer-decision-1: What the drawer lists, and where its button is

**The button is in the title row, at the left of the tabs**, not in the page.
Closed, the drawer takes no room at all and the button is all there is of it.
Open, it pushes the page aside (drawer-decision-2 replaced lying over it). Its
key, Ctrl+Shift+D, opens and closes it too (bare Ctrl+D is end-of-file in every
shell). drawer-decision-3 put the button on the manager page too.

**Sessions come from the app's own index, never from `~/.claude/projects/`.**
A worker in a card's worktree lands in another slug folder there and would be
missed. Every Claude the app starts gets an id the app chose, recorded before it
starts: `--session-id` on a worker's and a card agent's command line. Main's
conversation is reported from the session's own lifecycle: every init reports
its id (a resume of the remembered one included), and a `/clear` or the end of
the session reports none. Its first init adds its row; the SDK's own `sessionId`
option would add nothing the index does not already have.
The index is in the app's records (records-decision-5), keyed by project path,
because sessions are one person's and `board.json` is tracked. Labels are
`<project>-<n>`; F2 renames one.

**Last used** moves when the drawer resumes a session, and when the token sweep
finds it running (a pane's, or main's while its session runs) and its last use
is five minutes old: moving it every half-minute sweep would write the row
for an age no row can show. Main's init leaves an existing row alone.

**A resume is always a new worker pane**, so it is never typed into a busy one.
It is refused while the conversation runs anywhere the app can see — a pane, by
the sweep's reading, or the Claude screen — because two Claudes on one
conversation each write their own turns into it. On the Claude screen means the
conversation its session runs now, or the one it will resume on the next
prompt (kept in the records, read at launch and written as it changes). Main
resumes that one without asking, and two windows leave it running nowhere yet:
between a project opening and its session's init, while the SDK loads, and
after main's session ended (a crash, say) and was not restarted, when the next
prompt resumes it. The reverse holds too: the Claude screen's `/resume` refuses
a conversation a worker pane runs, such as one of main's older ones the drawer
resumed into a pane. Both ask `stillRunning` in `session-index.ts`.

**No document pane.** The card waited on one built from the Claude screen's
markdown renderer; that pane was never built. drawer-decision-2 opens a doc in
a viewer instead.

Watch for: a Claude typed into a pane by hand is not an app launch and is not
listed. A sweep that has not run since a pane's Claude started does not know it
is running, so a resume in the first half minute is not refused.

## drawer-decision-2: Push the page, a tree of docs, a viewer rather than a pane

From using #161. Lying over the page hid the left of main's pane, the one the
drawer is opened beside, so **the open drawer pushes the page to its right**:
every page after it in `#pages` starts where it ends, and the panes are measured
again on opening and closing, the way a window resize measures them. A pane
measured once at the new width is a shell told its real size, not a full-width
terminal drawn in a narrower box.

**The docs are a tree**, closed folders until opened, because a flat list of
every file under docs/ was most of the drawer before a session showed. The
filter still searches every file, flat and by whole path, so finding a doc never
means opening folders first. Left and Right walk the tree only with the filter
empty; with text in it they belong to the caret. Opened folders are remembered
while the app runs, not across a restart.

**A doc opens in a full-screen viewer, not a pane**: the sheet the Claude
screen opens an image on (`viewerOverlay`), drawn by the Claude screen's own
renderer (`chat-markdown.ts`). Neither was copied. A pane would take a slot in
the grid for something read once and put away. The viewer's Edit row is its
only row and always highlighted, so Enter is Edit and Escape is close, the keys
every sheet already answers. drawer-decision-10 replaced the viewer over a
project's page with its Files view; the manager's page keeps it.

**The renderer was left as strict as the Claude screen needs it.** It shows an
image only carried inline and never reads the disk, so main reads a doc's
relative images, from inside the project only, and sends them beside the text as
data URLs, keyed by the address the doc gives each (`imageUrls` in
`docs-list.ts`); the renderer swaps an image's address for its data URL only
where marked reads an image, so image syntax shown as code stays as written. The
read itself is refused for any file not under the project's docs/ (`docScope`),
so the channel is not a way to read any file the app can. A relative link stays
text: following it would mean a second rule about which links the renderer
keeps.

Watch for: an image over a few megabytes travels as base64 in the reply's
`images`, beside the text.

## drawer-decision-3: An icon on every page, the manager's folders read a folder at a time

From using #162. The button was its icon and "Docs & sessions", and was hidden
on the manager page: switching to the manager made the title row jump. **The
button is its icon alone**, the words its tooltip and accessible name, **on
every page**.

**On the manager page the drawer lists the markdown under `~/.dashboard` and
`~/.claude`**: the manager's folder and Claude's config, where its notes, rules
and memory live. `~/.claude` holds thousands of files (`projects/`, `plugins/`,
caches), so it is **never walked**. The tree starts as the two folders, closed;
opening one asks main for that folder alone, its markdown and its subfolders,
and every open folder is read again when the drawer opens. A folder is listed
before anything in it is read, so it may turn out empty. A link to a folder is
listed as a folder (`rules/` and `commands/` are often links into a dotfiles
repository), and a broken link is left out. The filter searches
only what has been read, which keeps it bounded: a doc in a folder never opened
is not found. A search that walks `~/.claude` on each keystroke is what this
avoids. Opening a folder in a project reads its docs/ again too, one path for
both pages; docs/ is small. drawer-decision-6 replaced this: a project's files are
read once, and only the manager's page reads a folder again as it opens.

`docs:read` asked from the manager page takes markdown under those two folders
only, and its images only from the same folder (`docScope`); anything else is
refused as a value (errors-rule-2). The check is on the path as given, not on
where a link points, because `~/.claude` files are often links into a dotfiles
repository. drawer-decision-6 replaced this channel with `files:read`, which
takes any file under those folders that holds no secrets (`readScope`).

The one other file `docs:read` takes is a memory file the context popup opens, and only one the
latest context measure named (chat-decision-14).

The manager has no nvim, so its viewer has no Edit row. Its sessions are the
index's rows for `~/.dashboard`, where its main and workers run.

Watch for: a folder holding thousands of entries lists them all as rows when
opened; only markdown and folders are kept.

## drawer-decision-4: Open or closed is one value for the whole app

From using 2.41.0: open the drawer, switch to another project, come back, and
it was closed. Every redraw of the title row put the drawer away once another
page was in front, so a tab switch closed it. **Open or closed is now one value
for the app**, not each page's: open, it stays open on every tab, the manager's
too, until its button, its key or Escape closes it. A tab switch lists the page
now in front, read afresh, with an empty filter.

Per-project was the other choice: each page remembering whether its drawer was
open. It was not taken because the drawer is something you keep beside you
while moving between projects, and a per-page value means opening it again on
every tab you visit.

**A switch does not take the keyboard.** It goes to the page, as after any
switch; only opening the drawer puts it in the filter. What each project's tree
has open is still kept per project. A project whose folder has gone has nothing
to list, so the open drawer is out of sight there and back on the next page.
The open state is not kept across a restart. `drawerFollows` in
`drawer-rows.ts` decides.

**The drawer's key still only opens or closes it.** After a switch the drawer
is open with the keyboard on the page, and the key closes it there; reaching
the filter takes the key twice, or a click on the filter box. Making the key
focus the filter when the drawer is open but unfocused was the other choice.
It was not taken because the button and the key share one toggle, and a click
on the button moves focus out of the drawer, so the button could then never
close it; splitting the two is more change than the extra key press is worth.

Watch for: opening a doc's Edit or resuming a session still closes the drawer,
on purpose: both send the keyboard to a pane.

## drawer-decision-5: YAML and JSON in the viewer, one walk for both

The drawer listed only markdown, so `projects.yaml` or `settings.json` under
`~/.dashboard` and `~/.claude` had to be opened in nvim to be read. **The
drawer now lists `.yaml`, `.yml` and `.json` beside `.md`**, under the same
roots and the same refusal: `docKind` in `src/shared/drawer/drawer.ts` names a
doc by its extension, `docScope` refuses anything else, and the viewer picks how
to draw a file from the same answer. A file whose name starts with a dot is
never a doc, so `~/.claude/.credentials.json`, Claude Code's login, is neither
listed nor read. drawer-decision-6 replaced `docKind`, `docScope` and the
dotfile rule with `fileLanguage`, `readScope` and `holdsSecrets`.

**JSON is pretty-printed and then read as YAML.** JSON is a subset of YAML, so
the `yaml` package's node ranges give the folds of both from one walk, and
highlight.js, which the Claude screen already ships with `yaml` and `json`
grammars, colours them. YAML is shown as written, its comments kept; parsing it
into a value and printing it again would drop them. A file that does not parse
is shown as written under one line with the parser's own first line, which says
where. Going through `JSON.parse` costs one thing: a number past what a double
holds shows rounded, as JavaScript reads it; nvim, through Edit, has the file
as written.

**A fold is a collection that spans lines, under the line naming it**: the key
or the `-` it is the value of. A sequence item whose first key holds a
collection puts two folds on its `-` line; the item's own, the outer one, keeps
it. A flow collection, `{ ... }` or `[ ... ]`, keeps its closing line in sight.
The root never folds; folded, it would hide the whole doc behind its first
line. A doc longer than sixty lines opens with every fold closed, which leaves
the top level in sight. A doc over 500,000 characters (`FOLD_SIZE_LIMIT`) is
shown as written, unhighlighted and with no folds, under a line saying so:
pretty-printing, parsing and highlighting a few megabytes holds the window for
seconds, and `~/.claude` has JSON files that size.

The rows the arrows walk are the Edit row and the fold lines, so a fold is
reachable without the mouse (conventions-rule-1); the arrows no longer scroll
this viewer as they do the markdown one, unless nothing in the doc folds, and the
Page keys still do. The keys are the viewer's own, like the drawer's F2, not rows
in `actions.ts`.

Watch for: highlight.js leaves a span open across a line break (a block
scalar), so `splitLines` closes and reopens it at each line; a fold that hides
half a span would otherwise colour the lines after it.


## drawer-decision-6: A strip of tools, and an Explorer of every file git sees

The drawer was one list, docs on top and sessions under them, and the docs were
only markdown, YAML and JSON under `docs/`. **It is now a side bar of tools**: a
strip of icons down its left edge and the chosen tool's panel beside it,
Sessions and Explorer for now. A tool is a row of `DRAWER_TOOLS` in
`src/shared/drawer/drawer.ts`: the strip, the per-tool keys
(`drawer-actions.ts` makes a `project-drawer-<tool>` row from each) and the help
dialog all read the list, so a new tool is a row there, its look in
`drawer-view.ts` and what it lists. One panel shows at a time, so each tool has
the whole height, and Ctrl+Shift+D opens the drawer on the tool it last showed.
A tool's key opens the drawer on it, or switches to it, or closes the drawer
when it is the one showing, which is what a click on its icon does too.
Ctrl+Shift+S and Ctrl+Shift+F, since Ctrl+Shift+E is the browser's revoke key.

**Explorer lists what git sees**, through the same `projectFiles` the Claude
screen's `@` list uses: tracked files and the untracked ones git does not
ignore, so node_modules and build output stay out without a list of our own. A
folder that is not a repository lists nothing rather than walking a disk.
Walking the folder with readdir and our own ignore list was the other way; it
would have listed what `.gitignore` already says is not the project. The
manager's page keeps its two roots, read a folder at a time
(drawer-decision-3), now listing every file in them. drawer-decision-7 replaced
this: the Explorer reads the project a folder at a time too, and quick open
keeps `projectFiles`.

**The secrets rule narrows from every dotfile to the ones that hold secrets**:
`.env` and its variants, `.envrc` among them, any `.…credentials…` file, `.netrc`, `.npmrc`,
`.pypirc`, `.pgpass`, and anything under `.git`, whose config can carry a token
in a remote's address (`holdsSecrets` in `drawer-files.ts`). Hiding every
dotfile would have hidden `.github/` and `.gitignore`, which are the project.
The viewer reads any file inside the page's folders that is not one of those;
the channel still refuses any other path. drawer-decision-8 replaced this: the
secrets rule is gone and the viewer reads any file on disk.

**The viewer opens any file.** Markdown and foldable YAML and JSON are as
before. Any other text goes through the data viewer with no folds, highlighted
by highlight.js's common grammars under the file's extension, or its name for a
`Makefile`, with its lines numbered; pretty-printed JSON is the one view left
unnumbered, since its lines are not the file's. Main says what a file is before
the renderer draws it: an image by extension comes back as a data URL, a file
with a NUL in its first 8000 bytes (git's test) or over 2 MB comes back as one
line saying so, and the Edit row stays on all of them.

## drawer-decision-7: Explorer reads a folder at a time, every file, the ignored dimmed

**The project Explorer lists what is on disk, as VS Code's does**, not what git
sees (drawer-decision-6). It reads the project's top folder, then each folder as
it is opened, the way the manager's page reads its roots: every file and folder,
hidden ones too, so node_modules costs nothing until it is expanded. What git
ignores is listed and dimmed, from one `git check-ignore --stdin` per folder
read; a folder that is not a repository lists everything undimmed. `.git` is
the one name left out, as VS Code leaves it out.

**git is asked from the project's own folder, never the opened one**, with each
name given as its path from there. A cloned project can ship a folder laid out
as a repository whose `config` names an fsmonitor command; git run inside that
folder takes it as the repository and runs the command, so expanding the folder
ran it. Every git the app runs also carries `SAFE_GIT` (`src/main/app/git.ts`):
`safe.bareRepository=explicit` and `core.fsmonitor=false`, which covers the
manager page's roots, read from the opened folder. The cost: a folder opened
through a link to a folder in the project goes undimmed, since git refuses a
name beyond a link.

The person asked for it: a file the project makes but git ignores (a build's
output, a local config, a `.env`) could not be looked at from the drawer, only
from nvim. Walking the whole project at once was the other way; it would read
node_modules on every open.

**Quick open and the Claude screen's `@` list keep `projectFiles`**, git's list,
so node_modules never floods a search. The Explorer's filter, like the manager
page's, finds only files in the folders read so far; quick open is the search
over the whole project. drawer-decision-9 replaced this for a project's
Explorer: its filter searches the whole project.

## drawer-decision-8: The viewer opens any file, and the secrets rule goes

**The viewer reads any file it is handed, read only**: the project's, another
project's, or anywhere on disk, a file under `.git` included when a link names
it. `readScope`, the page's folders as the only ones read, and `holdsSecrets`,
which hid `.env`, `.npmrc`, `.netrc`, credentials files and the rest from the
Explorer, the viewer and the Claude screen's file links, are gone, and with
them the list of memory files the context popup was let read
(`measured-memory.ts`) and the folder each Claude screen link carried for the
read.

The person's reasoning: they are the person's own files, agents read them
anyway, and nvim on the same page already opens them, so the rule protected
nothing and refused the files they asked to see.

A path that is not a regular file, a pipe, socket or device, comes back as one
line saying it has nothing to show, beside the binary and over 2 MB lines
drawer-decision-6 named: reading a pipe would wait on its writer forever.
Its Edit row is refused too: only a regular file reaches nvim, since
`firstFile` in `file-open.ts` keeps a path only when it is one, and the Edit
row goes through it like every other door to nvim.

## drawer-decision-9: The Explorer's filter searches the whole project

From using drawer-decision-7: with the tree read a folder at a time, the filter
found only files in folders already opened, so a file in a closed folder never
showed up. **On a project page the filter searches every file quick open finds**
(`projectFiles`: git's tracked files and the untracked ones it does not ignore),
in quick open's order (`rankFiles`), each match its name with its folder beside
it and the matched letters marked.

**Both halves were already in the app**: `projectFiles`, quick open's list, and
`rankFiles`, its ranking. ripgrep is not on every machine, and fzf would be a
second ranking that disagrees with quick open's. The list is asked afresh each
time the filter takes its first letter, so a file made since is found, and at
most 100 matches are drawn, quick open's limit.

**What git ignores is never matched.** The person, 2026-12-20: `node_modules/`,
`out/` and the like are noise in a search, so the filter and quick open search
the same list; the tree still lists ignored files, dimmed, to open by hand.
While the list is on its way, the folders read so far are searched, their
ignored files left out too.

**Enter on a match reveals it**: the filter empties, every folder its path runs
through opens, its row is highlighted, and the file opens as Enter on its row
would. **Escape with text in the filter empties it** and the tree comes back at
the row it had; with the filter empty it closes the drawer as before.

The manager's page has no repository to ask, nor has a folder that is not a
repository: there the filter finds only the files in folders read so far.

## drawer-decision-10: A Files view of tabs replaces the viewer over a project's page

The person, 2026-12-20: the viewer was a pop-up, so opening another project
meant closing it, and coming back meant opening the file again and finding the
place again. **A project's files open in its Files view**, a sixth project view
(`files`, Ctrl+Shift+O): one tab per file, read only, drawn by the same viewer
code (`showFile` with a `ViewerHost` that puts it in the tab's sheet rather than
`viewerOverlay`). Explorer, quick open and a Claude screen's file link open a
file there, or bring its tab forward when it is open; a link's line is scrolled
to and marked. The manager's page has no Files view and keeps the viewer over
the page, with no Edit row, as before.

**Each project keeps its own tabs** in the saved layout beside its mode: the files
open, the one in front, each tab's scroll in pixels, and the last twenty closed
for the reopen key (`file-tabs.ts`, `parseFileTabs` in main's `session.ts`). A
new tab opens beside the one in front, as a browser's does; a closed one hands
the front to the next, or the one before when it was the last. A tab's file is
read the first time it is shown and again whenever something opens it, so a
restart reads only the tab in front; walking the tabs keeps each as it was,
folds included. Escape closes nothing in a tab: the close key does.

**nvim stays as it was**: the Edit row still opens the file there, and a path a
terminal pane printed still opens in nvim. Whether Monaco editing in the Files
view replaces nvim is to be decided once this has been used.

Watch for: scroll is kept in pixels, so a window of another width comes back a
little off on a long wrapped file.

## drawer-decision-11: Ignored and dot files are listed unless turned off

From using drawer-decision-7: the tree lists every file, the ones git ignores
dimmed, and a person wants node_modules or `.env` out of sight now and then.
**Two settings, `explorer.showIgnored` and `explorer.showHidden`, both on as
shipped**, so nothing goes missing from the tree unasked: a file that will not
show up is worse than one too many. Each is a row of the settings screen and a
key of Explorer's own (Alt+Shift+I, Alt+.), matched by the drawer while its
filter has the keyboard, so a bare letter still types into the filter.

**Each looks its own way**: ignored dimmed, as VS Code greys it; a dot file or
folder slanted, its own name starting with `.`, so a file inside `.github` is
not. Off, a dot folder takes everything inside it out with it, and an ignored
folder too, as git ignores everything under one.

**The filter follows them**: off, the kind is never matched. On,
drawer-decision-9 still holds and what git ignores is never matched; dot files
are.

On the manager's page `~/.claude` is one of the two roots, the page's whole
point rather than a hidden folder, so it stays; the dot folders inside it go.

## drawer-decision-12: The width is dragged or stepped, held to the page, and kept

Benyamin, 2026-12-22: the drawer opened at one width, 380 pixels or 45% of the
page, and could not be made wider for long paths or narrower for a small window.
**Its right edge drags it**, as a pane's edge drags the pane, and **Alt+= and
Alt+-, the keys that grow and shrink a pane, step it 40 pixels** while the drawer
has the keyboard: the window's lookup does not hear those keys then (the drawer
is in `OVERLAY_SELECTOR` while it has focus), so the two never meet. They are
the drawer's own scope, `drawer`, matched by the drawer on either tool, heard
beside Explorer's for the settings screen's clash warning.

It is **never under 240 pixels nor over half the page**, the start width's old
45% cap raised to that half with it. The CSS holds the share
as well (`min(<width>px, 50%)`), so a window made narrower after leaves the page
its half with nothing listening for it. A key steps from the width drawn, not
the one kept, or a width kept on a wider window leaves the narrower key doing
nothing for its first presses.

**One width for the app**, as open or closed is (drawer-decision-4), kept in the
window's `localStorage`: a choice about this screen nothing in main reads, as
the manager's snoozes are (manager-decision-4). It is saved when a drag is let
go and at each key, never at each move.

**The panes are measured at each new width**, as at opening and closing
(drawer-decision-2), and as a window resize measures them: a drag refits them
at most once a frame, so a shell is told its size while it is drawn there. The drag is
the pane edges' own (`pointer-drag.ts`), so Escape while holding puts the width
back, ahead of every screen.

Watch for: the edge lies inside the drawer's box, over the panel's last five
pixels, because past it the browser's web page is a native view that would take
the pointer.

## drawer-decision-13: The rail is always there; a click shows or hides its panel

The user, 2026-12-23: "I want the explorer to be on top of the other items, I
want this part of the drawer to be always there, and only the content of each
one will hide/show when you click it." The drawer took no room while closed,
and its strip of tools showed only while it was open. **The strip is now a rail
of icons down every page's left edge, always shown**, Explorer, Sessions then
Memory, Explorer first in `DRAWER_TOOLS` and so the tool Ctrl+Shift+D shows
before any other was chosen.

Open and closed (drawer-decision-4) now mean the panel: a tool's icon or key
shows its panel beside the rail, switches the panel to it, or hides the panel
when it is the one showing, the rail left. `drawerToggle`'s open, switch and
close are unchanged; only what they show or hide moved from the drawer to its
panel. The panes are measured again when the panel shows or hides
(drawer-decision-2), as before.

**The width is the panel's** (drawer-decision-12): its edge lies inside the
panel, the kept width and the half-page cap are the panel's, and the rail is
its buttons' width, `--drawer-rail-width` on `#pages`, which every page's left
reads with the panel's width added while it shows.

Watch for: the rail is the leftmost strip of `#pages`, outside every page. A
main moved to the left of a project's views stays to the right of it: rail,
then main, then the views.

## drawer-decision-14: A branch's changes are read in Explorer and the Files view, not a screen of their own

Benyamin, 2026-12-25, after T3 Code's Changes panel: "mixed into the drawer's Explorer rather than a
separate screen". So the branch's facts are rows over the tree, the marks are on the tree's own
rows, and a diff is a tab beside the file's own (`tabKey` keeps the two apart).

- **Which folder.** A focused worker's worktree, or the one picked, until another worker is focused.
  Focusing main leaves the folder shown: main is where you talk about the branch you are reading.
- **What changed** is measured from the merge base with the base branch to the files on the disk,
  untracked ones included, so a worker's uncommitted work shows and main's own progress does not.
  Git runs with `--no-renames`: a rename is a file deleted and one added, each openable by its own
  name.
- **Comments live in the window's storage**, under `diff-comments`, not in the repository or the
  records: they are notes to an agent and gone once dealt with. Each quotes its lines, so one whose
  lines have since changed is still shown, over the diff, and still makes sense when sent. Each is
  kept under its branch as well as its folder: a checkout switched to another branch keeps the first
  one's back.
- **Sending is the person typing** (with the message box since drawer-decision-16). pane.comment
  uses the prompt door but adds no line telling the agent to report to main, as pane.send does for a
  main: that line would make the turn main's (`prompt-source.ts`), and the point is to talk it
  through in that pane.
- **VS Code only on the machine the app runs on.** A window on another machine would open it out of
  sight there. On Windows `code` is a `.cmd`, which needs a shell to run, so it is left out.

Watch for: comments are marked sent only on main's answer that they were typed. Marked before it, a
refused send loses them from the next one.

## drawer-decision-15: A diff is read beside the worker, not in a Files tab

Benyamin, 2026-12-25: "make it like t3 for me". A diff in a Files tab covered the worker whose work
it was, so reading and talking to it took turns. It is a panel right of the terminals now, and the
only home a diff has: the Files tab of drawer-decision-14 is gone, and a saved one is dropped. The
rest of 14 stands: which folder, measured from where, comments, VS Code.

- **Every file in one scroll**, the list over it, so a click jumps and the wheel reads on. A file's
  diff is read when it comes within a screen of sight, so a branch of 300 files asks git for a few.
  Those in sight are read again on the branch's own 10 seconds; the same answer redraws nothing.
- **Open is one value for the app**, as the drawer's is, and every project's terminals give it its
  width at once: a tab switch then measures no pane.
- **Its own key scope.** The page still counts its pane as focused, so without one Escape in a diff
  would stop the worker's turn.
- **Split is drawn from the same rows** as one column (`splitPlaces`): a run of removed lines beside
  the added ones after it. The keys, ranges and comments walk the rows, so they mean the same in
  both and a comment made in one is under the same lines in the other.

Not built, on his word: the changes of one turn.

## drawer-decision-16: A comment is a chip on its agent's message box, written out when it goes

Benyamin, 2026-12-25, after commenting in the panel: each comment goes to the message box of the
agent the diff belongs to, "the agent at work in that worktree, else main", and the agent answers
them one by one. Copied in as text they filled the box, so: "exactly like T3 Code", a short chip per
comment, its text shown when pointed at or clicked, an x to remove it, and the whole written out
only in the message that goes.

- **The box is the person's text alone.** The chips are the comments kept for the panel, drawn by
  which pane each is for, so one reworded or deleted in either place is so in both. The x deletes
  the comment. T3 sets its chips among the words; a plain text box holds none, so they are over it.
- **Main takes them when nobody is at work there**, so the question whether to start an agent on
  them is gone, and pane.open's first prompt with it. Each comment names its
  branch, which its worker may have left by the time it goes, and to main its folder.
  Only the main of that folder's own project: a comment half typed as you switch to another is kept
  on the way, for the page it was written on.
- **Sent is what reached the agent.** An agent's message that is refused, and any taken back with Up
  before it was read, has its comments waiting on the box again. A Claude screen's message has no
  answer to wait for, so it counts once it leaves the box, though a session that cannot start loses
  it.
- **A slash command goes alone**: it would take the comments as what it is told.
- **A worker in a terminal has the chips in the foot of its frame**, under the program's prompt,
  which can hold none and cannot be read back. Enter in that prompt is the program's, so the
  strip's button or S types the comments out, through pane.comment, still the person's own words.
  Either takes the whole strip: S sent only the branch checked out there, so a comment from the
  branch before was the mouse's alone. The button never sends to another pane: it once took a
  worker's old chips to main and sent the draft in main's box with them.
- **Which pane a comment is for is not kept across a restart**, since the agent may have gone, nor
  past the pane: the next worker opened takes its number. The send key asks again and takes every
  waiting one.

## drawer-decision-17: A diff draws only the rows near the view

2026-12-25, the review of the changes panel. A demo window died at 3.3 GB on a branch with one 1.8
MB diff. Each comment and each turn of the layout built all 48,000 rows again, the old ones not
freed yet: opening it, turning the layout and writing one comment passed 2.5 GB. In the person's app
that takes the whole window, every pane with it.

- **Stretches of 200 lines** (`diff-chunks.ts`), drawn within a screen of the view, as a file is
  read, and emptied past it to the height they had. The same steps now peak at 207 MB, and the diff
  opens in 0.3 seconds, not 2.8. Many files scrolled through hold no more than the ones near.
- **Not a lower size limit**: main's Files tab showed diffs up to 2 MB, and a lockfile is one.
- **Cut by lines, not comments**, so writing a comment moves no line to another stretch and the page
  stays where it was.
- **The place is kept by line, not by pixels**: a stretch not drawn yet has a guessed height, 18 px
  a row where a wrapped one is several times that. Kept by pixels, a diff read again as the worker
  changed it went from line 443 to 577 under the reader. `rowRead` in `diff-rows.ts` says which row
  stands for the old one.
  A comment under the last line is kept by the line above it (`rowAtTop`, same file). A picture has
  no lines, so it is kept by pixels, once it is loaded and drawn: before that the same pixels are in
  the next file.

Watch for: a row's element is there only while its stretch is drawn. Ask `itemAt`, which draws it. A
stretch with a comment's box open, or with text selected in it, is never emptied.
