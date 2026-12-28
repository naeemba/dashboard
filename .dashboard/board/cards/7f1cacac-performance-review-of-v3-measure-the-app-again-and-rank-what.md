---
id: 7f1cacac-5539-4aec-a971-a4ba3e157d43
title: "Performance review of v3: measure the app again and rank what is slow or heavy"
column: Backlog
order: 106
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-28T16:32:35.467Z
updatedAt: 2026-12-28T16:32:35.467Z
---

Asked for by the person, 2026-12-28. Not to be started until they say so. Best run after 3e3dadd0 (main on the left), which rebuilds the project screen, and before the beta.

Why: the only full review was on 2026-11-02, on v2.41.1 (docs/performance/history.md, 'first profile'). Since then only single slow spots were fixed. The agent runner, the sandbox, manager pages with charts and the welcome screen came later.

What to do, with scripts/performance as docs/performance/README.md says, never on the installed app:
- Measure startup, memory, CPU when idle, typing delay, and switching projects and screens.
- Compare each with the numbers of 2026-11-02 and the fixes after it.
- Measure what is new: several agents working at once, an agent on the runner in its sandbox, a manager page with charts, a board of this repository's size.
- If possible, what the first one left out: the packaged app, macOS, a slower computer. Say which were not measured.

Result: a new section in docs/performance/history.md, ranked by what a person notices. Each finding has its number, where in the code it is, and a fix sized small, medium or large. No fixes in this card: the person picks which findings become cards.
