---
id: b3f54c76-6cd3-4182-8b4c-4606953f46bb
title: "[Improve] The manager's Terminal tab has the project's one + button and empty hint"
column: Ship
order: 3
priority: low
milestone: v3
parent: null
branch: improve-the-manager-s-terminal-tab-has-the
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2027-01-01T17:24:53.412Z
updatedAt: 2027-01-01T17:26:25.695Z
---

- Now: the manager's Terminal tab shows three buttons, New Terminal, New Claude and New Agent. With no worker open it has no line that names a + button.
- Better: the same as a project's Terminals view: one + button that opens the list of three, and with no worker open, the line that says so and names the + button.
- If we leave it: the same action looks different on the manager and on a project.
- Where: `newPaneControl` in `src/renderer/app/chrome-bars.ts` answers 'buttons' for the manager, and its test is `chrome-bars.test.ts`. The `no-workers` line is added in `src/renderer/app/page.ts`, for projects only. With 'buttons' gone, its branch and the `.add-pane` styles may have no use left.
- This changes an earlier decision: item 27 of `docs/app/main-on-the-left-spec.md` kept the manager's three buttons, and card 3cc2d13a (#832) built it that way. Update the comments and docs that say so.
- Related: card 3cc2d13a, https://github.com/naeemba/dashboard/pull/832

<!-- comment 2027-01-01T17:26:07.763Z -->

Asked for on 2027-01-01, before alpha 6: this replaces item 27 of the main-on-the-left spec for the manager's three buttons. Everything else on the manager page stays as it is.
