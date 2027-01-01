---
id: 882a401b-a1e0-4fd1-b465-1d5652054812
title: "[Bug] The age at the end of a project's row in the manager is cut off"
column: Backlog
order: 159
priority: low
parent: null
createdAt: 2027-01-01T15:12:49.274Z
updatedAt: 2027-01-01T15:12:49.274Z
---

- What happens: the last column of a project's row (`.manager-last-event`, `minmax(0, 11rem)`, 143px) holds "card in Done just now" but not a longer age. "card in Done 1 minute ago" shows as "card in Done 1 minut…" at 1500px wide, so you can't read when the project last did something.
- What should happen: the age is always whole; the event's words give way first.
- How to see it: open the manager's Overview a minute after a card moved.
- Where: src/renderer/manager/manager.css (the `li.manager-project` grid) and `projectCells` in src/renderer/manager/manager-view.ts. It was there before the v3 look.
- Found in: https://github.com/naeemba/dashboard/pull/896
