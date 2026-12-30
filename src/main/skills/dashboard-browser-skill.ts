// The text of the dashboard-browser skill, which install-skills.ts writes to
// ~/.claude/skills/dashboard-browser/SKILL.md. A deferred tool is picked by matching the task to a
// skill's description, so the description names the tasks: on 2.55 workers holding every browser_
// tool still browsed in Claude in Chrome, whose two skills named theirs (browser-decision-8).
import { DEFAULT_READ_TOKENS } from '../browser/page-reader';
import { BROWSER_SIGN_IN, BROWSER_TOOL_SEARCH, CHROME_STAYS, MCP_SERVER_NAME } from '../command/mcp-tools';
import { LONG_RUNS } from './background-runs';

export const DASHBOARD_BROWSER_SKILL = `---
name: dashboard-browser
description: Read before reading, checking or screenshotting any web page in a session the Dashboard app started (a job board, LinkedIn, docs, a pull request, a frontend or layout check) — the project's own browser through the mcp__${MCP_SERVER_NAME}__browser_* tools, instead of Claude in Chrome or Playwright
---

A session the Dashboard app started has the \`${MCP_SERVER_NAME}\` MCP server, whose
\`browser_\` tools drive the project's own browser. A session without those tools
is not one: this skill does not apply there.

## Why this browser

- Its sign-ins are kept, per project: a site signed in once stays signed in for
  every later session in that project.
- \`browser_eval\` runs code or a script file of any length and prints its answer, or
  saves a long one to a file, so a long extraction is neither cut short nor
  dumped into the session.
- \`browser_read\` turns the page into markdown in the app, so a page behind a
  login is never sent to a reading service.
- \`browser_screenshot\` answers with the picture itself.

## Load the tools once

When the tools are deferred, load them in one ToolSearch call, not one at a
time:

    ${BROWSER_TOOL_SEARCH}

## The steps

1. \`browser_open\` with the address opens a tab you hold and prints its id once
   the page loads, or refuses with why it failed to load (a dev server not up).
   Give it \`read\` or \`find\`, as \`browser_go\` too, and it prints the page
   under the id, so no read follows it. To work on a page the person already
   has open, \`browser_tabs\` lists every tab and \`browser_claim\` takes one.
   Every other tool takes that id. To check a page of your own, never start a
   server: open its file by its whole path, \`/tmp/qa/gallery.html\`, \`~/shots\` or
   \`file:///tmp/qa/a.png\`. An .html loads with the files beside it, its relative
   images and scripts; an image, or a folder of images, opens as a gallery; a
   PDF opens in the viewer. A page that fits in its address can also be a \`data:text/html,...\` one.
2. After one fact on a page (a salary, a date, a price, a name), \`browser_read\`
   with \`find\` first: the text, or a /regex/, any case. It prints only the
   blocks that match, each under its heading with a block either side, and
   says how many matched; a few hundred tokens where the page is thousands.
   "no match" means look for another word, or read the page.
   \`browser_read\` alone prints the page's main content as markdown, cut at ${DEFAULT_READ_TOKENS}
   tokens unless \`max-tokens\` says otherwise; \`selector\` reads one part. \`scroll\`
   scrolls down the page first, so sections a page loads on scrolling (a
   LinkedIn profile's) are read; it loads more of an endless feed, so leave it
   off there. A read that says it is short for the page missed such sections:
   read again with \`scroll\`.
3. \`browser_snapshot\` lists what can be clicked or typed in, each with a ref
   such as \`e3\`; \`browser_click\`, \`browser_type\` and \`browser_press\` act on a
   ref, and each answers what changed on the page: a dialog that opened with its
   controls and refs, a field's new value or error, what was added or went. Act,
   read that answer, and act again on its refs; take a snapshot only when lost.
   An editor whose content has no ref (CodeMirror, a rich text box): click into
   it, select what to replace with \`browser_press\` or \`browser_eval\`, then
   \`browser_type\` with no ref types the whole text at its caret in one call.
   It is refused when nothing that takes text has focus; its answer often says
   nothing on the page changed, as no ref names the editor's content: read the
   editor with \`browser_eval\` rather than type again.
   \`browser_snapshot\` with \`selector\` (a CSS selector) or \`near\` (a ref)
   lists only that region, a form section or a dialog. A ref keeps naming its
   element across snapshots and answers. Controls come under the
   heading, fieldset or dialog they sit in (in "Experience":), so two "Add"
   buttons tell apart; a field is marked required, invalid or disabled. The
   snapshot already holds shadow DOM, an open dialog and every iframe, a form
   embedded from another site included: never walk shadowRoots or frames by
   hand. A frame's controls come under "in frame f1:", and its refs act there
   like any other; \`browser_eval\` with \`frame\` f1 runs a script in it. Before
   saying a form is filled, take a snapshot and read its last line: "required
   fields still empty: ..." names what is left.
   A form that needs a file, such as a CV: \`browser_upload\` the file into the
   ref the snapshot lists with the role file, or into the upload button itself
   when there is none (the click is made and the file chooser it opens is
   answered, so no dialog shows; never patch the page's click). Its path is whole
   or from your folder. Leave the filled form in its tab for the person to review
   and submit; never press Submit unless told.
4. For anything scripted (every job on a results page, a table's rows),
   \`browser_eval\` with the script as \`code\`, or as a \`file\` when it is long.
   Its last expression is the answer, a promise awaited (an async function
   called last answers what it returns); printed when short, a long one saved
   to a file whose path it prints with the answer's head, and \`out\` writes it
   to a file of yours whatever its length. To wait for the page first, \`wait-for\` names a
   selector that is there once it has rendered, and \`until\` an expression
   looked at every tenth of a second until it is true; each waits 10 seconds,
   and the script itself gets 15, unless \`timeout\` (up to 120) says otherwise;
   one under 15 shortens only the waits:
   a long sweep is one call with a \`timeout\`, not start-then-poll. Never poll
   with repeated evals or screenshots. Each script runs in a block of its own,
   so its let and const are gone by the next call.
5. \`browser_screenshot\` for a picture (\`full\` for the whole page, \`element\`
   for one part), only to check a layout or to capture a failure: text a read or
   a snapshot already showed needs no picture. A \`full\` shot that says the page
   is too tall to read was shrunk to a blur: take \`element\` instead.
   \`browser_resize\` to 390x844 first for a phone's layout.
   \`browser_console\` and \`browser_network\` show what the page got wrong.
   A tab you hold runs as a foreground tab though the person never sees it:
   \`document.visibilityState\` reads visible, it paints, and its frames and
   timers run at full rate, so paint and timing metrics measured in it are valid.
   While the app's window is not drawn (minimized, the screen locked) no tab
   draws, and \`browser_eval\` says so under its answer: scroll events, animation
   frames and paint wait for the window. Ask the person to bring it back, or
   after \`scrollTo\` run \`dispatchEvent(new Event('scroll'))\` and say the check
   was simulated.
6. \`browser_close\` closes a tab you are done with; \`browser_release\` hands
   one back to the person, open, when they should see it. Before you finish,
   close or release every tab you opened: one you still hold goes back to the
   person, still open, when your pane is released or your agent exits, laid out
   at its own size again, and your main is told it was left open. An open tab
   costs memory, so close it rather than leave it. The app asks about a tab you
   hold, in a message opening "The Dashboard app asks:": a project's main once
   the tab goes unused for a while, a worker once its turn ends still holding
   it. Close it if you are done with it, or leave it and it stays; nothing
   closes it for you. A worker answers with the close alone and ends that turn
   without a report: main already has the one it gave.

## A dev server or a long check

${LONG_RUNS}

## A page that asks you to sign in

${BROWSER_SIGN_IN} When they say it is done, reload the tab and go on.

## When Claude in Chrome is the right one

${CHROME_STAYS} It is not disabled.
`;
