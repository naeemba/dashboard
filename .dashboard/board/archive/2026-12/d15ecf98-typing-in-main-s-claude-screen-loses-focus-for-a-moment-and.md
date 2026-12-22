---
id: d15ecf98-c1c5-4246-b9c3-e4abc142a935
title: Typing in main's Claude screen loses focus for a moment and the app lags while another project's worker runs
column: Done
order: 729
priority: high
parent: null
branch: typing-in-main-s-claude-screen-loses-focus
pullRequest: 725
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-22T21:58:18.098Z
updatedAt: 2026-12-22T22:37:28.078Z
finishedAt: 2026-12-22T22:37:28.078Z
---

User, 2026-12-23, on v2.84.0: while typing in the dashboard project's main Claude screen, the input loses focus now and then and gets it back a moment later; the app feels laggier than before. This project had no worker running at the time; another project's worker was (tech-news-channel 1:1, a long research turn). Not tried in workers' screens.

So the suspect is something that reacts to another project's pane state on every page: roster/status changes redrawing the title row's needs notice (#697/#699), the status line (renderStatus), the drawer's followRoster/5 s refresh, the manager's rows, or the main pane's summary view (#707/#718/#723) redrawing on an event that is not its own.

Want:
1. Reproduce: one project's main focused with text being typed, another project's pane changing state; find what takes the focus (a focus()/blur, an element replaced under the caret, a re-attached node) and what costs the time (profile it).
2. Fix at the shared root, so no redraw for another project moves focus or rebuilds what is on screen.
3. A test for the decision that tells which page an event redraws, where there is one.

<!-- comment 2026-12-22T22:00:07.096Z -->

User, 2026-12-23: "first start testing and finding out, then make sure, then fix the issues." Order of work: (1) reproduce both the focus loss and the lag and find their causes with evidence (a trace of which element took focus and why, a profile of where the time goes); (2) confirm each cause by making it happen on purpose and by showing that removing it stops the symptom; record both on this card with board comment; (3) only then fix. If what you find differs from the suspects in the description, follow the evidence.

<!-- comment 2026-12-22T22:13:12.234Z -->

Reproduced on a demo instance (scripts/performance, weston headless with --fake-seat so the window is really focused; without it nothing reproduces). Alpha's main Claude screen focused, typing; beta has a worker.

Focus loss: cause is the project browser, not a redraw. Every agent `browser open` (and a `click` that navigates) in beta's tab makes Chromium hand that tab the keyboard. Main trace: `blur main webContents → focus tab 2 → focus() main (giveKeyboardBack, setImmediate in browser-views.ts) → focus main`, 2 ms apart. Renderer trace at the same moments: `focusout textarea.chat-prompt page=1 → window-blur → window-focus → focusin chat-prompt`, 2-5 ms gap, 4 times in 14 s of the open/snapshot/screenshot/read/click/close loop. `go` alone, marks, workers:change, pty:exit and streaming into other screens moved focus 0 times. No DOM op detached or refocused the prompt (patched replaceChildren/remove/append/focus/blur all silent). Each blip also runs renderStatus through needs-notice-view's window focus listener. A research worker browsing = the "now and then".

Lag: cause is other projects' Claude screens painting while hidden. Renderer busy while typing in alpha for 20 s: idle 6.4 %, one hidden worker screen in beta streaming text 18.1 %, three hidden screens 36.6 % (script 0.7 → 27 %). Profile: markdown (inlineText, link, lheading, walkTokens), innerHTML, link-finding regexes: chat-view.ts paint()/reveal() run every PAINT_MS and every frame for a screen under a hidden page. The focus blips cost nothing measurable (6.37 vs 6.43 %).

Fix plan: (1) tabs made with webPreferences.focusOnNavigation: false, so no load hands a tab the keyboard; the give-back stays as the net. (2) a hidden Claude screen defers its paint until its log has a box again (the ResizeObserver it already has), in a small module with a test. Same runs after the fix to confirm.

<!-- comment 2026-12-22T22:22:20.222Z -->

Fixed in #725. Both causes were confirmed by removing them, using the same demo runs. Prompt blurs from agent open/click: 4 in 14 s before, 0 after (no focus events in main either). Renderer busy while typing with hidden screens streaming: one screen 18.1 % → 4.9 %, three screens 36.6 % → 5.3 % (idle is 4.5 %). Text streamed while a page was hidden paints in full once you go back to it.

<!-- comment 2026-12-22T22:22:27.886Z -->

Pull request #725 opened: Stop another project's worker from taking the caret and the renderer https://github.com/naeemba/dashboard/pull/725

<!-- comment 2026-12-22T22:35:49.629Z -->

Review loop on #725 converged in 2 rounds, ready to merge. Round 1 fixed two nits: a callback argument shadowing seen() in chat-view.ts (91d67c4b3), and the history.md wording (8e44ad9ac). It rejected one finding as out of scope, since the problem was already there before this PR: folded or scrolled-out worker screens on the visible page still paint. Round 2 re-review left nothing open. CI green on the head commit.

<!-- comment 2026-12-22T22:37:27.908Z -->

Pull request #725 merged: Stop another project's worker from taking the caret and the renderer https://github.com/naeemba/dashboard/pull/725
