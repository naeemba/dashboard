---
id: e0dd55f1-6ffe-4361-b4f9-703c2e735760
title: "Worker panes read as separate cards: gap, header band with a state dot, focus, one-line footer"
column: Doing
order: 2
priority: medium
parent: null
branch: worker-panes-read-as-separate-cards-gap-hea
assignee: benyamin chehrazi
agent: terminal 5
createdAt: 2026-12-25T21:22:24.266Z
updatedAt: 2026-12-25T21:22:46.250Z
---

Benyamin (screenshot of three stacked Claude-screen workers): the panes aren't clear, they run into each other. He asked for padding and margin, and approved all six:
1. Gap of about 8–10px between panes on the project page, on a slightly darker gutter background, so each pane is a card. Today only a 1px border separates them.
2. A header band per pane: the title (name · terminal N) on its own strip at the top, with its buttons, instead of inset into the border line. A coloured state dot: working orange, ready green, needs-you red (reuse the session dots' colours and state source).
3. The focused pane gets the accent on its header and a brighter border. The others dim slightly (subtle, still readable).
4. Footer: the 5h/7d usage bars and reset time are account-wide, identical in every pane. Show them once in the bottom status bar instead. Each pane's footer keeps one line: model · mode · effort · state · context %. The warm timer and version can go in the context line or a tooltip; your call, say what you did.
5. The message box is at least 2 lines tall even in a short pane. In short panes its placeholder is cut in half today.
6. About 12px inner padding in each card.
This applies to Claude screens and terminal panes alike, wherever it makes sense. Use the theme variables (#739) so every theme works. naeemba has a broader visual-style card, 60fa101d: keep this to the panes. Before/after measurements or screenshots from the demo instance in the PR. Docs and help blurb if anything changes.
