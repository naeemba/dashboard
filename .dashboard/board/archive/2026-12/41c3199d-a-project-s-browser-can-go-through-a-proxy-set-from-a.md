---
id: 41c3199d-6e9c-4a91-b0e7-661d4a0ef483
title: A project's browser can go through a proxy, set from a command
column: Done
order: 519
priority: medium
parent: null
branch: a-project-s-browser-can-go-through-a-proxy
pullRequest: 615
createdAt: 2026-12-07T13:43:55.879Z
updatedAt: 2026-12-09T09:50:22.765Z
finishedAt: 2026-12-09T09:50:22.765Z
---

pragma: "you should use the proxy to reach the production, please set it properly in the dashboard app, it is 127.0.0.1:1055". Main grepped the help and settings for "proxy", found nothing, fell back to `curl -x socks5h://…` and filed feedback; production (403 without the proxy) was never opened in a tab. Note src/shared/browser/proxy.ts and proxyConfig already exist: find what they cover first (a global setting with no command, or nothing for a project).

Wanted: a per-project browser proxy (SOCKS or HTTP), set and cleared from a dashboard command and the settings file, applied to that project's browser session without a restart, shown by `browser tabs` or the settings; a failed proxy is said as one. Docs and help.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-08T11:00:15.936Z -->

Narrowed: browser.proxy already exists (shared/browser/proxy.ts, browser-decision-11): a listed host goes through the proxy in every project's browser, applied live. What's missing is only that a main can't find or set it: a 'browser proxy' verb (show, set <server> <host>..., clear) plus the browser_proxy tool, and a line in browser --help. No per-project proxy unless the user asks for one.

<!-- comment 2026-12-09T09:25:21.222Z -->

Pull request #615 opened: Show, set and clear the browser's proxy from the command https://github.com/naeemba/dashboard/pull/615

<!-- comment 2026-12-09T09:49:41.523Z -->

Review loop converged in 2 rounds, CI green on 440d6a40, ready to merge. Round 1: a session now asks before it sets or clears the proxy (browser_proxy tool asked, ask rules for browser proxy set/clear on workers), plus comments rewrapped. Round 2: the README's list of asked tools names browser_proxy and workers. Open, not blocking: the worker ask rules match text under an allowed 'browser *', so an odd quoting like browser 'proxy' set gets past the prompt; to close it, list browser verbs one by one or refuse writes when DASHBOARD_PANE is set.

<!-- comment 2026-12-09T09:50:22.686Z -->

Pull request #615 merged: Show, set and clear the browser's proxy from the command https://github.com/naeemba/dashboard/pull/615
