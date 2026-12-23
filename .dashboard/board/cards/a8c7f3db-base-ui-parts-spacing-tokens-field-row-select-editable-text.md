---
id: a8c7f3db-8030-44a8-a82e-80972ed73f93
title: "Base UI parts: spacing tokens, field row, select, editable text, chip, button"
column: Doing
order: 0
priority: high
milestone: v3/alpha
parent: null
branch: base-ui-parts-spacing-tokens-field-row-sele
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-23T19:19:33.080Z
updatedAt: 2026-12-23T19:22:21.046Z
---

The owner on 2026-12-23, looking at the card window: "elements are stuck together, with no padding … the colors, the behavior … there is no soul, just action and working". The app has no base components. Every screen builds its own inputs, lists and field rows by hand (about 9 files create an `<input>` themselves), and the CSS has no spacing, radius or type-size scale, only colour tokens (`theme-tokens.ts`).

## Build

- **Tokens:** spacing, radius, type size and weight, and elevation for popups, beside the colour tokens, in light and dark.
- **Base parts:** each gets padding and rest, hover, focus (keyboard), editing and disabled states, and stays keyboard-first (conventions-rule-1).
  - field row: label and value, showing on hover that it can be edited
  - select: a styled menu built on `anchored-popup.ts`, not a second popup
  - editable text: one line and multi-line
  - chip
  - button and icon button
- **Look:** quiet colours and dense but well-padded rows, with Linear as the reference (the owner's pick unless they say otherwise).

## First, before any code

Make a mockup screenshot of the card window and its Column menu as they would look on these parts. Post it on the card and stop for the owner's approval. This is about look and feel, so a mockup they haven't seen must not become code.

## Scope

Only the parts and tokens, with a demo of them. The card window moves onto them in the next card ("Card window redone on the base parts"). Other screens move later, a card each.

Docs: a new section in `docs/conventions/` (or the feature the parts land in) saying which part to use for what, so later screens reuse them.

<!-- comment 2026-12-23T19:21:53.106Z -->

The owner decided on 2026-12-23: Linear (linear.app) is the reference look. The scope is the whole app, which is why this sits in v3; it is not limited to the board. So the mockup covers the main screens, not only the card window: board, card window with a menu open, settings, a worker pane's chrome, the manager. Approve that mockup first. The card window then moves in bdc78d58 and the field visibility comes in 73983fd0. At the end, list the other screens still to move, one line each, so main can card them under v3/alpha.
