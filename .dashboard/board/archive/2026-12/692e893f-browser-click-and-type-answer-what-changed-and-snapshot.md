---
id: 692e893f-e2dd-48b0-9b74-2e7359ae286c
title: browser click and type answer what changed, and snapshot takes a region
column: Done
order: 482
priority: medium
parent: null
branch: browser-click-and-type-answer-what-changed
pullRequest: 569
createdAt: 2026-12-06T13:39:47.182Z
updatedAt: 2026-12-06T14:56:49.472Z
finishedAt: 2026-12-06T14:56:49.472Z
---

User goal (2026-12-06): faster, fewer tokens for browser work. Retro: filling 7 Experience entries took ~155 calls, 48 clicks and 47 snapshots, a full accessibility tree after every click. (1) click, type and press answer a short change summary after the page settles: navigation (new url/title), a dialog or overlay that opened or closed (its name and its controls with refs), fields whose value or invalid state changed, and new or removed controls near the target, capped to a few lines; refs from it stay valid like a snapshot's. So the next action rarely needs a whole snapshot. (2) snapshot --selector <css> (or --near <ref>) snapshots only that subtree, so a form section or dialog costs its own size. Keep refs one numbering per tab so mixing regional and full snapshots works. Decision modules with tests; update the dashboard-browser skill (act, read the summary, snapshot only when lost).

<!-- comment 2026-12-06T13:47:11.457Z -->

Overlaps #566 (card 8f1d259e, iframe snapshot, in Review). This card has to change the same files: src/main/browser/page-snapshot.ts and browser-page.ts (snapshot of a subtree, one ref numbering per tab, a change summary after click/type/press), src/main/actions/browser/page.ts (browserClick/Type/Press answer the summary), src/main/browser/browser-cli.ts and src/main/command/mcp-tools.ts (snapshot --selector/--near), src/main/skills/dashboard-browser-skill.ts, docs/browser/*. #566 reworks how snapshot walks frames and numbers refs, which the region snapshot and the summary build on. Holding until main says go on or #566 merges.

<!-- comment 2026-12-06T14:29:36.033Z -->

Pull request #569 opened: browser: click, type and press answer what changed; snapshot takes --selector or --near https://github.com/naeemba/dashboard/pull/569

<!-- comment 2026-12-06T14:55:34.570Z -->

Review loop converged in 3 rounds, ready to merge. It fixed 8 findings and rejected none (commits 1beec188, e72ca6cf, a5e5e39b): a field that only took focus no longer counts as a change; an act whose look afterwards fails still answers as done; frame names are kept per tab; a refused region snapshot leaves the tab's refs and frames alone; docs and tool descriptions updated. The README file list conflicted with main; I merged main in (663cf11d) and kept both lines. CI is green on the head commit. Nothing left open.

<!-- comment 2026-12-06T14:56:49.441Z -->

Pull request #569 merged: browser: click, type and press answer what changed; snapshot takes --selector or --near https://github.com/naeemba/dashboard/pull/569
