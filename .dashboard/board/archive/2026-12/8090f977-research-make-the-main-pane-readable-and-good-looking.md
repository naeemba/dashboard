---
id: 8090f977-c9e9-4de7-8464-3ddd8ebdd35d
title: "Research: make the main pane readable and good-looking — notices and reports stop burying questions"
column: Done
order: 16.855721393034827
priority: high
parent: null
createdAt: 2026-12-09T11:04:37.051Z
updatedAt: 2026-12-09T11:06:03.007Z
finishedAt: 2026-12-09T11:06:03.007Z
---

The person, on the main pane's chat screen: "the elements are not nice, the text is not nice, it just works, there is nothing of beauty in the main pane; after a couple of open panes, sending messages back and forth, the questions that you asked me, the reports that you've sent me will be buried; these messages take all the space."

Screenshots (2026-12-09), under /home/sharp/.cache/dashboard/tmp/cabe51f6/a187cb640e-0/claude-1000/-home-sharp-Workspace-personal-dashboard/43c16374-41c6-4d1e-9f4d-960ff2667485/images/ : 1.png, 2.png, 3.png. What they show: app notices (a worker "has finished its turn" with its full report, "Information only… held by the app") are drawn as long italic grey walls of raw markdown (tables as `| --- |`, `**bold**` literal) and take most of the screen; main's own short answers and its questions to the person sit between them and get lost.

Research, no code: review the chat screen (src/renderer chat view and how notices/reports are rendered, src/main/chat notice delivery incl. notice-hold.ts) and come back with a ranked proposal on both beauty and function, e.g. rendering a notice's markdown, collapsing worker reports to one line that opens, a distinct look for a question main asks the person (and keeping open questions findable/pinned), grouping notices by pane/card, typography and spacing. Look at how comparable chat/agent UIs solve this if useful (use the project's browser through the browser_ tools). Mockups as screenshots welcome (scripts/performance/screenshot.mjs, never the running app). Respect the hard rules in CLAUDE.md (keyboard first, help dialog, decision modules).

Deliverable: a comment on this card with the proposal, ranked by value/effort, each item a candidate card; then move this card to Done.

<!-- comment 2026-12-09T11:05:56.605Z -->

Proposal: the main pane's chat screen. Ranked by value / effort. Each item is a candidate card. No mockups: screenshot.mjs needs a packaged build plus a staged conversation, and it would only show today's look, since nothing is built yet. If you want pictures, a static HTML mockup in the project browser is the cheaper route.

What the screenshots show, and why, from the code:
- A notice is drawn as `element.textContent = entry.text` (src/renderer/chat/chat-entries.ts:401-405), styled `.chat-notice { color: muted; font-style: italic }` (chat.css:103). That means no markdown and no `white-space: pre-wrap`. Newlines collapse, so a report's table becomes `| --- |` soup and its `- **Open:**` list runs into one paragraph.
- A worker report notice (done-report.ts doneReport: header + `Its pane status line: …` with the full worktree path + `Its report, …:` + the whole report) is drawn in full. It is the same font size as main's reply, so a 20-line grey wall sits between two 2-line answers.
- The held block (held-notices.ts, the "Information only, nothing to answer; held by the app until now:" heading) shows the app's internal heading to the person.
- Main's own replies and its questions look exactly like every other entry: same size, no accent, nothing to find them by.

## 1. Fold a worker report notice to one line. Value: highest. Effort: S-M
A `<details>` like `.chat-event`: `▸ terminal-2 · pane 0:1 · PR #615 passed — PR #615 is ready to merge…` (worker, pane, status word from the pane-status row, then the report's first sentence). Unfolding it shows the report rendered as markdown (item 2). The existing claude-unfold key and a click already open a `<details>` (`foldOf`), so no new key and no help change. The parse (header / row / report) goes in a decision module beside done-report.ts, reusing its REPORT/ROW/FINISHED constants, plus a test. A stopped/stalled/paused notice keeps its own first line as the summary, with a warning colour so it is not folded out of sight. The text main receives is unchanged: only the drawing changes.

## 2. Render notice markdown, and stop the italics. Value: high. Effort: XS
Draw the notice body with `markdownInto` (already escapes HTML, linkPanes still runs) in `.chat-text`, drop `font-style: italic`. Tables, bold and lists then read as written. This alone fixes screenshot 3's table. It is a precondition for item 1's unfolded body.

## 3. The held-notices block as quiet one-liners. Value: high. Effort: S
Hide the heading. Draw each `- item` as its own 12.5px muted row with a small dot (`· Review of "…" started on PR #615 in pane 0:1`). Two or more of them fold into `▸ 3 updates`. `isHeldNotices` already recognises the block, so this is a split in drawEntry plus a pure function that splits the items, with a test.

## 4. Typography: main is the voice, notices are the margin. Value: high. Effort: S (CSS only)
- Notices and events at 12.5px, muted, tighter margin (6px). Main's replies stay 14px/1.6 in `--text-strong`, with a 2px accent left rule, so a scan down the left edge finds every answer.
- Measure: `max-width: 76ch` on `.chat-text` paragraphs. Lines across a 1200px column (screenshots 1-3) are about 160 characters, roughly double a comfortable reading line.
- 20px between turns (a user message plus what follows), 8px within. Today it is 12px everywhere, so nothing groups.
- The `12:55pm · claude-opus-5-5` stamp sits on main's reply. A notice gets none, so it reads as subordinate.
A theme-file-only change. Check both themes with screenshot.mjs.

## 5. Main's questions to you stand out and stay findable. Value: high. Effort: 5a XS, 5b M
- 5a (do first): main's skill/prompt says a question that needs the person's decision goes through AskUserQuestion. The chat already draws that as the ask box (chat-ask-view.ts) with keyboard rows, so it cannot be buried. This is a prompt change, no UI.
- 5b: a reply whose last paragraph ends in `?` (or contains a `Decision:` block, the final-message format main already uses) gets a question style (accent background card). It is also listed in an "Open questions" strip over the prompt box until you send a message after it. A new key `claude-question` jumps the selection to the newest open one: a row in actions.ts and help.ts. The rule (is this a question, is it still open) goes in its own module with a test. chat-view.ts is already 748 lines, so the strip is a new file, not more lines there.
  Caveat: the heuristic misfires on a rhetorical `?`. For example, "Want me to also…?" at the end of a status gets pinned. Clearing it is one keypress. 5a removes most of the need.

## 6. Walk only the conversation. Value: medium. Effort: M
A key that toggles "conversation only": notices, held updates and tool calls hide, and only your messages and main's replies remain (a CSS class on the log). The selection walk skips hidden entries. That needs a change in the selection code plus a test of the skip rule, an action row and a help row. It is the escape hatch when 1-4 are not enough.

## 7. Group notices by card/PR. Value: low-medium. Effort: M
Consecutive notices naming the same PR or card fold into one block (`PR #615 · review started · passed`). After items 1 and 3, each notice is already one line, so grouping saves little. Defer it until the screen still feels noisy.

## Not proposed
Shortening what main is sent (the full worktree path in the pane-status row) would save main's context too. But that is a notice-content change with its own trade-offs (main reads the path). Keep it separate from this rendering work.

Suggested order: 2 → 4 → 1 → 3 → 5a (one batch, all small, mostly chat-entries.ts and chat.css), then 5b, then decide on 6/7 after living with it.
