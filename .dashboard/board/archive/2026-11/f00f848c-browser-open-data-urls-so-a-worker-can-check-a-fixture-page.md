---
id: f00f848c-05b5-4812-ae78-46ba502f557e
title: "browser: open data: URLs, so a worker can check a fixture page"
column: Done
order: 302
priority: low
parent: null
branch: browser-open-data-urls-so-a-worker-can-chec
pullRequest: 372
createdAt: 2026-11-25T11:37:16.928Z
updatedAt: 2026-11-25T11:48:18.368Z
finishedAt: 2026-11-25T11:48:18.368Z
---

Retro. A worker checking how browser snapshot lists file inputs ran browser_open 'data:text/html,...' and got 'is not a web address' (src/main/browser/address.ts:28), so it skipped the live check. Let addressUrl accept data: URLs (and file: if equally simple), with a test in address.test.ts, and mention it in the dashboard-browser skill and the browser docs.

<!-- comment 2026-11-25T11:40:20.237Z -->

Pull request #372 opened: browser: open data: URLs, so a worker can check a fixture page https://github.com/naeemba/dashboard/pull/372

<!-- comment 2026-11-25T11:47:04.315Z -->

Review loop on #372: converged, ready to merge. 1 round, 0 findings, no fix commits, no conflict with main. Checks passed on 5b77c88e. Matches the card: addressUrl takes data: typed or sent (frames and popups still refused), test in address.test.ts, skill and browser docs updated. file: left refused on purpose (the card said only if equally simple).

<!-- comment 2026-11-25T11:48:18.339Z -->

Pull request #372 merged: browser: open data: URLs, so a worker can check a fixture page https://github.com/naeemba/dashboard/pull/372
