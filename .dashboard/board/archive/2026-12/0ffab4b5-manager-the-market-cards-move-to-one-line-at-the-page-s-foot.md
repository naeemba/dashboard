---
id: 0ffab4b5-baa6-455e-b4be-6fa4d7506736
title: "Manager: the market cards move to one line at the page's foot beside the version"
column: Done
order: 584
priority: medium
parent: null
branch: manager-the-market-cards-move-to-one-line-a
pullRequest: 686
createdAt: 2026-12-21T13:20:40.105Z
updatedAt: 2026-12-21T14:18:23.398Z
finishedAt: 2026-12-21T14:17:45.449Z
---

Card 1 of the manager redesign (research on card a6f82c29, concept A; user chose "foot line" 2026-12-21). The four market cards (date + Persian date + weather; BTC, USDT in toman, PAXG gold) take the top ~190 px, 23% of the window, and no key reaches them.

Want: one ambient line at the page's foot beside the build version: date, Persian date, weather, each price with its 24h change. The refresh key unchanged; the longer ranges (1W/1M/1Y) reachable from the line by keyboard (e.g. a row that expands) or dropped if the user never used them (say which in the PR). The freed space goes to the needs list and projects. Keyboard first (conventions-rule-1), help blurb (keys-rule-2), screenshots via scripts/performance/screenshot.mjs. Docs: docs/manager/README.md, docs/markets/README.md.

<!-- comment 2026-12-21T14:02:40.581Z -->

Pull request #686 opened: Move the market cards to one line at the manager page's foot https://github.com/naeemba/dashboard/pull/686

<!-- comment 2026-12-21T14:03:16.854Z -->

Pull request #686 opened: Move the market cards to one line at the manager page's foot https://github.com/naeemba/dashboard/pull/686

<!-- comment 2026-12-21T14:16:56.373Z -->

Review loop converged after 2 rounds, ready to merge. Fixed: a weather failure before the first answer left no mark on the line (dcf401e90); 'card' wording in comments and an error (72c879c3f); a stale startup comment and a leftover 'card' name in a test (fd7afaad6). Nothing rejected, nothing open. CI passed on fd7afaad6.

<!-- comment 2026-12-21T14:17:45.383Z -->

Pull request #686 merged: Move the market cards to one line at the manager page's foot https://github.com/naeemba/dashboard/pull/686

<!-- comment 2026-12-21T14:18:23.332Z -->

Pull request #686 merged: Move the market cards to one line at the manager page's foot https://github.com/naeemba/dashboard/pull/686
