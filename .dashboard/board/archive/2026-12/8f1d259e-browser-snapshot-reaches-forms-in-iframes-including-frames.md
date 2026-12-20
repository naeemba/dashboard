---
id: 8f1d259e-8d5c-4aa0-ba0d-44f33dd4e01b
title: Browser snapshot reaches forms in iframes, including frames from another site
column: Done
order: 480
priority: medium
parent: null
branch: browser-snapshot-reaches-forms-in-iframes-i
pullRequest: 566
createdAt: 2026-12-05T22:29:57.607Z
updatedAt: 2026-12-06T14:15:37.257Z
finishedAt: 2026-12-06T14:15:37.257Z
---

Follow-up to #551 (browser forms). #551 found the snapshot already shows shadow DOM and modal dialogs in a throwaway Electron 45 script, but not iframes, so embedded job forms (Greenhouse, Workday on a company's own site) are invisible to snapshot, click, type and upload. Cover same-process and out-of-process frames: attach to each frame target (CDP Target.setAutoAttach with flatten, or webContents.mainFrame.framesInSubtree), give refs that say which frame they live in, and make click/type/upload/eval act in that frame. Also check the real case that started this: main-job-search on 2026-12-06 saw LinkedIn's dialog listed as only 'Dismiss' and walked shadowRoots by hand in eval to click Save; confirm in the project browser (a signed-in LinkedIn tab, ask main-job-search via its main for a page) whether that was an iframe, a closed shadow root, or something #551 now covers. Update the dashboard-browser skill.

<!-- comment 2026-12-06T13:37:38.357Z -->

Frames done on branch (snapshot/click/type/upload/eval --frame across same-process, cross-site and nested cross-site frames; checked end to end in a throwaway Electron 45 against 127.0.0.1/localhost pages). LinkedIn check NOT done: job-search is not open in the app and no main-job-search session runs, so there was no signed-in tab to look at. A hint from the card itself: main-job-search reached Save by walking element.shadowRoot, which only works on open shadow roots, and the tree already shows those (#551). So the 'Dismiss only' snapshot was more likely a pre-#551 build, the 300 cap, or a non-modal overlay than an iframe. Unconfirmed.

<!-- comment 2026-12-06T13:42:16.854Z -->

Pull request #566 opened: Browser snapshot reaches forms in iframes, a frame from another site included https://github.com/naeemba/dashboard/pull/566

<!-- comment 2026-12-06T14:06:48.936Z -->

Review loop: converged, ready to merge. 2 rounds (floor-addressed), 7 fixes landed, 1 CodeQL sanitization finding rejected (no trust boundary). Merged main to clear a one-line import conflict in browser-page.ts; pnpm check passed and CI is green on the head commit. Still open from the card: the LinkedIn check (iframe vs closed shadow root) was never done, because there was no signed-in job-search tab.

<!-- comment 2026-12-06T14:15:37.179Z -->

Pull request #566 merged: Browser snapshot reaches forms in iframes, a frame from another site included https://github.com/naeemba/dashboard/pull/566
