---
id: a6f82c29-ea3f-4123-aa40-2c9e829f4d15
title: Redesign the manager page
column: Todo
order: 2
priority: medium
parent: null
createdAt: 2026-12-21T11:41:49.660Z
updatedAt: 2026-12-21T11:41:49.661Z
---

The manager page (src/renderer/manager/manager-view.ts, manager-page.ts, section-strip.ts, src/shared/manager/; docs/manager/README.md) stacks: the market cards, an overview of figures, "Nothing needs you" / needs list, the projects list with every pane and worktree row, the activity list, and the build version; its other sections (command, log, queues, feedback, browser, notes) sit behind the section strip.

Asked for by the user 2026-12-21 as a redesign of the whole page; the specifics of what they want are NOT written yet: get them from the user before shipping and add them here.

Starting points to put to the user:
- What the page is for first: what needs me now (questions, stalled workers, PRs to land, budget), then each project's state at a glance (workers running/done, card counts by column, open PRs and CI).
- Projects as cards or a compact table rather than a long list of pane rows; a project's panes and worktrees on demand.
- Queues, jobs and budget as one live panel instead of separate sections.
- Keep keyboard first (conventions-rule-1), a mouse gesture making the board active first, help blurbs updated (keys-rule-2), decisions in modules with tests (workflow-rule-2), screenshots via scripts/performance/screenshot.mjs.

Docs: docs/manager/README.md.
