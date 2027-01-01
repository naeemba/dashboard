---
id: c165cec3-0258-46ec-afe5-a9bf5178b1c5
title: "v3 look: the terminal panel and the changes panel"
column: Ship
order: 0
priority: high
milestone: v3
parent: null
branch: v3-look-the-terminal-panel-and-the-changes
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-31T14:50:00.885Z
updatedAt: 2027-01-01T11:26:18.006Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`, matching the app frame and pane headers of 8ca3c296. With the setting off they look exactly as today.

## Why

The spec check of 8ca3c296 found that no open v3 look card covers these two panels. Without this card they stay in the old look when the rest is done: you open the changes panel and it has the old style beside everything else.

## Screens

- Terminal panel: `src/renderer/panes/terminal-panel.css`, `terminal-panel.ts`
- Changes panel: `src/renderer/drawer/diff-panel.css`, `diff-panel.ts`

## Order

After 8ca3c296 is merged: it sets the shared colours and the header. The v3 look cards run one at a time, so never beside another one.

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- The mockup shows neither panel. Take the parts, tokens and spacing from it, and follow the look 8ca3c296 ships for the frame and headers.
- Behaviour, keys and buttons stay as they are; this card changes the look only.
- Before and after screenshots of both panels in the PR, dark and light, from `scripts/performance/screenshot.mjs`.

## Done when

- Both panels match the new look in the dark and light themes and in a see-through window.
- Switching the look while the app is open changes both panels too.
- With the setting off, nothing changes.
- The before and after screenshots of both panels are in the pull request.

Found in: the first spec check comment on 8ca3c296, point 8.

<!-- comment 2026-12-31T15:22:27.484Z -->

Decided by the person on 2026-12-31: the new look is always on, with no setting, and the old look is dropped (card d9a14654). The parts of this card about `appearance.v3` and about the switch being off no longer hold: build only the new look, with no old drawing beside it and no check that the old one is unchanged. Start this card after d9a14654 is merged.
