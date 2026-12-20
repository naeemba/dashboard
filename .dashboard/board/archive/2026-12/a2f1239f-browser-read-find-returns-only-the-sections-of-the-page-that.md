---
id: a2f1239f-6ea8-4b6f-bc51-518822ff5da4
title: browser read --find returns only the sections of the page that match
column: Done
order: 481
priority: medium
parent: null
branch: browser-read-find-returns-only-the-sections
pullRequest: 568
createdAt: 2026-12-06T13:39:39.646Z
updatedAt: 2026-12-06T14:46:35.923Z
finishedAt: 2026-12-06T14:46:35.923Z
---

User ask (2026-12-06): make the browser faster and cheaper in tokens for agents. Today an agent after one fact reads up to 4000 tokens of the page or guesses a --selector. Add 'browser read <tab> --find "<text or /regex/>"' (and the browser_read tool's find): return only the blocks that match, each as its nearest heading plus the matching paragraph/list item/table row, with a line of context, under the usual title/url header and token estimate; say how many matches and that the rest was left out; 'no match for ...' when none. Works with --selector and --scroll. Decision module beside page-reader.ts with a test (readPage already builds the markdown tree). Update the dashboard-browser skill: --find first when after a specific fact.

<!-- comment 2026-12-06T14:04:26.345Z -->

Overlap check: #566 (iframes snapshot, card 8f1d259e) changes files this card will also change: src/main/browser/browser-cli.ts, browser-page.ts, browser-requests.ts, src/main/command/mcp-tools.ts, src/main/skills/dashboard-browser-skill.ts, docs/browser/{README,decisions,history}.md. Different area: #566 adds eval --frame and frame-aware snapshot; it does not touch readPage, page-reader.ts or the read verb's parse/flags line. This card adds a new page-reader-find module and only the read lines of those files, so any conflict should be a line or two in the usage text, mcp-tools and the skill.

<!-- comment 2026-12-06T14:12:36.762Z -->

Pull request #568 opened: browser read --find: print only the blocks of the page that match https://github.com/naeemba/dashboard/pull/568

<!-- comment 2026-12-06T14:45:14.031Z -->

Review loop: floor-addressed after 3 rounds, and the low tail was fixed too. Commits 316c60b5, d6014a36, a02148fb, 55ef7585. Merges cleanly. CI on 55ef7585: checks, windows and Analyze pass. The CodeQL gate fails only on the deliberate /(a+)+$/ in page-find.test.ts:100, the regex the 200 ms timeout test needs. Open: dismiss that alert in GitHub as 'used in tests', then it is ready to merge.

<!-- comment 2026-12-06T14:46:35.852Z -->

Pull request #568 merged: browser read --find: print only the blocks of the page that match https://github.com/naeemba/dashboard/pull/568
