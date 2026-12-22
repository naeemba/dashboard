---
id: b1f91659-fa2b-4929-8bb3-33fc462dd485
title: "Browser forms: snapshot shows required, invalid, section and dialogs; upload catches a file input made on click"
column: Done
order: 16.771144278606965
priority: high
parent: null
branch: browser-forms-snapshot-shows-required-inval
pullRequest: 551
createdAt: 2026-12-05T21:49:09.992Z
updatedAt: 2026-12-05T23:08:21.104Z
finishedAt: 2026-12-05T23:08:21.104Z
---

Retro 2026-12-06, job-search: forms reported ready with required parts empty (3 user corrections). browser_snapshot listed 'e5 button "Add"', 'e6 button "Add"' with no section (Experience) and no required marker. Also: snapshot does not see inside modal dialogs rendered in shadow DOM (LinkedIn: only 'Dismiss' listed; agent walked shadowRoots by hand), nor open overlays like a flatpickr month picker (7 Experience entries took ~155 calls). browser_upload cannot reach a file input created on click (LinkedIn cover photo; agent monkey-patched HTMLInputElement.prototype.click). Change: snapshot marks required/invalid/disabled and gives each control its nearest heading/legend/label; walks open shadow roots and top-layer dialogs/overlays; ends with a 'required fields still empty: ...' line when any. upload on a button ref catches the file chooser it opens (Electron's will-select-file / session file chooser), so no patching. Update the dashboard-browser skill.

<!-- comment 2026-12-05T22:30:19.248Z -->

Pull request #551 opened: Browser forms: snapshot shows sections, required and invalid; upload answers a button's file chooser https://github.com/naeemba/dashboard/pull/551

<!-- comment 2026-12-05T23:07:25.961Z -->

Review loop converged (floor-addressed) after 3 rounds, ready to merge. Fixes: radio groups and placeholder dropdowns counted as still empty, hidden file inputs on their own line (10e46e16); a radio's group taken from its form and name in the DOM, submitsForm and DOM.disable tested (7b304c2a); tests for nameless radios and shadow-root radios (42b53986). Nothing open. CI passed on 42b53986.

<!-- comment 2026-12-05T23:08:21.066Z -->

Pull request #551 merged: Browser forms: snapshot shows sections, required and invalid; upload answers a button's file chooser https://github.com/naeemba/dashboard/pull/551
