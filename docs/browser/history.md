# Browser: history

One line per merged change: date and why.

- 2026-11-20 — A fifth project mode: a browser per project, with tabs, its own
  sign-ins, and its keys handed to the window from inside the page
- 2026-11-20 — Agents drive the project's browser through `dashboard browser`:
  they open or claim a tab, read, screenshot, snapshot and click in it, and you
  take any tab back with a key
- 2026-11-20 — A sign-in popup finishes: a page's new window becomes its tab with
  its opener kept, and goes when the page closes itself
- 2026-11-23 — An agent's tab behind yours screenshots, and lays out at its
  view's size again after a `reset`, as one on screen does; `read` keeps
  GitHub's conversation, and a stale ref says to take a new snapshot
- 2026-11-24 — Agents are sent to this browser for any page instead of
  Playwright or Claude in Chrome, and `eval` runs a script file in a page, after
  `--wait-for` when given; pictures move to `browser-files/`, and the old
  `browser-screenshots/` folder is removed when the app starts
- 2026-11-24 — The server's instructions get a WHEN TO USE block and the app installs a
  `dashboard-browser` skill, because workers holding the `browser_` tools still browsed in Claude
  in Chrome; Chrome stays for a page that needs the person's own profile (browser-decision-8)
- 2026-11-24 — A tab handed back, by a release, a pane let go or the revoke key, has the size an
  agent's resize gave it cleared, because the person was handed the tab drawn 390 wide; the
  work-card skill, review prompt and main's prompt have their tool names checked against the
  server's
- 2026-11-25 — `browser upload` and `browser_upload` set a file input's files, because job-search's
  apply workers each opened a Playwright window only to upload a CV; the filled form is left for
  the person to submit
- 2026-11-25 — the address bar and `browser open` load a `data:` address, because a worker checking
  how `browser snapshot` lists file inputs was refused one and skipped the live check; `file:` stays
  refused, as a tab never shows a file on this disk
- 2026-11-25 — A load in an agent's tab gives the keyboard back to where you were typing, because
  a worker's `browser open` or `go` took the caret out of main's prompt; and an agent's tab is drawn
  one pixel into the window's corner, because a hidden tab reported `hidden`, painted nothing and
  an agent measuring performance got its first contentful paint only from a screenshot
- 2026-11-26 — `browser eval`'s refusal of a script file it cannot read is `evalRequest` in
  `browser-cli.ts`, with a test, because it sat untested in `browser-program.ts`
- 2026-11-26 — the manager has a browser of its own: the door refused its panes with "name a
  project with --project", so its agents named one and drove that project's tabs and sign-ins
- 2026-11-26 — a main's tab unused for 30 minutes gets one question to that main, which closes it
  with the new `browser close` or keeps it, and main is told the tabs a pane let go of left open,
  because 11 open tabs held about 517 MB and the user wants the agent, never a timer, to close one
- 2026-11-26 — a worker is asked about the tabs it holds when its turn ends with nothing running,
  in a turn kept out of its report and main's notice, because a release kills the agent and the
  user wants the one holding a tab to decide while it still can
- 2026-11-27 — `browser.proxy` sends the hosts it lists through a proxy and every other site
  direct, because work sites answer only through a VPN run as a local proxy
- 2026-11-28 — `eval` prints an answer of 2000 characters or fewer instead of saving it, because
  every answer cost a second call to read; `read`, `screenshot`, `snapshot` and `eval` wait for a
  page still loading, because `screenshot --full` straight after opening a slow dev server's page
  measured it before it loaded and drew one screen of it
- 2026-11-30 — every worker's system prompt carries the browser rule, and main is warned when a
  brief or a shipped card names Claude in Chrome or Playwright, because on 2.62 two job-search
  workers followed old briefs into Claude in Chrome for ~175 calls and never used this browser
- 2026-12-06 — a snapshot names each control's section, marks required, invalid and disabled, and
  ends with the required fields still empty, and `upload` on a button answers the file chooser its
  click opens, because job-search forms were reported ready with required parts empty, two
  "Add" buttons could not be told apart, and an agent patched the page's click to upload a cover
  photo
- 2026-12-06 — `eval` takes `--code`, awaits a promise the script answers, waits on `--until`
  with `--timeout`, and writes to `--out`; `read --scroll` scrolls the page first; the browser skill
  says when a screenshot is worth taking and the server gives one ToolSearch line for every
  `browser_` tool, because agents wrote 57 of 106 scripts to files only to run them, polled
  with repeated evals and 48 screenshots, an async script answered `{}`, and a LinkedIn read
  missed sections loaded on scroll
- 2026-12-06 — Back, forward and reload buttons at the left of the address bar,
  greyed when the tab has nowhere to go, because back had a key but nothing to
  click
- 2026-12-06 — The snapshot lists each frame's controls, a frame from another
  site's included, and click, type, upload and `eval --frame` act in it, because
  an embedded job form (Greenhouse, Workday) was invisible to every one of them
- 2026-12-06 — `browser read` notes when its text is short for a page several
  screens tall and points at `--scroll`, because scrolling stopped being done
  on every read and a LinkedIn profile read of ~299 tokens missed its Projects
- 2026-12-06 — `browser screenshot --full` says when a page is too tall to read
  once shrunk to the model's 2576-pixel long edge and 3.75 megapixels, because
  a 16000-pixel page arrives as an unreadable strip and its tokens buy nothing
- 2026-12-06 — click, type and press answer what changed on the page, with refs,
  and `snapshot` takes `--selector` or `--near` for one region, because filling
  seven Experience entries took 48 clicks and 47 whole snapshots
- 2026-12-06 — `browser read --find` prints only the blocks that match, under
  their heading with a block either side, because an agent after one fact
  read up to 4000 tokens of the page or guessed a `--selector`
- 2026-12-06 — the browser file folder and its read rule moved out of
  `browser-page.ts`, because `dispatch.ts` imported them there and 2.69.0's
  `dashboard` and `board` commands failed with "Cannot find module 'electron'";
  `rebuild.sh` now stops on a command bundle that requires electron
- 2026-12-07 — `browser eval`'s `--timeout` gives the script itself its time,
  not only the waits, and the refusal at 15 seconds names it; each script runs
  in its own block, so a second one declaring the same `const` no longer
  throws; an answer prints inline up to 10,000 characters, and a longer one
  prints its first 2000 beside the path: a retro of 2.69.1 and 2.70.0 found six
  calls refused at 15 seconds, a redeclared `i`, and two short answers sent to
  a file
- 2026-12-07 — every held tab gets a pixel of its own in the window's top row,
  because on one shared pixel the newest covered the rest: six tabs opened at
  once left five `hidden`, with no frames, scroll events or `--until` answers;
  `browser eval` now says when the tab drew no frame, as a minimized window does
- 2026-12-08 — `browser open` and `go` answer once their page loads, refusing a
  load that failed with why, and print the page with `--read` or a read flag;
  a wait that runs out says what the tab shows, and `"opened tab 8"` is tab 8,
  because agents spent 90 seconds waiting on a dev server that was not up and
  sent a read beside every open
- 2026-12-08 — `browser type` with no ref types at the caret of the element the
  page has focused, because CodeMirror's content had no ref and a session typed
  "Expenses:" one `browser_press` a key: about 20 calls and 2 minutes for a word
- 2026-12-09 — `browser proxy` shows, sets and clears `browser.proxy`, because a
  main told to use a proxy found nothing in the help or settings, fell back to
  `curl -x`, and never opened production in a tab
- 2026-12-09 — the file list names `page-loaded.ts`, `page-landings.ts` and
  `shot-size.ts`, because someone after the loaded wait or the tall-screenshot
  note was sent to neither file
- 2026-12-09 — main's prompt and every worker's system prompt give the one ToolSearch query beside
  the line sending them to the browser, after six sessions on 2.69 and 2.70 loaded the tools in 14
  calls with the query only in the server's instructions and the skill
- 2026-12-09 — your own tabs come back after a restart, on the project's first show, since every
  release's restart left each project's browser empty and its pages to be found and opened again
- 2026-12-14 — the page is placed at the window's zoom, since the new zoom keys left a native view
  measured in CSS pixels at its 100% size (keys-decision-5)
- 2026-12-21 — a tab opens a file: an .html with the files beside it, an image or a folder of
  images as a gallery, since a worker's QA page was refused and workers ran a python server for it
- 2026-12-23 — A tab is made with Electron's `focusOnNavigation` off: every agent's open or link
  followed took the caret out of main's prompt for a moment, given back a turn later
- 2026-12-23 — The manager's browser gives up the keys along its strip, so they walk off it as off
  every other tab
- 2026-12-25 — Each project's tabs are in the app's records, not `browser-tabs.json`
  (records-decision-5)
- 2026-12-25 — Your saved tabs come back on a project whose browser has no tab open: it was never
  counted as on screen, so after a restart they stayed away until an agent opened one
- 2026-12-25 — The browser can be turned off, its sign-ins and your tabs kept
- 2026-12-25 — Agents of the runner use their project's browser over the app's line, with no file of
  this machine and no tab of another project (command-decision-19)
- 2026-12-30 — A tab opens a PDF named by its path
- 2027-01-01 — The page is placed again only when `hidden` showed or hid something: the chats write
  it on what is hidden already at each paint, and each such write had the whole window laid out
- 2027-01-01 — The v3 look: back, forward and reload are base buttons; the tabs are only styled, as
  a tab made a button would be a Tab stop of its own
- 2027-01-01 — The browser's panel has square bottom corners, in a project and in the manager: no
  CSS radius clips the web page, so it covered the border's round ones
