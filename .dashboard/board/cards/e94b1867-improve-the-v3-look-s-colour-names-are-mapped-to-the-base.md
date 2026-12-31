---
id: e94b1867-90bb-4c7d-8f2d-a924437731b4
title: "[Improve] The v3 look's colour names are mapped to the base tokens in one place"
column: Backlog
order: 154
priority: low
milestone: v3
parent: null
createdAt: 2026-12-31T15:29:01.942Z
updatedAt: 2026-12-31T15:29:01.943Z
---

- Now: the block that maps `--text-strong`, `--text`, `--muted`, `--line`, `--hover` and `--tint` to the base tokens is written three times, the last from #886. The look cards still open (c165cec3, 949dc491, 0100da78, f45ec24a) may each add one more.
- Better: set it once on the body, and delete the copies.
- Order: after c165cec3, 949dc491, 0100da78 and f45ec24a are all merged. Before that it would recolour the screens that have not moved yet.
- If we leave it: someone changes what one name maps to in one copy, and the other screens keep the old colour.
- Where: `src/renderer/app/dialogs-v3.css`, `src/renderer/chat/chat-v3.css`, `src/renderer/app/frame-v3.css`
- Not the same as card d9a14654, which removes the setting and the old look but not these copies.
- Found in: the review of https://github.com/naeemba/dashboard/pull/886
