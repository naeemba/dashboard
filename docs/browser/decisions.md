# Browser: decisions

Settled questions. Read the entry before re-litigating it.

## browser-decision-1: One view per tab, a session partition per project folder

Each tab is an Electron `WebContentsView` of its own, sandboxed, isolated and
with no preload, so a page has no bridge to call. Its session is
`persist:browser-<hash of the project folder>`: on disk, so a sign-in survives a
restart, and per folder rather than per project name, which two folders can
share. Moving a project's folder starts it signed out. The app's own window is in
the default session, which no tab uses.

## browser-decision-2: What the page does by itself is not an action

A tab's title, the address it ended up on after a redirect or a link followed in
it, are recorded by `browser-views.ts` from the page's own events and pushed to
the screen. They are not requests anyone made, so no action makes them; every
change somebody asks for (open, close, switch, navigate, back, forward, reload,
show, hide, focus, reset) is one.

## browser-decision-3: Keys leave the page by the window's own lookup

A web page has the keyboard to itself. Main sees each key first and asks the
window's lookup (`mapShortcut`, moved to `src/shared/keys/lookup.ts` for this)
what it would do with it in browser mode; a key it would act on is taken off the
page and handed to the window, which runs it as if it had been pressed there.
No second list of keys to keep in step, and a rebinding reaches both at once.

## browser-decision-4: The page goes away under anything floating

A native view cannot be drawn under HTML. The page is hidden, not shrunk, while
a layer floats over the app (browser-rule-1): a dialog's sheet covers the whole
window anyway, and the which-key strip is up only while a modifier is held. The
cost is the page blinking out while you hold Ctrl in the address bar, once the
strip's 400 ms wait is over: the strip counts only once it is visible, so a chord
typed through it (Ctrl+A, Ctrl+V) never blinks the page. An empty strip still
counts after its wait, as when you hold Alt on a screen with no Alt keys.

## browser-decision-5: A claim is undone by the revoke key, not asked for

An agent claims a tab of yours without asking you first; the revoke key is how
you say no, at any time after. A tab you take back remembers every pane you
took it from (`takenFrom`), so each one's next call is refused saying you took
it, rather than "not yours", and none can simply claim it again; another pane
can. Letting a pane go forgets it, since pane numbers are reused and the next
agent there is somebody else. An agent's new tab opens behind yours, a window its
page opens included, so its work never takes the page from under you. The
command is allowed in every session the app starts, claim included, for the
same reason.

## browser-decision-6: The tab's own debugger, and a reader made here

The app drives a page over the DevTools protocol through each tab's
`webContents.debugger`, attached on first use, and never through
`--remote-debugging-port`, which serves every webContents of the app, its own
window and terminals included, to whatever on the machine connects. A plain
screenshot is the protocol's `Page.captureScreenshot`, which draws an agent's
tab behind yours without showing it; Electron's `capturePage` refuses a hidden
view ("Current display surface not available for capture"). A hidden view keeps
whatever size its page was last laid out at, so `reset` lays the page out at the
view's own size before clearing the override; cleared straight from 390 wide, a
hidden tab stays 390 wide until it is shown. `read` makes its markdown here
rather than calling a reader service such as Jina's: a page behind your login
would otherwise be sent to one. The page hands back a light tree of its content
and `page-reader.ts` turns it into markdown, so the rules are tested without a
browser. Console errors and failed requests come from Electron's own events,
kept from a tab's first load, so they are there before anyone asks.

## browser-decision-7: Pages go to this browser, a long script is a file

A retro on 2026-11-24 counted no `browser_` call against 140 to Playwright and
Claude in Chrome: their page scripts were capped at 1 KB, Playwright refused
files outside its roots, the extension disconnected, and zoomed screenshots of
one site came to 1.6 MB. Main's own brief had sent the worker to Chrome. So
every prompt the app writes names this browser for any page: it is signed in
per project and takes a script of any length. `eval` takes a file, not text on
the command line, so a script is not cut or quoted away, and saves the answer to
a file with a one-line reply, so a long answer does not fill the session. A
short answer is printed instead: saving every one cost a second call to read a
count, and piping the reply line into `cat` failed. Past 10,000 characters, far
under what a tool's answer holds, it goes to the file, its first 2000 printed
beside the path: a retro on 2026-12-07 found answers of 2204 and 2640
characters, a cut of 2000, each costing a second call to `cat`.
A short script goes inline with `--code` since 2026-12-06: agents wrote 57 of
106 scripts to a file in /tmp only to run them. The file stays for a long one,
which a command line would cut or quote away.
`--wait-for` replaces the `sleep` a script took to let a page render. It is an
action because a script can click, type and navigate like the actions do.

## browser-decision-8: A skill and a when-to-use block send agents here, and Chrome stays

On 2.55 the job-search workers held every `browser_` tool and still made 28 Claude in Chrome
calls to none here. A session picks a deferred tool by matching its task to a skill's description
or a when-to-use block, and Chrome had a system-prompt section and two skills naming its tasks
while this browser had one sentence in the server's instructions. So the server's instructions
carry a WHEN TO USE block listing the tasks (a job board, LinkedIn, docs, a frontend check, a
screenshot, scripted extraction), and the app installs a `dashboard-browser` skill whose
description names them. A sign-in page is answered by asking the person to sign in once in this
browser, since its sign-ins are kept per project, not by switching to Chrome. Claude in Chrome is
not disabled: a page that needs the person's own Chrome profile or an extension, or a person who
asks for Chrome, still goes there. (2026-11-24)

## browser-decision-9: An agent's tab is drawn one pixel into the window

A hidden view (`setVisible(false)`) is a background tab: `visibilityState`
`hidden`, no paint, no animation frames, timers at about one a second. An agent
measuring performance got its first contentful paint at 31.6 s, when its
screenshot forced one. So while a pane holds a tab, its view is drawn at its own
size with only its bottom-right pixel in the window's top-left corner
(`viewBounds`). Measured in a dev build: `visible`, first contentful paint at
52-76 ms, 60 frames a second, timers at full rate.

What was measured and turned down: `setBackgroundThrottling(false)` makes the
page `visible` with full-rate timers, but paints nothing and runs no frames. A
view drawn wholly off the window, or under a covering view, is `hidden`: the
window's own page is not in `contentView`, so every child draws over it and none
can sit under it. `Page.startScreencast` on a hidden view changes nothing;
`incrementCapturerCount` is gone from Electron 45; a rounded corner does not clip
the pixel. The cost is that one pixel of the page, its bottom-right, shows in
the corner while an agent holds the tab. Only agent-held tabs pay it, and a page
that does not change draws no frames, so many tabs cost no more than their pages
do.

Each held tab has a pixel of its own in the top row, the newest in the corner
and each older one a column right of it. A view is stacked over every view made
before it and reaches left to the corner, so on one shared pixel the newest held
tab covered the rest: with six held tabs, the five older read `hidden`, drew 0
frames and fired 0 scroll events after `scrollTo`, and `--until` and reads in
them stalled; one column each, all six read `visible` at full frame rate with
one scroll event each. Columns oldest first leave the same five covered.

While the window is not drawn no layout helps: minimized, every held tab read
`hidden` with 0 frames. On a hidden Hyprland workspace frames ran at full rate.
A tab reading `visible` with no frames and no scroll events, as one worker met,
fits a window the compositor stops drawing, such as on a locked screen; that
was not reproduced. So `browser eval` asks the page for one frame after each
script and, when none comes in 500 ms, says under its answer that the window is
not being drawn and that `dispatchEvent(new Event('scroll'))` after `scrollTo`
runs a page's scroll listeners meanwhile (page-drawing.ts). The app waits two
seconds for that answer and counts a page that has not said as drawing: one
with an alert open or a fake clock installed never answers, and a minimized
page's timers fire on the second, so a shorter wait would call it drawing.

## browser-decision-10: A tab is closed by the agent holding it, never for being idle

Eleven open tabs held about 517 MB, but an idle tab may be a form left for you
to submit or a page an agent comes back to, so the app never closes one on a
timer. The agent that holds it decides. A main's tab unused for
`browser.idleMinutes` gets one question to that main; its answer is
`browser close`, and silence keeps the tab and is not asked again until the tab
is used and idles again. A tab you opened or are looking at is never asked
about: the screen counts as use, and a claim of your tab does not make it the
agent's to close.

A worker is asked when its turn ends with nothing left running while it still
holds tabs, before anyone releases its pane: the agent is still alive to answer
with `browser close`, and nothing waits on the answer. It is asked once per
holding, as the idle question is: silence leaves the tabs, and it is asked about
one again only after it uses it and ends another turn. A release afterwards
hands what is left to you open, with the main it reports to told which. Asking
at the release instead would hold `pane release`, `pane finish` and every sweep
that lets a pane go until the dying agent replied.

The question's turn is not the worker's work. Taken as one, its stop would
overwrite the report, so `pane report` would print "Closed tab 4." in place of
what it did. Its start would also call off main's pending notice of the stop
that did the work, and its prompt would count as one of yours, so main would
never hear the worker finished and auto-release would keep the pane. The
question opens with "The Dashboard app asks:", and a turn opened that way leaves
the report, the notice and whose turn it was as the worker's last turn left
them. A worker is still never asked mid-work: a question queued behind its turn
would land as its next prompt with the work unreported.

Only the tab on screen counts as looked at, not each project's active tab: an
agent's first tab in a project you never opened a tab in becomes its active one,
and counting that would have kept it from ever being asked.

## browser-decision-11: Listed hosts go through a proxy, by a PAC script

Work sites answer only through a VPN run as a local proxy, and the rest of the
web should not. Electron's `proxyRules` send every URL to the proxy and
`proxyBypassRules` only exempt hosts from it, so the default is the proxy. A PAC
script made from the host list is the one way to list what goes through it. It
is given as a percent-encoded `data:` URL: Electron 45 ignores a base64 one, and
a `file://` one, and sends everything direct without a word.

Hosts read as ZeroOmega's host wildcards do, `*.x` matching `x` too, so a rule
copied from it means the same. The PAC answer has no `DIRECT` after the proxy:
a work site sent direct when the VPN is down would leak, and would not resolve.
One setting serves every project's browser; nothing has needed a project of its
own. A change is applied live, and each session's connections are closed after
it, since a pooled socket would otherwise keep the old route; a save that leaves
the proxy as it was applies nothing, so it fails no load.

## browser-decision-12: The browser rule is in each worker's system prompt, and a brief is warned on

On 2.62 two job-search workers made ~175 Claude in Chrome calls and no `browser_` call: main reused
old brief files saying to use Claude in Chrome, and the project's own docs named it. The rule
reached a worker only through the MCP server's instructions, which a brief in its prompt outranks.
So every worker, on a Claude screen or in a terminal, is started with `workerInstructions`, the
board instructions and the browser rule, which says it holds even when a brief or the project's
docs name Claude in Chrome or Playwright; `BOARD_INSTRUCTIONS` alone is no longer exported, so a
new way to start a worker cannot append it without the rule. The review prompt's own line went:
its worker carries the rule. The start-task skill keeps its line, because it is also run by hand
in a session the app did not start.

Main is warned, not refused: a `pane run`, `start` or `send` whose text names either, or a ship
of a card whose title, description or comments do, answers with a warning line. Every session
command is answered through `briefWarned` and every ship through card.ship, so each door is
covered. A brief that only points at a file is not read: the worker's rule covers the file. Claude
in Chrome stays for the cases browser-decision-8 names. (2026-11-30)

## browser-decision-13: Frames are attached afresh on each snapshot, and a ref keeps its frame's session

A page's accessibility tree leaves its iframes out, and a frame from another site runs in a
process the page's own protocol session cannot drive. Each snapshot reads every frame's tree on
its own, and attaches to each frame from another site through `Target.setAutoAttach` (flattened,
frames only), a frame's own frames from other sites through it in turn; in Electron 45 a command
to that session (a mouse event at the node's box in the frame's own coordinates, typing, files,
its file chooser) acts in the frame, scrolled into view in the page. Auto-attach is turned off
and on again each time: on alone again names no frame it attached before, so the sessions are
never tracked for the tab's life, and a ref from an earlier snapshot into a frame says to take a
new one. A ref stays `e3`, numbered across the page, and carries the frame's session; its line
sits under `in frame f1:`. `eval --frame` runs in a frame by that name, in the frame's own world,
found by turning Runtime on for a moment, since on for good it would send every console call to
main. (2026-12-06)

## browser-decision-14: A ref is one numbering per tab, and an act's changes are told against the last look

A node keeps its ref across every snapshot, whole or of a region, and every change summary; a node
seen first takes the next number, so refs from a summary and a region snapshot mix with a whole
snapshot's. A node is known by its frame's id and its node id, not by its protocol session: each
look attaches frames from another site afresh (browser-decision-13), and a ref into one still there
is pointed at the new session rather than gone stale after every click. What click, type and press
answer is the difference from the page as the last snapshot or summary saw it, not from a read
taken just before the act: it costs one read of the page, not two, and a change the page made on
its own since is one the agent has not seen either. The page is given a fixed 300 ms, then any load
the act began, before it is read. A frame's name is kept the same way, by its frame id: `f2` names
the frame it first named for the tab's life, a new frame taking the next number, since a look runs
after every act and the agent never sees the frames line it would print. Focus is left out of what
a change is told by as its own field, not cut from the line's text, since the tree lists it before
`required`. (2026-12-06)

## browser-decision-15: Your own tabs come back on the project's first show, saved in userData

Only the tabs you hold are saved: an agent's tab reopened after a restart has no agent on it, or
an agent that knows it by an id gone with the restart, and would be clutter; a blank new tab is
left out too. They reopen the first time the project's browser is on screen, through browser.open
and browser.switch, not at launch, where a dozen projects would each load every page at once. Until
then nothing is written for the project, so an agent's tab opened first does not write over the
list waiting to come back. The list is written a second after a change, an action's or a link
followed, so a crash or a kill loses a second at most and a single-page site's burst of addresses is
one write; a change that leaves it the same (a title) writes nothing, and a file there but
unreadable is never written over. It is
kept in userData's `browser-tabs.json`, keyed by folder path beside the sign-ins' partitions, not
in the project's `.dashboard`: that folder is committed, and an address with a token in it does not
belong in a repository, nor a write on every click in the working tree. Closing the project or
joining a host (browser.reset) leaves the list as it was, so the project's next open brings its
tabs back as it does its sign-ins; closing the last tab is what empties it. While joined, nothing is
reopened or written: a host's project at one of your folder paths would get your tabs and write its
own over them. A saved address no tab may load is refused by browser.open on the restore, that tab
alone, not by the read: a `data:` fixture page you held must not cost the project its whole list. A
confirmed quit stops the writes first, so the tabs the window takes down with it are not read as
closed. (2026-12-09)

## browser-decision-16: A file opens through a scheme of the tab's session, under a random id

A worker's QA page (`/tmp/qa190/gallery.html` loading `shots/*.png`) was refused as no web page,
and workers ran `python3 -m http.server` to show it. A file named to `browser open`, `go` or the
address bar is now served at `dashboard-file://<id>/`, a scheme each partition handles
(`protocol.handle` on the session, registered `standard` so relative addresses resolve), not a
server on 127.0.0.1. A loopback server would be a web page by isBrowsable, so any site's frame or
popup could be sent there, and every process on the machine could reach it; the scheme is outside
isBrowsable, so frames and popups stay refused, and frameNavigation lets a frame go to it only when
the frame that sent it (the navigation's initiator) is on the same id: a web frame inside the file's
page that learned the id from an `Origin` header still gets nowhere. What no navigation rule sees, a
web page's `<img>` or `fetch`, is held by the id: a random uuid per file or folder named, which no
web page can know, sent out to none (`Referrer-Policy: no-referrer`). An `.html`'s grant serves its
folder, a folder's grant only the images directly in it, by real path both sides, so `..`, `%2F` and
a symbolic link out of it are not found, and the one image alone when an image is named. A dotfile
or dot-folder in it (`.git`, `.env`) is never served, nor listed in a gallery, and a page in a
folder holding the home folder, or in a disk's root, is refused: a page there would read every file
in it. A folder's gallery lists its own images and no other file, and nothing lists the disk above
it. `~`, `/` and `file://` are read in the app; `./`, `../` and a bare name that is there in the
command, the one place that knows the folder it runs in. A granted `dashboard-file://` address typed
again loads as it is. No CSP holds a file's page off the network: a QA page may load its script from
a CDN. The grants are held in memory, so a tab on one is not reopened after a restart: its saved
address is refused on the restore, that tab alone (browser-decision-15). (2026-12-21)
