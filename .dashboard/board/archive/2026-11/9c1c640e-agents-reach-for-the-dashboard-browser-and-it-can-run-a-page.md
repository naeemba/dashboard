---
id: 9c1c640e-312a-49b0-835d-522c206b2565
title: Agents reach for the Dashboard browser, and it can run a page script
column: Done
order: 16.52238805970149
priority: high
parent: null
branch: agents-reach-for-the-dashboard-browser-and
pullRequest: 356
createdAt: 2026-11-24T10:58:19.151Z
updatedAt: 2026-11-24T12:19:36.386Z
finishedAt: 2026-11-24T12:19:36.386Z
---

Retro 2026-11-24: 0 mcp__dashboard__browser_* calls against 140+ Playwright / Claude in Chrome calls (1 KB javascript_tool cap, 'outside allowed roots', extension disconnects, 1.6 MB of zoom screenshots on LinkedIn). Main's own brief sent the job-search worker to Chrome. (1) The MCP server instruction (src/main/command/mcp-tools.ts) says when to choose the Dashboard browser: a page to read or check, signed-in per project, no 1 KB cap. Main's prompt (src/main/workers/dispatch.ts) and the work-card skill name it for any page or frontend check; the review prompt (src/main/ship/review.ts) for a layout check on the running app. (2) A 'browser eval <tab> <script file>' verb (and MCP tool) through an action, Runtime.evaluate already used in browser-page.ts, its result written to a file and a short line printed; plus a --wait-for <selector> option so page scripts stop sleeping. Docs in docs/browser/.

<!-- comment 2026-11-24T11:55:36.412Z -->

Pull request #356 opened: Agents reach for the Dashboard browser, and it can run a page script https://github.com/naeemba/dashboard/pull/356

<!-- comment 2026-11-24T12:18:32.728Z -->

PR #356 review loop converged, ready to merge. 3 rounds, 9 findings fixed, 0 rejected (commits 74dabf68, 01040db5: eval stops a script past the protocol's wait, saves NaN/BigInt as text and null as JSON, spends a stray termination on a throwaway script; PageTimeout moved beside send; docs updated). No conflicts. CI on head 01040db5: 5/5 passed.

<!-- comment 2026-11-24T12:19:36.357Z -->

Pull request #356 merged: Agents reach for the Dashboard browser, and it can run a page script https://github.com/naeemba/dashboard/pull/356
