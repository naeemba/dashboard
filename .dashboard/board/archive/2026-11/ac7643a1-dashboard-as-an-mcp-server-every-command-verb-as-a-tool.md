---
id: ac7643a1-1bf9-42fa-82e7-b76d3d99aa2f
title: "Dashboard as an MCP server: every command verb as a tool"
column: Done
order: 16.502487562189053
priority: high
parent: null
branch: dashboard-as-an-mcp-server-every-command-ve
pullRequest: 346
createdAt: 2026-11-23T12:29:32.301Z
updatedAt: 2026-11-23T13:16:57.304Z
finishedAt: 2026-11-23T13:16:57.304Z
---

User decision 2026-11-23: Claude should use all of Dashboard through MCP tools, not only the browser. Today agents learn the dashboard command from prompt lines and --help; in the 3 days after v2.53.0 no agent used dashboard browser (0 calls), while other projects' workers kept using Claude in Chrome.
Build: the app serves one MCP server whose tools are the existing command verbs: board (list, show, add, move, ship, review, set, comment), pane (claim, run, send, list, report, release, finish), project (list, find, add, set, open, close, focus), pr land, budget, browser (open, tabs, claim, release, go, back, forward, reload, resize, reset, read, screenshot, snapshot, click, type, press, console, network), --version. Each tool is a new door that calls the same command handlers/actions (actions-rule-1; no second copy of any rule; refusals come back as tool errors with the same text, errors-rule-1). Typed parameters instead of strings. browser screenshot returns the image in the tool result, not only a path. Long-running ones (pr land) run as background-friendly tools or say to use the command.
Who gets it: every Claude screen and worker the app starts (as chat-chrome.ts adds --chrome), knowing its pane the way the command does; consider exposing it to sessions outside the app too, only if pane identity can be had. Keep tool descriptions short (the tool list costs context every session; Claude Code defers MCP tools behind tool search, check that it does here). Keep the command too: scripts and the app's own skills use it; the usage and the tools come from one table so they cannot drift. Docs: a docs/mcp (or docs/command) section, decisions on transport (stdio through the command vs HTTP on the app socket) and identity. Prompts: main's prompt and /work-card point at the tools.

<!-- comment 2026-11-23T12:48:20.884Z -->

Pull request #346 opened: Dashboard as an MCP server: every command verb as a tool https://github.com/naeemba/dashboard/pull/346

<!-- comment 2026-11-23T13:15:59.979Z -->

Review loop on PR #346: converged, ready to merge. 1 round (floor-addressed): 3 low findings posted and fixed in 1ce51f25, 6f4f4b9e, 15fc7e1e (command lists in main's prompt/mcp help/decisions corrected for pr land and budget --cap; test for a refused image tool; per-verb flag check in mcp-tools.test.ts). Final check accepted all 3. No conflicts, nothing waiting on a person. CI: 5/5 passed on head 15fc7e1e.

<!-- comment 2026-11-23T13:16:57.273Z -->

Pull request #346 merged: Dashboard as an MCP server: every command verb as a tool https://github.com/naeemba/dashboard/pull/346
