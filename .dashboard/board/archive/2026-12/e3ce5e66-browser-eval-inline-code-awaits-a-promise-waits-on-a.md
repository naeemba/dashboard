---
id: e3ce5e66-8e32-46e3-b591-fd69fbb83592
title: "Browser eval: inline code, awaits a Promise, waits on a condition; read loads lazy content; clipboard writes work"
column: Done
order: 16.776119402985074
priority: high
parent: null
branch: browser-eval-inline-code-awaits-a-promise-w
pullRequest: 553
createdAt: 2026-12-05T21:49:17.023Z
updatedAt: 2026-12-06T11:25:34.824Z
finishedAt: 2026-12-06T11:25:34.824Z
---

Retro 2026-12-06 + bug report from main-job-search. (1) eval awaits a returned thenable with a timeout: '(async()=>{await new Promise(r=>setTimeout(r,500)); return "x"})()' answers {} today. (2) eval takes inline code too (57 of 106 evals needed a separate heredoc to write /tmp/*.js first); the file stays for long scripts. (3) eval --until <expression> --timeout polls in the page (agents polled with repeated evals and screenshots; only --wait-for <css> exists). (4) output inline vs saved-to-file is not predictable for a script: add --out <file> to always write there. (5) read scrolls to load lazy content, or warns when the text is suspiciously short (LinkedIn profile read ~299 tokens, agent then advised adding a Projects section that existed). (6) A page's copy to clipboard (LinkedIn 'Copy link to post') never reaches the system clipboard (wl-paste keeps the old value; neither navigator.clipboard.writeText nor execCommand('copy') were seen called) — find why in the embedded browser (permission handler for clipboard-sanitized-write/clipboard-read? focus?) and make it work as in Chrome. (7) dashboard-browser skill: screenshot only to check layout or capture a failure (48 screenshots in one session, many confirming text a snapshot had), and give one ToolSearch line loading every browser_ tool (a main loaded them one at a time, 10 calls).

<!-- comment 2026-12-05T23:09:05.444Z -->

Shares src/main/command/mcp-tools.ts with f1faa553 (Refusal and output wording, branch refusal-and-output-wording-idle-pane-holdin). Its hunks there are the ToolParameter comment and the board show / feedback link / feedback handled tools; this card changes only the browser eval and browser read tools (around line 138). No other file in common.

<!-- comment 2026-12-05T23:20:19.994Z -->

Pull request #553 opened: Browser eval: inline code, awaited promises, --until, --timeout, --out; read scrolls lazy content https://github.com/naeemba/dashboard/pull/553

<!-- comment 2026-12-05T23:35:00.026Z -->

Review loop converged in 2 rounds, CI green on 473ff181: ready to merge. Design change: read scrolls for lazy content only with --scroll; scrolling on every read loaded about 20 screens of an endless feed and added about 4 s. One bot thread is still open and was rejected: a CodeQL sanitization alert on the JSON.stringify'd --wait-for selector.

<!-- comment 2026-12-06T11:25:34.794Z -->

Pull request #553 merged: Browser eval: inline code, awaited promises, --until, --timeout, --out; read scrolls lazy content https://github.com/naeemba/dashboard/pull/553
