---
id: d15ecf98-c1c5-4246-b9c3-e4abc142a935
title: Typing in main's Claude screen loses focus for a moment and the app lags while another project's worker runs
column: Doing
order: 0
priority: high
parent: null
branch: typing-in-main-s-claude-screen-loses-focus
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-22T21:58:18.098Z
updatedAt: 2026-12-22T22:00:19.551Z
---

User, 2026-12-23, on v2.84.0: while typing in the dashboard project's main Claude screen, the input loses focus now and then and gets it back a moment later; the app feels laggier than before. This project had no worker running at the time; another project's worker was (tech-news-channel 1:1, a long research turn). Not tried in workers' screens.

So the suspect is something that reacts to another project's pane state on every page: roster/status changes redrawing the title row's needs notice (#697/#699), the status line (renderStatus), the drawer's followRoster/5 s refresh, the manager's rows, or the main pane's summary view (#707/#718/#723) redrawing on an event that is not its own.

Want:
1. Reproduce: one project's main focused with text being typed, another project's pane changing state; find what takes the focus (a focus()/blur, an element replaced under the caret, a re-attached node) and what costs the time (profile it).
2. Fix at the shared root, so no redraw for another project moves focus or rebuilds what is on screen.
3. A test for the decision that tells which page an event redraws, where there is one.

<!-- comment 2026-12-22T22:00:07.096Z -->

User, 2026-12-23: "first start testing and finding out, then make sure, then fix the issues." Order of work: (1) reproduce both the focus loss and the lag and find their causes with evidence (a trace of which element took focus and why, a profile of where the time goes); (2) confirm each cause by making it happen on purpose and by showing that removing it stops the symptom; record both on this card with board comment; (3) only then fix. If what you find differs from the suspects in the description, follow the evidence.
