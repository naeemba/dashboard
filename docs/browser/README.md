# Browser

A web browser per project, as one of its modes beside terminals, nvim, board and
notes: tabs, an address bar, and the page under them. Each project signs in on
its own. The agent in a pane drives the same tabs through the `dashboard browser`
command: it opens or claims a tab, reads it, takes a picture of it, clicks in it,
and you take any tab back with a key.

## On screen

What each screen does, in full. The help dialog keeps only a short
blurb for it; this is where the rest lives.

Ctrl+Shift+B shows the browser of the project in front. A row of tabs runs along
the top, the address bar sits under it, and the rest of the page is the web page
of the tab on screen. The manager has a browser of its own, signed in apart from
every project's, for its main and its workers; its strip names it after the
terminals, and Ctrl+Shift+B gets there as on a project.

A project with no tab open lands on the address bar. Type an address and Enter
opens it in a first tab. An address without a scheme gets https, and one a dev
server answers gets http: `localhost` and `*.localhost`, `127.0.0.1`, `0.0.0.0`,
`[::1]` and the private ranges (`10.*`, `172.16.*` to `172.31.*`, `192.168.*`). A
search and an internal page are refused on the status bar: there is no search
engine to send a search to. A `data:` address loads as typed, so a worker can
check a fixture page without a server; a page cannot send a frame or a popup to
one.

A file loads when you name it: a path from `/` or `~/`, or a `file://` address
(the browser command takes `./`, `../` and a name in the folder it runs in too;
the `browser_open` and `browser_go` tools read those from the folder their
session started in, so give them a whole path). An `.html` loads with the files beside it, so its
relative images and scripts load; an image, or a folder of images, opens as a
gallery, each image under its name; a PDF opens in Chromium's viewer.
Anything else is refused, as is a path with nothing there. Each one is served at
`dashboard-file://<id>/`, a random id of its own, and that is all it serves: the
`.html`'s folder and what is in it, the folder's images, or the one image or PDF, never
a file above it, one a link points out to, or a dotfile; a gallery serves its
images and no other file. A page in the home folder, a folder above it or a
disk's root is refused, as it would share all of it; an image or a gallery
there is not. The page may follow its links and load its frames inside that,
and the tab's own `dashboard-file://` address loads again when typed; a web
page, or a web frame inside the file's page, reaches none of it
(browser-decision-16). The ids last as long as the app, so a tab on a file is
not reopened after a restart.

Arriving gives the web page the keyboard, and from then on every key is the
page's except two kinds: the keys every screen hears (the mode keys, the project
keys, help, settings) and the browser's own (address, new tab, close, next and
previous tab, back, forward, reload). Main takes those off the page and hands
them to the window, which does what it would have done with the window in front.
The browser mode key is the page's, as every mode key is in its own mode. On a project's page main
stands beside the web page, which is placed again as the line between them moves or main collapses,
and is hidden while main is zoomed; Ctrl+Shift+Space goes to main and back. An agent's click in the
tab beside main leaves the keyboard where you are typing. On the manager's browser the keys along
its strip (Alt+H, Alt+L, Alt+R, Alt+E) are the window's too (manager-decision-11). A key that leaves
you on the same screen, like Ctrl+9 with three tabs open, gives the keyboard back to the page
(`src/renderer/keys/web-page-keys.ts`).

The address key puts the keyboard in the address bar with the address selected.
Enter loads what you typed in the tab on screen; Escape puts the address back and
returns to the page. Up from the address bar walks the tab row: Left and Right
move the highlight along the tabs and the new tab chip at the end, Enter goes to
the highlighted tab, Down goes back to the address bar and Escape to the page. A
click on a tab moves the highlight there, then does what Enter does; a release that
began elsewhere, a drag from the address bar or another tab, does nothing.

Back, forward and reload sit at the left of the address bar as buttons, a mouse
door to the same keys: a click does what the key does and gives the page the
keyboard. Back and forward are greyed while the tab has no page that way, reload
while no tab is open. While one can be pressed, its tooltip names its key as the
settings have it.
Main writes each tab's history on every navigation and every load's end, so the
buttons follow a page's own links and frames too. They are out of the Tab order:
the keys are the keyboard's way to them.

A page that opens a window (a link with `target=_blank`, a `window.open`) opens
a tab instead. A `window.open` tab is the window the page made, in the same
sign-ins, so it keeps its `window.opener` and a sign-in popup ("Sign in with
GitHub", most SSO buttons) hands the sign-in back; a link with `target=_blank`
gives up its opener, as in any browser, and opens a plain tab at its address. A
sign-in popup that closes itself takes its tab with it, and the screen goes back
to the page that opened it while that is open. The tab outlives the page that
opened it, as any tab does. A window opened from an agent's tab is that agent's
tab, behind the one you are on; opened from the tab on screen, it comes on
screen whoever opened it, you or the agent holding that tab, still the agent's.
A tab an agent holds names its pane after its title.
The revoke key (Ctrl+Shift+E, Cmd+Shift+E on a mac) takes the tab on screen back
from it: the tab is yours, the agent's next call on it is refused saying you took it back,
and that pane may not claim it again until the pane itself is let go
(browser-decision-5), even after another pane has claimed it and you took it
back from that one too.

The tabs close with the project's page: the project closed, or the screen
joining another host or coming back from one. The manager's page never closes, so its
tabs close only on that host change. The sign-ins do not: cookies and storage are
kept on disk per project folder, apart from every other project and from the
app's own window, and the next open of the project is still signed in. Your own
tabs do not either: each project's list of them, in order and which was on
screen, is written on every open, close, switch and navigation, and they open
again, signed in, the first time the project's browser is on screen after a
restart, a crash or the project's next open. An agent's tab and a blank new tab
are left out, and while you are joined to a host nothing is reopened or written,
since a host's project may sit at one of your folder paths
(browser-decision-15). A page is
refused the camera, the microphone, the location, notifications and the screen,
and a page that only checks (`Notification.permission`) is told the same; it may
write to the clipboard, which reaches the system's: a page's copy button clicked
by an agent puts its text where `wl-paste` reads it. A click lands at the
element's middle, so a copy that never happens is first a click that hit
something drawn over the button.

### Turned off

The Browser row under Features in the settings, or `features: { browser: false }` in a project's
projects.yaml entry, turns it off
([features](../features/README.md#turning-one-off)). The tabs close as they do when the project
closes: the sign-ins and your own list of tabs stay on disk, and the tabs open again, signed in, the
first time the browser is on screen after it is turned back on. An agent's tab does not come back.
With it off, a worker's brief that names Playwright is still warned of when workers get no plugins,
and one that names Claude in Chrome is not: there is no other browser to send it to.

### The proxy

Every site goes direct unless `browser.proxy` in the settings file lists its
host; a listed one goes through that proxy, in every project's browser
(browser-decision-11):

    "browser": { "proxy": { "server": "socks5://127.0.0.1:1080",
      "hosts": ["*.instacoins.travel", "test-*.internal"] } }

`dashboard browser proxy` (the `browser_proxy` tool) shows it, `browser proxy
set socks5://127.0.0.1:1080 *.example.com` replaces it, and `browser proxy
clear` sets it to none; each works in a pane or a terminal, with or without the app,
and a set refuses a server or host list the file would read as none. With no
words it also says why a block typed by hand reads as none. A session the app
starts is asked before it sets or clears the proxy, and before any
`browser_proxy` call (command-decision-17).

The server is `socks5://`, `socks4://`, `http://` or `https://`. A host is read
as ZeroOmega reads it: `*` is any run of characters, dots too; `*.x` and `.x` are
`x` and every host under it; `**.x` only the hosts under it. A change is used as
soon as it is saved, and fails whatever a tab is loading then. A listed site
never falls back to direct: with the proxy down its tab is titled
`Proxy <server> did not answer`.

While anything floats over the app (a dialog, the which-key strip, the file
hints) the web page is taken off the window and comes back when it goes: a web
page is a native view drawn over every bit of the window's HTML, so a dialog
would otherwise open under it, unseen, holding the keyboard (browser-rule-1).
No CSS radius clips a native view either, so this view's panel has square bottom
corners, in a project and in the manager: round ones would lie under the page's.
The screen measures the page's box in CSS pixels and main places the view in
window pixels, multiplied by the window's zoom (`zoomedBounds`, docs/keys), so
the page still fills its box at any zoom. The window's zoom keys are global, so
a web page never gets Ctrl or Cmd with `=`, `-` or `0`: the page's own zoom, and
a map's or a canvas's zoom keys, are not available in this browser. The app
zooms, and the keyboard goes back to the page.

## The browser command

`node "$DASHBOARD_COMMAND" browser <verb>`, run by the agent in a pane, for that
pane: the app gives every pane its id as `DASHBOARD_PANE` and its project as
`DASHBOARD_PANE_PROJECT` (a terminal at its spawn, a Claude screen at its
session's start), and outside one the command refuses. The app reads the pane
off the project and the pane's place in it, so a shell kept through a restart
that moved its project to another page still acts as its own pane. One call,
a short answer, like `pane` and `board`; `browser --help` prints the verbs.
Each verb is also a `browser_<verb>` tool on every Claude screen, and
`browser_screenshot` answers with the picture (docs/command, command-decision-8).
The server's instructions, main's prompt and every worker's own system prompt
send every page read or frontend check here rather than to Playwright or Claude
in Chrome (browser-decision-7), even when a brief or the project's docs name one of those; a
`pane run`, `start` or `send` whose text names one, or a ship of a card that does, answers main with
a warning (browser-decision-12), which for Playwright adds that a worker has its tools only with
`workers.extras` on (workers-decision-20). The server's instructions carry a WHEN TO USE block
naming those tasks, and the app installs a `dashboard-browser` skill whose description names them
too, with the steps from open to release and what to do on a sign-in page: ask the person to sign in
once in this browser. Claude in Chrome stays for a page that needs the person's own Chrome profile
or an extension in it, or when the person asks for it (browser-decision-8). Both give the one
ToolSearch query that loads every `browser_` tool, as main's prompt and every worker's system prompt
do beside the line sending them here, and the skill keeps screenshots to checking a layout or
capturing a failure.

- `open <url> [--project <name|aka>]` opens a tab the pane holds and prints its
  id once the page loads, 10 seconds at most; a load that fails is refused as
  `tab 9 failed to load http://localhost:20100: connection refused`, the tab
  left open. It opens behind the tab you are on, or on screen in a project with none.
  `--project` opens it in another open project's browser. A pane of the manager,
  or its main, opens it in the manager's browser.
- `tabs` lists the project's tabs: id, who holds them (yours, the user's, another
  pane), address and title. `claim <tab>` takes one of your tabs; one another
  pane holds is refused. `release <tab>` hands one back, open; `close <tab>`
  closes one the pane holds.
- `go <tab> <url>` loads an address and answers as `open` does. Both take
  `--read` and `read`'s own flags, any of which prints the page under their
  line as `read` would, so an open needs no read beside it.
- A tab is its id, or the line `open` prints: `"opened tab 8"` and `"tab 8"`
  are tab 8, so the line kept from an open works where a tab goes. A word that
  names no tab is refused with that word quoted.
- `back`, `forward`, `reload`; `resize <tab> 390x844` lays the
  page out at that size (DevTools' device metrics, for a layout at a phone's
  width) and `reset <tab>` lays it out at the view's own size again.
- `read`, `screenshot`, `snapshot` and `eval` wait, 10 seconds at most, for a
  page still loading, so a page just opened or sent somewhere is read once it
  is there.
- `read <tab> [--max-tokens <n>] [--selector <css>] [--scroll]` prints the page's main
  content as markdown with its token estimate first: the page's `<main>` or
  `<article>`, else the body, without scripts, styles, navigation, the page's
  header and footer, forms or anything hidden (a `display: contents` wrapper,
  which GitHub keeps a pull request's conversation in, is not); links on the
  page's own site are their path, and a long query string is cut. Made in the
  app, so a page behind a login never goes to a reading service. Cut at 4000
  tokens unless told. `--scroll` first scrolls the page down a screen at a
  time, up to 20 screens, until it stops growing, then back where it was, so
  sections a page loads only when scrolled to (a LinkedIn profile's) are read;
  a page scrolling an inner panel instead of the document is not scrolled. It
  is asked for, not done on every read: on an endless feed it loads 20 screens
  the read never prints, a list marks what scrolls into view as seen, and a
  long page pays about 4 seconds. A read without `--scroll` or `--selector`
  under 500 tokens of a page 3 or more screens tall says under its estimate
  that the content may load on scroll, and to try `--scroll`.
- `read <tab> --find "<text>|/regex/"` prints only the blocks of that markdown
  that match (a paragraph, a list item, a table row; a heading matches too),
  each under its nearest heading with the block before and after it from the
  same section, and `…` where blocks between two shown ones, or between the
  heading and its first shown block, were left out. A `# ` line in code is
  code, not a heading, and shown code lines are printed inside a fence.
  Text matches in any case, its regex characters meant literally; `/source/`
  is a regular expression, also in any case, and so is
  `/source/flags` when all after the last slash are flags (`/a/is`), so a
  path such as `/jobs/apply` is text. The first line says how many
  blocks matched, what it printed and the page's whole estimate, left out; or
  `no match for <text>` with the page's estimate, under the title and address.
  Works with `--selector` and `--scroll`, and is cut at `--max-tokens` like a
  read. A pattern that does not compile is refused before the app is asked,
  and one still matching after 200 ms is stopped and refused, so a pattern
  that backtracks without end never holds the app.
- `screenshot <tab> [--full] [--element <css>]` saves a PNG in the app's user
  data folder, under `browser-files/` (only you read it), and prints its
  path. A full page is cut at 4000 by 16000 pixels. One shrunk below half its
  size to fit the model's 2576-pixel long edge and 4784 visual tokens (about
  3.75 megapixels) is still saved, with a line under the path saying its text
  will not be readable and to use `--element` or a viewport shot. A file there
  is kept a day: each one saved clears out those older. A session the app starts may open
  them without asking, in the folder that copy of the app saves into.
- `eval <tab> <script file> | --code "<js>" [--wait-for <css>] [--until "<js>"]
  [--timeout <seconds>] [--out <file>] [--frame <f1>]` runs the file, read where
  the command runs, or `--code`, in the page, or with `--frame` in a frame the
  last snapshot named, top-level `await` allowed, once `--wait-for`
  matches and then `--until`, an expression looked at every tenth of a second,
  is true; each waits 10 seconds, or `--timeout` up to 120, else refused with
  what the tab shows (its address and title, or the failed load open or go
  began, forgotten at a back, forward or reload), and
  the script itself has 15 seconds, or the `--timeout` named when that is
  longer: a short one is for the waits and never cuts the script. Its
  last expression's value, a promise or thenable awaited, a string as it is and
  anything else as JSON, is printed when it is 10,000 characters or fewer, and
  else saved under `browser-files/` and the command prints its length and path
  with its first 2000 characters;
  `--out` writes it to that file whatever its length, never inside a `.dashboard`
  folder: the app writes it past every hook, for a main as much as a worker,
  and reads it back as the board. The worker-only shared-tooling guard
  (workflow-decision-16) is not asked: it is a hook on a worker's own tool
  calls, which a script in a shell already gets past, and the app has no
  worker's view of `~/.claude` to ask it with. An exception is refused,
  and so is a script with no answer in its time: one still running is
  stopped, one awaiting a timer or promise is not, and `browser reload` ends it;
  under 120 seconds, the refusal names `--timeout`.
  A `null` is written as JSON. NaN, Infinity and a BigInt are written as their
  text. Each script runs in a block of its own, so a top-level `let`, `const`
  or `class` is gone by the next call; a `var` or `function` still lands on
  `window`. A script that opens with `'use strict'` stays strict, and one
  that ends unfinished fails on the block's closing `}`, which the refusal
  says. It is the `browser.eval` action, not a read: a script can change the
  page (browser-decision-7).
- `snapshot <tab>` lists what can be clicked or typed in, from the page's
  accessibility tree, each with a ref (`e3`). A ref is the tab's one name for
  its element, kept by every later snapshot and change summary, a new element
  taking the next number (browser-decision-14). A ref whose element the page has
  since dropped or hidden says to take a new one. `--selector <css>` lists only
  what is inside the element the selector matches in the page itself, and
  `--near <ref>` only the section the ref is in, so a form section or a dialog
  costs its own size.
  The tree holds shadow DOM, open or closed, and, while a modal `<dialog>` is
  open, only what is in it. An iframe's page is not in it, so each frame's tree
  is read on its own and listed after the page's under `in frame f1:`, and a
  `frames:` line names every frame by its address for `eval --frame`. A frame
  from another site (a Greenhouse or Workday form on a company's site) runs in a
  process of its own: the snapshot attaches to it, and to its own frames from
  other sites in turn, and its refs act through that attachment, its file
  chooser included. Each snapshot attaches afresh (browser-decision-13), a
  refused `--selector` or `--near` too; a ref into a frame still there is
  pointed at the new attachment, and one into a frame that has left says to take
  a new snapshot, as does `eval --frame`. A
  frame keeps its name (`f2`) for the tab's life, a new frame taking the next
  number (browser-decision-14). A frame that fails to answer (an ad that
  navigated away) is listed empty rather than failing the snapshot, and each
  frame has its own 300, so a long host page leaves an embedded form whole. A
  date picker's day, a span the page makes focusable and labels, is listed as
  `generic`. Controls are listed in page order under a line naming their section
  (`in "Experience":`): the nearest heading before them, or the fieldset,
  dialog, region or form they are in, so two "Add" buttons tell apart. A field
  is marked `required`, `invalid` or `disabled`, and the last line names each
  required field still empty (`required fields still empty: e3 "Email"`), listed
  even past the 300 the snapshot otherwise stops at: a box with no text, a box
  left unticked, a radio group with none picked (named once, by the group), and
  a dropdown still on its first option or marked invalid. A radio group is the
  browser's own, its form and `name`, read from the DOM, so two Yes/No questions
  in plain `<div>`s stay apart.
  Each `<input type=file>` is listed as role `file`, by its label or its `name`
  or `id`, even one the page hides behind its own upload button (those last,
  under `file inputs the page hides:`), one in a shadow root or a frame, and
  even past the 300. Finding them reads the whole DOM, then turns the
  DOM domain off, so the page's later changes are not sent to the app.
  `click <tab> <ref>`, `type <tab> [<ref>] "<text>"` (typed at the end of what the
  field holds, or with no ref at the caret of the element the page has focused,
  an editor such as CodeMirror whose content has no ref, refused when nothing
  that takes text has focus; a lone word like `e4` is refused as text left
  out, and typed with `--text e4`) and
  `press <tab> <key> [<ref>]` act on it, and answer, once the
  page has had 300 ms and any load the act began, what changed since the last
  snapshot or answer: a new address or title, a dialog that opened (with its
  controls and their refs) or closed, a field whose value or state changed
  (focus alone is no change), and what was added or taken away, nearest the
  element acted on first; 12 lines at most. An act whose look afterwards fails
  (the click closed the tab) still answers as done, saying what changed could
  not be read.
- `upload <tab> <ref> <file>...` sets a file input's files, as the file dialog
  would, and the page gets its change event: a form's CV. A path is whole, from
  `~`, or from the folder the command runs in. A ref that is no file input, such
  as a button whose page makes its input only on the click, is clicked, and the
  file chooser that opens, within 5 seconds, is caught and answered, so no dialog
  shows; only while it waits is a chooser caught. Refused, unclicked, for a ref
  that submits its form (a submit button, or a button with no type in a form).
  Refused for a ref whose click opened no chooser, a file that is not there, and
  more than one file on an input without `multiple`. The skill says to leave the
  filled form for you to review and submit, never pressing Submit unless told.
- `console <tab>` and `network <tab>` print the last 50 errors the page logged
  and requests that failed (a status of 400 or more, or no answer), kept from the
  tab's first load.

A pane acts only on the tabs it holds, reads included (browser-rule-3). Its tabs
go back to you, still open, when its pane is released, finished or closed, its
agent exits, or another agent starts in it, and the main the pane reports to,
another project's for one claimed with `--project`, is told which were left
open. A tab is never closed for being idle (browser-decision-10). One a main
opened that sees no browser call from it and is not the tab on screen for
`browser.idleMinutes` (30 by default, `null` never) gets one question to that
main through its chat: may it be closed? A worker is asked instead when its turn
ends with nothing left running while it holds tabs, as its next prompt, a Claude
screen's or typed into its terminal; that turn leaves its report and main's
notice alone. Either answers with `browser close`; saying nothing keeps the tab,
and it is not asked again until it is used and goes unused again, or for a
worker, until it uses it and ends another turn. A tab you opened or are looking
at is never asked about, even once an agent claims it.

A tab handed back, those and the one you take back, is laid out at its own size
again, whatever size an agent gave it. The protocol is each tab's own
`webContents.debugger`; the app never opens a remote debugging port, which would
hand its window and terminals to anything on the machine (browser-decision-6).

An agent's work never moves your keyboard: you keep typing in main's prompt, a
pane or the page on screen while it opens, loads, clicks, types and reads
(browser-rule-4). While a pane holds a tab, its page runs as a foreground
tab at its own size: `document.visibilityState` is `visible`, it paints, and its
frames and timers run at full rate, so its paint and timing metrics are real.
All of it is off the window but one pixel of the window's top row, each held
tab its own, the newest in the corner (browser-decision-9); a tab of yours that
is not on screen is hidden and throttled, as a background tab is. While the
window itself is not drawn (minimized, or the screen locked or off), no tab
draws a frame, and `browser eval` says so under its answer.

## Files

Folders: `src/main/browser/`, `src/main/actions/browser/`, `src/renderer/browser/`,
`src/shared/browser/`.

- `browser.ts` (shared): a project's tabs as main holds them and the screen draws them
- `browser-views.ts` (`src/main/electron/`): the one module holding a WebContentsView, a tab
  each; a page's title, address, history and new windows; the keys taken off the page
- `view-ports.ts`: what the views and the rest of the browser agree on, with nothing of Electron
  in it (app-rule-3)
- `browser-tabs.ts`: the tab list's rules, where each view is drawn, where the
  keyboard goes back to, the partition and the permissions a page gets
- `address.ts`: what a tab may show, and what typing an address means
- `local-files.ts`: a file named for a tab: its grant, the files it serves, the
  gallery, and whether a frame stays in it
- `tab-memory.ts`: which tabs are saved for the next launch, in the app's
  [records](../records/README.md), and their reopening on the project's first show
- `proxy.ts` (shared), `proxy.ts` (actions): which hosts go through the proxy, the
  PAC script that says so, and browser.proxy, which gives it to every session
- `proxy-cli.ts`: `browser proxy`'s words and what it prints; settings.proxy
  (`actions/settings/proxy.ts`) writes the file
- `browser-ports.ts`, `tabs.ts`, `navigate.ts`, `view.ts`: the actions, each
  with its test against `browser-fixture.ts`
- `browser-actions.ts`: the actions bound and their `browser:<verb>` channels
- `browser-view.ts`, `browser.css`: the screen, and the one place the page is put
  on the window or taken off it
- `browser-placement.ts`: where the page goes, what counts as floating over it, and which writes of
  `hidden` place it again
- `browser-holds.ts`: who may act on a tab, claim it or have it taken back
- `tab-idle.ts`: which tabs a main or a worker is asked about and when, and the
  notice when a pane is let go of still holding tabs
- `../workers/app-question.ts`: the opening that keeps the question's turn out
  of the worker's report and stop notice
- `claims.ts`, `page.ts`, `target.ts` (actions): claim, release and revoke;
  resize, click, type, press, upload and eval; which tab an action means for each door
- `browser-page.ts`: the one module driving a page's content, the command's
  reads and what the page actions do
- `browser-files.ts`: where screenshots and eval answers are saved, and the
  read rule for them; kept apart so the command bundles, which import it, do
  not carry the whole of `browser-page.ts`
- `page-reader.ts`, `page-find.ts`, `page-snapshot.ts`, `page-log.ts`,
  `page-keys.ts`: the markdown, what `read --find` keeps of it, the snapshot,
  the console and request log, the keys `press` sends
- `page-changes.ts`: what click, type and press answer changed on the page
- `page-frames.ts`: the page's frames, each attached to and named, and where
  `eval --frame` runs
- `page-drawing.ts`: whether a tab drew a frame after `eval`, and the note
  under its answer when it did not
- `page-loaded.ts`: the wait for a tab to stop loading before a read, an `eval`
  or an act's changes look at the page, and what a failed load says
- `page-landings.ts`: what the last load `open` or `go` began in each tab came
  to, for the command to answer with
- `shot-size.ts`: whether a full-page screenshot is too tall to read once
  shrunk, and the note under it when it is
- `script-block.ts`: the block a script runs in for `eval`, the strict
  directive kept in front of it, and the note when an unfinished script fails
  on its `}`
- `browser-cli.ts`, `browser-program.ts`, `browser-requests.ts`: the command's
  words, its process, and its door in the app

The keys are in `src/shared/keys/browser-actions.ts` and
`src/main/browser/browser-keys.ts` ([keys](../keys/README.md)); the frame rule is
`frameNavigation` in `window-navigation.ts` ([app](../app/README.md)).

## Scenarios

- Given a project with no tab, when you press Ctrl+Shift+B, type `example.com`
  and Enter, then a tab opens on https://example.com and the page has the keyboard.
- Given the page has the keyboard, when you press Ctrl+B, then the board is on
  screen with the keyboard and the page is gone from the window.
- Given the page has the keyboard, when you press Ctrl+Shift+B, then the page gets it.
- Given the page has the keyboard, when you press Ctrl+H, then the help dialog
  is on screen and the page is not; closing it brings the page back with the keyboard.
- Given three tabs along the top and the page has the keyboard, when you press Ctrl+9, then
  nothing moves and the next letter you type lands in the page.
- Given you typed `file:///etc/passwd`, when you press Enter, then nothing loads
  and the status bar says it is not a web page, an image, a PDF or a folder.
- Given a worker in `/tmp/qa190` runs `browser open ./gallery.html`, which loads
  `shots/a.png`, then its tab shows the page with the image, and a request for
  `../secret.txt` from it is not found.
- Given a worker runs `browser open /tmp/qa190/shots`, then its tab shows each
  image of the folder under its name, and none of its other files.
- Given a web page's tab, when it embeds or fetches another tab's
  `dashboard-file://` address, then nothing loads.
- Given you typed `data:text/html,<input type=file>`, when you press Enter, then
  the tab shows a file input.
- Given you signed in to a site in project A, when you open it in project B,
  then B is signed out.
- Given two tabs, when you close the one on screen, then the one after it shows,
  else the one before.
- Given a link that opens a new window, when you click it, then it opens in a new tab.
- Given a "Sign in with GitHub" popup, when you sign in, then the popup's tab
  closes and the page that opened it is signed in and on screen, even when other
  tabs sit after it.
- Given the drawer opens or the window resizes, then the page fills the box left for it.
- Given a worker runs `browser open localhost:5173`, then a tab naming its pane
  opens behind yours, and `browser tabs` lists it as the worker's.
- Given the worker's tab on screen, when you press Ctrl+Shift+E, then its pane
  name goes, and the worker's next `browser read` on it says you took it back.
- Given a worker holds two tabs, one it resized to 390x844, when its pane is
  released, then both stay open, are yours, and fill the page's box.
- Given main opened a tab and has not touched it for 30 minutes, then its chat
  gets one question naming the tab; it runs `browser close 4` and the tab goes,
  or says nothing and the tab stays, unasked until it is used again.
- Given a worker ends its turn still holding a tab it opened, with nothing left
  running, then it gets one prompt naming the tab and runs `browser close 4`, and
  `pane report` and main's notice still give the report it ended its work with.
- Given that worker says nothing about the tab, then it stays open, unasked at
  its later turn ends until it uses the tab again.
- Given a worker still holds a tab when main runs `pane release`, then the tab
  stays open, is yours, and main's chat gets a line naming it.
- Given you are typing in main's prompt, when a worker runs `browser open`,
  `go`, `back` or `reload`, then what you type still lands in the prompt.
- Given a worker's tab not on screen logs `document.visibilityState` and its
  paint entries, then it reads `visible` and has its first contentful paint
  without a screenshot.
- Given `browser open localhost:20100` with no server there, then it answers
  `tab 9 failed to load http://localhost:20100: connection refused` and exits
  1, and an `eval --wait-for header` on that tab says the same when it gives up.
- Given `t=$(browser open example.com)`, then `browser eval "$t" --code
  document.title` runs on the tab it opened.
- Given `browser open` on a dev server still compiling the page, then
  `screenshot --full` straight after it draws the whole page, not one screen.
- Given `browser read 3 --max-tokens 500` on a long article, then the first line
  says ~500 of the whole estimate and that it was cut.
- Given `browser read 3 --find salary` on a job ad, then it prints the pay
  section's matching line with its neighbours, and says 1 match and the rest
  of the page left out.

## Open questions

- Every screenshot, plain, `--full` or `--element`, of a tab not on screen was
  drawn in a bare Electron 45 window; not yet checked by hand in the app.
- A pane's shell kept by the pane host from a build before the command has no
  `DASHBOARD_PANE`, so the command refuses there until the pane starts again.

- A reopened tab loads its address afresh: its history, scroll and anything typed
  into it are gone.
- Google refuses to sign in inside an embedded browser ("disallowed_useragent"),
  so a site behind a Google login never signs in here.
- The sign-ins are kept per folder path on this machine, so a host's project at
  the same path as one of yours shares its sign-ins while you are joined to it.
- The manager's browser is this machine's one, on a host too: its path is the same
  on every machine and `browser:*` never leaves the screen. The join empties its
  tabs, but a tab this machine's manager panes open afterwards shows beside the
  host's worker of that number, and the host's manager panes cannot open one here.
