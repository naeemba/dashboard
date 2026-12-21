---
id: ed52798b-6d3d-44f7-a798-90aa183021a5
title: "Manager: z snoozes a need until its state changes or an hour passes"
column: Done
order: 591
priority: medium
parent: null
branch: manager-z-snoozes-a-need-until-its-state-ch
pullRequest: 692
createdAt: 2026-12-21T13:21:07.601Z
updatedAt: 2026-12-21T15:40:44.404Z
finishedAt: 2026-12-21T15:40:20.913Z
---

Card 9 of the manager redesign (research on card a6f82c29; Linear triage snooze, PagerDuty acknowledge). Without it, the new needs (failed checks) nag all day.

Want: `z` on a Needs you row hides it until its state changes (the worker prints, the PR's checks change, the question changes) or an hour passes, whichever first; kept per need key, across a restart. A count "N snoozed" on the list, and a key to show them again. A row in actions.ts and the help dialog (keys-rule-2). The snooze rule (key, expiry, wake on change) in a module with a test (workflow-rule-2). Docs: docs/manager/README.md.

<!-- comment 2026-12-21T15:21:19.907Z -->

Pull request #692 opened: Snooze a Needs you row with Z until it changes or an hour passes https://github.com/naeemba/dashboard/pull/692

<!-- comment 2026-12-21T15:21:41.692Z -->

Pull request #692 opened: Snooze a Needs you row with Z until it changes or an hour passes https://github.com/naeemba/dashboard/pull/692

<!-- comment 2026-12-21T15:39:31.048Z -->

Converged, ready to merge. Review loop ran 2 rounds, ended floor-addressed, final check accepted all fixes. Round 1: snooze key used pane slot, so snoozes broke across a restart; now keyed by project path (8dc05aed0); dropped an unused CSS class (e834033e2). Round 2: snoozeKey builds on needKey, and needKey now uses projectPath instead of slot (38d4104e5); docs reflow (74782de51). CI green on head. Nothing open.

<!-- comment 2026-12-21T15:40:20.867Z -->

Pull request #692 merged: Snooze a Needs you row with Z until it changes or an hour passes https://github.com/naeemba/dashboard/pull/692

<!-- comment 2026-12-21T15:40:44.337Z -->

Pull request #692 merged: Snooze a Needs you row with Z until it changes or an hour passes https://github.com/naeemba/dashboard/pull/692
