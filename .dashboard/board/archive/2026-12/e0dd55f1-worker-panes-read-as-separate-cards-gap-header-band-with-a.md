---
id: e0dd55f1-6ffe-4361-b4f9-703c2e735760
title: "Worker panes read as separate cards: gap, header band with a state dot, focus, one-line footer"
column: Done
order: 808
priority: medium
parent: null
branch: worker-panes-read-as-separate-cards-gap-hea
pullRequest: 790
assignee: benyamin chehrazi
agent: terminal 5
createdAt: 2026-12-25T21:22:24.266Z
updatedAt: 2026-12-26T16:16:14.688Z
finishedAt: 2026-12-26T16:16:06.603Z
---

Benyamin (screenshot of three stacked Claude-screen workers): the panes aren't clear, they run into each other. He asked for padding and margin, and approved all six:
1. Gap of about 8–10px between panes on the project page, on a slightly darker gutter background, so each pane is a card. Today only a 1px border separates them.
2. A header band per pane: the title (name · terminal N) on its own strip at the top, with its buttons, instead of inset into the border line. A coloured state dot: working orange, ready green, needs-you red (reuse the session dots' colours and state source).
3. The focused pane gets the accent on its header and a brighter border. The others dim slightly (subtle, still readable).
4. Footer: the 5h/7d usage bars and reset time are account-wide, identical in every pane. Show them once in the bottom status bar instead. Each pane's footer keeps one line: model · mode · effort · state · context %. The warm timer and version can go in the context line or a tooltip; your call, say what you did.
5. The message box is at least 2 lines tall even in a short pane. In short panes its placeholder is cut in half today.
6. About 12px inner padding in each card.
This applies to Claude screens and terminal panes alike, wherever it makes sense. Use the theme variables (#739) so every theme works. naeemba has a broader visual-style card, 60fa101d: keep this to the panes. Before/after measurements or screenshots from the demo instance in the PR. Docs and help blurb if anything changes.

<!-- comment 2026-12-25T21:29:36.698Z -->

Stopped at the /start-task gate before any code: two pull requests in Review change the same files.

**Files shared**

| File | #786 (diff panel) | #788 (Features rows) |
|---|---|---|
| src/renderer/app/index.css | the two --pane-foot lines on a worker pane | - |
| src/renderer/app/page.ts | a Changes button in .pane-controls, a comment strip at a terminal pane's foot | - |
| src/renderer/chat/chat-view.ts, src/renderer/agents/agent-view.ts | the line that appends the box and the foot | chat-view.ts: the click on the 5h/7d meters, which this card moves |
| renderer.ts, keys/help.ts, README.md | yes | yes |
| docs/panes/README.md, docs/chat/README.md | yes | - |

Neither redesigns the panes or the foot, so the conflicts would be small.

**Plan**

1. Gap: 8px between cards, on the darker surface the view already paints. The gap stays the line you drag. This replaces panes-decision-5's frame and the no-gap paragraph in panes-decision-7, under a new decision.
2. Header band: state dot, name, then the grip, fold and close buttons, always visible. The dot uses SESSION_DOTS and the workers roster; a Claude screen no main started uses its own state; a plain shell is grey, red when it rings. The rule goes in its own module with a test. There is no orange in the theme, so working is the session dots' yellow, and the frame of a pane waiting on you turns from yellow to red to match its dot.
3. Focus: accent on the header and border. The other panes dim only while a pane has the keyboard, so nothing changes under a dialog.
4. Foot on one line: model, mode, effort, state, context %. Main keeps its workers count there, since the workers popup opens from it. The warm timer and version move to the context meter's tooltip and its popup's heading. 5h, 7d, the reset time and the refresh button go once in the status bar, newest reading wins, and a click opens the usage popup. Another agent's own limits stay in its pane: they are a different account.
5. Message box: never under 2 whole lines.
6. Padding: 12px inside each card, so every terminal loses a few columns and rows once.

page.ts (583) and renderer.ts (593) are near the 600-line cap and #786 adds to both, so the new parts go in modules of their own. Pictures: screenshot.mjs needs Linux, so before and after would come from a demo copy on this Mac.

<!-- comment 2026-12-25T21:42:17.093Z -->

Pull request #790 opened: Worker panes read as separate cards, with the plan's usage once on the status bar https://github.com/naeemba/dashboard/pull/790

<!-- comment 2026-12-25T21:42:23.097Z -->

Pull request #790 opened: Worker panes read as separate cards, with the plan's usage once on the status bar https://github.com/naeemba/dashboard/pull/790

<!-- comment 2026-12-26T16:16:06.518Z -->

Pull request #790 merged: Worker panes read as separate cards, with the plan's usage once on the status bar https://github.com/naeemba/dashboard/pull/790

<!-- comment 2026-12-26T16:16:14.543Z -->

Pull request #790 merged: Worker panes read as separate cards, with the plan's usage once on the status bar https://github.com/naeemba/dashboard/pull/790
