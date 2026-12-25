---
id: b628ce34-323e-4ae1-ac0c-8eb9515cff20
title: "v3: tell the person when settings behind a replaced settings link change later"
column: Backlog
order: 52
priority: high
milestone: v3
parent: null
createdAt: 2026-12-25T06:46:23.614Z
updatedAt: 2026-12-25T06:46:23.615Z
---

Found in the last review of #767, open as three threads there; the two medium ones are in Known gaps in docs/sandbox/README.md. To be closed before agents run in the sandbox by default.

- Medium: an agent commits `.claude -> .` and the person is told once. If it later writes `settings.json` in the project's top folder, nothing is told. The same for links into git's folder or outside the project.
- Medium: the same when `.claude` becomes a folder with another link inside it.
- Low: when such a link leads to a very large folder, each look pauses all agents: 80 to 350 ms for 33,000 files.

Likely fix, from the worker: each agent's recipe names the settings files it reads inside its folder, and the look follows each one to its end. That closes both medium cases inside the project and the slow look, but not links that lead outside the project.
