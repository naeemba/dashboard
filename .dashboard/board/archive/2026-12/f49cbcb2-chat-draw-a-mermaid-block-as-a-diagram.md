---
id: f49cbcb2-a87d-4bcd-a728-18a3d32f794b
title: "Chat: draw a mermaid block as a diagram"
column: Done
order: 863
priority: medium
milestone: Chat diagrams
parent: null
branch: chat-draw-a-mermaid-block-as-a-diagram
pullRequest: 884
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-31T12:24:34.272Z
updatedAt: 2026-12-31T15:10:05.208Z
finishedAt: 2026-12-31T15:09:44.297Z
---

**What:** A `mermaid` code block in a finished chat message is drawn as a diagram with Pele (MIT, 1.13.0), its links and images turned off. Only one module of ours knows Pele, so it can be replaced by Mermaid 13. When a diagram cannot be drawn, its code stays with the reason under it.

**Done when:**
1. In a finished message, a code block marked `mermaid` is shown as a diagram instead of code. This holds on main's screen, a worker's and the manager's, and for every agent the app can run.
2. While the message is still being written, the block is shown as code.
3. It works wherever the chat draws an agent's finished Markdown: replies, plans, and reports and subagent messages once unfolded. A conversation reopened later shows its diagrams again.
4. A message with several diagrams shows each one correctly, in its place in the text.
5. A diagram wider than the message shrinks to fit its width. A small one is not enlarged.
6. If the chat was at its end before a diagram appeared, it is still at its end afterwards.
7. Diagrams use the theme's colours and font. Switching between light and dark recolours the ones already on screen.
8. If the text has a mistake, is over the library's limits, or is a kind it does not know, the code block stays, with the reason under it as plain text, and the line number when there is one. The rest of the message is not affected.
9. If the library itself fails to load, the code block stays, and the reason is shown the same way. The reason says that restarting the app may help.
12. A diagram has the same copy button as a code block, and the copy key (Alt+C) reaches it in the same way. Both copy the Mermaid text exactly as the agent wrote it.
17. A diagram cannot run code, load anything from the internet or open a link. Tests hold this with one hostile diagram of each kind: a script tag, an image with an error handler, a `javascript:` link, a web link, a click callback, a remote image, a remote style, text that turns the library's safety off, and text that tries to break out of the SVG.
18. The window's Content-Security-Policy does not change.
19. The library is not loaded until the first diagram is drawn.
20 (its part). The help dialog and docs/chat describe what this task adds, and the chat's docs record the decision for Pele.
Also from the spec: a tall diagram is not shortened to fit the screen; colours an agent sets are left as they are; a `mermaid` block inside a paste box stays code; there is no setting to turn diagrams off. Try one diagram with Persian labels and report how it looks; if it is unreadable, that becomes its own card.

**Not included:** opening a diagram large, by key or click; telling agents about diagrams; the keys in a subagent's sheet. The manager's pages, the Files view, board cards and the /btw sheet keep showing the code.

**Spec:** docs/chat/diagrams-spec.md (pull request #881). The numbers are its requirements. Research: the comments of card 164202cf-ba40-4734-a7ca-66d2b6381d34.

**After:** the spec's pull request, #881.

<!-- comment 2026-12-31T14:08:50.433Z -->

Spec check: nothing here needs an answer from the person, and no two requirements conflict. No files changed.

Checked: the card and docs/chat/diagrams-spec.md against the chat code, and pele 1.13.0 run in Node (not in the app's window). Its errors carry a line, with 0 meaning none. Links and images can be switched off. It drew random flowcharts of up to 4,500 arrows in about 0.2 s, so I saw no freeze.

For the builder, where the obvious way breaks a requirement:

1. Copy (12). `markdownInto` in chat-entries.ts runs `linkPanes` before `withCopy`, and `withCopy` copies the text on screen. A diagram naming `dashboard://pane/<id>` would be drawn and copied as `pane <id>`. Take the Mermaid text before `linkPanes` runs.
2. Where to draw (3, paste box, Not included). `renderMarkdown` also serves the Files view, board cards, /btw, the streaming block and the rich-text paste copy. Drawing there would put diagrams in all of them. `markdownInto` is the chat's own door for finished Markdown; skip blocks inside `.chat-paste`.
3. Staying at the end (6). The library loads later than the fill, so the `keepEnd` after a fill runs too early. The main log needs it again once the diagram is in. The subagent sheet (chat-agents-view.ts) scrolls by its own code, only inside `draw()`, so it needs the same.
4. Several diagrams (4). Pele repeats SVG ids between diagrams: `pele-title` and `pele-desc` for any with accTitle/accDescr, and sankey uses `url(#id)`. Give each diagram its own `idPrefix`.
5. Reason under the code (8). Pele's message can quote the diagram and run over several lines, and often already says "line N". Use textContent, keep the line breaks, do not print the line twice.
6. Tests (17, 18). There is no DOM in the tests, but Pele's `render` gives the SVG as a string without one, so the hostile cases can be checked on that string. index.html.test.ts already covers the policy. Scrolling, theme change and the Persian try are checks by hand.

page-chart.ts with its import in pages-view.ts is the existing pattern for loading a drawing library on first use.

<!-- comment 2026-12-31T14:08:54.324Z -->

Ship passed: The spec can be built as written: nothing needs an answer from the person and no requirements conflict. The card's comment lists six places where the obvious way would break a requirement, such as copy changing pane links and the scroll to the end running before the diagram is in.

<!-- comment 2026-12-31T14:31:33.331Z -->

Built in commit 7718caf2e, pull request #884. `pnpm check` passes.

How: `markdownInto` (chat-entries.ts) calls `showDiagram` (chat-diagram-view.ts) for each code block; only chat-diagram.ts knows Pele 1.13.0. The code stays in the page, hidden, as what copy copies. Reason: chat-decision-26.

The six spec-check points, checked against the commit: copy keeps the text as written (linkPanes skips mermaid code); only the chat's finished Markdown draws, paste boxes skipped; after drawing, the main log or the subagent sheet goes back to its end if it was there; each diagram has its own idPrefix, and node names go in data-id only; the reason is plain text and names the line once; nine hostile diagrams are tested on the SVG string.

Seen in a demo app, on main's screen: streaming then diagram, several diagrams in one message, shrink to fit, staying at the end, theme change, Alt+C, reopened conversation, library blocked. Persian labels are readable, joined and in order: no card needed.

Not seen on screen, only read in the code: worker and manager screens, other agents, plans, unfolded reports, the subagent sheet. Worth a look in review.

Also: "Task and workers keys open panels." left the chat's help blurb for its word limit. Older bug, not fixed: copying an ordinary code block with dashboard://pane/2:1 gives "pane 2:1".
The installed app needs a rebuild and restart to show this.

<!-- comment 2026-12-31T14:31:37.237Z -->

Doing passed: Mermaid blocks in finished chat messages are drawn as diagrams with Pele 1.13.0; pull request #884 is open and pnpm check passes. Seen working on main's screen in a demo app; worker and manager screens, other agents, plans, reports and the subagent sheet share the code but were not seen on screen.

<!-- comment 2026-12-31T14:33:39.522Z -->

Pull request #884 opened: [Feature] Draw a mermaid block in the chat as a diagram https://github.com/naeemba/dashboard/pull/884

<!-- comment 2026-12-31T14:43:01.479Z -->

Review of #884 at 7718caf2e, not finished: the review is done, nothing is fixed and nothing is posted on GitHub. Auto mode denied making #884 a draft and commenting "Review loop started" (External System Writes). No conflicts with main. The change as a whole is right.

Must fix
1. chat-markdown.ts:53. While an agent in the runner is still writing, a plan update in the middle of its message makes the text so far a finished entry (settleMessage, agent-conversation.ts). The rest grows that entry, and each step is drawn: "No diagram type detected", then "Parse error on line 2", until the diagram is complete. Breaks requirement 2. Reproduced with the real functions, not seen on screen. Fix: mark the block only when its fence is closed, from `raw` in code(): /\n *(`{3,}|~{3,})\s*$/.test(raw). Test: an unclosed mermaid fence.

Suggestions
2. help.ts:57. "A link's button picks where." stops short. "Mermaid blocks are drawn as diagrams." leaves room for "it opens" at 60 words.
3. chat-pane-links.ts:16. The skip fixes copy for mermaid only; other code blocks still copy dashboard://pane/2:1 as "pane 2:1". In withCopy read the text when the button is made; in markdownInto run the pre loop before linkPanes; then drop the skip and its import. Read in the code, not run.
4. chat-diagram.ts:18. No test notices if error.line is lost. "agentflow-beta\n  A@{shape: nosuch}" should give "Line 2: No such shape: nosuch." from drawDiagram.
5. chat-diagram-view.ts:22. The comment holds only for the first diagram. Write: "Added after the fill's own scroll to the end has run, so the end is kept again here."
6. chat-markdown.ts:35. The comment describes another file; remove it.

Card to make: "Copying code or tool output changes a pane address in it" (chat-entries.ts, preformatted() runs linkPanes before withCopy). Older than this change.

Turned down: removing withLine (item 4 shows a case that needs it); the chart feature's empty gap when its library fails to load (older, reason already on the status bar).

Still not seen on screen: worker and manager screens, other agents, plans, unfolded reports, the subagent sheet.

<!-- comment 2026-12-31T15:06:42.268Z -->

Review loop finished on #884, head d6589be33: ready to merge, not merged.

Fixed, all six threads resolved: a half-written diagram no longer shows errors, the block is marked only once its fence is closed (989f94cbc); copy gives pane addresses as written in every Markdown code block, the mermaid-only skip is gone (beb2f800f); help wording (53623ff2f); a test for the line number (999ceba11); two comments (4ced264e1). Main merged in, one conflict in docs/chat/README.md, both sides kept.

Checked: pnpm check passes (9619 tests), CI green with windows. Demo app: a diagram is drawn in a worker pane and in a subagent's sheet. Pictures, in the card's worktree and not pushed: shots/default-worker-pane.png, shots/mocha-worker-pane.png, shots/subagent-sheet-text.png.

Seen, not fixed: a subagent that sends its answer through the SubagentHandback tool shows it in its sheet as a tool line, so a diagram in it is not drawn there: shots/default-subagent-sheet.png. Tool input is never drawn as Markdown. No card made.

To know: a message that ends without closing its mermaid fence stays code with no reason under it. The copy fix has no test, there is no DOM test environment; it was run in headless Chrome.

The pull request's description is out of date in two places: "Found and not fixed: copying an ordinary code block" (now only tool output and commands) and "Not seen on screen: a worker's ... and the subagent sheet" (now seen).

Card made: 7c68f433-23f7-46e7-9ebe-b4bbe84156f5, copying tool output or a command changes a pane address.

Still not seen on screen: the manager's screen, other agents, plans, unfolded reports.

<!-- comment 2026-12-31T15:06:47.685Z -->

Review passed: #884 is ready to merge at d6589be33: the must fix and five suggestions are fixed, main is merged in, CI passes, and a diagram was seen drawn in a worker pane and a subagent's sheet. A diagram a subagent sends through its SubagentHandback tool is not drawn in its sheet; the person decides if that needs a card.

<!-- comment 2026-12-31T15:09:34.603Z -->

Pull request #884 merged: [Feature] Draw a mermaid block in the chat as a diagram https://github.com/naeemba/dashboard/pull/884

<!-- comment 2026-12-31T15:10:05.208Z -->

Pull request #884 merged: [Feature] Draw a mermaid block in the chat as a diagram https://github.com/naeemba/dashboard/pull/884
