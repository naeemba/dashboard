---
id: d5fa4e96-2ac8-4309-8f24-892f9cfbd1b4
title: "[Improve] The waiting tab's dot no longer restyles on every frame"
column: Backlog
order: 155
priority: low
parent: null
createdAt: 2026-12-31T16:20:57.002Z
updatedAt: 2027-01-01T13:15:17.943Z
---

- Now: while a project waits on you, its tab's red dot fades with an endless eased CSS animation (`waiting-pulse`, 1.2 s). It is the same kind of animation that made every mouse-move frame restyle the working spinners before pull request 887. Not measured for the dot: that it costs the same is inferred.
- Better: measure it first (demo app, one waiting tab, 20 s with the mouse moving, animation on against off). If it restyles on most frames, make it fade in steps, as `src/renderer/chat/spinner-steps.ts` does for the spinners. That function does not reach the dot as it is: the dot is a `::before`, and `getAnimations()` without `{ subtree: true }` leaves pseudo-elements out. If the cost is nothing, close the card with the numbers.
- If we leave it: probably some extra style work, so battery and heat, for as long as a project waits on you. For scale, six spinners cost about 300 ms of style time in 20 s of mouse moving; one dot should be less.
- Where: `src/renderer/app/chrome.css:176` and `:190`
- Found in: https://github.com/naeemba/dashboard/pull/887

<!-- comment 2027-01-01T13:15:17.942Z -->

On hold, decided by the person on 2027-01-01: the dot keeps its smooth movement. The spinner's version of this change looked choppy for a saving nobody notices. Do not start it without asking.
