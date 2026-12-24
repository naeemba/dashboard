---
id: 282fb07c-bfdf-42d5-ac3d-fa3307e23a7b
title: Fix the docs that disagree with the app or with each other (v3 inventory, part 3, points 23 to 27)
column: Backlog
order: 46
priority: low
milestone: v3
parent: null
createdAt: 2026-12-23T20:22:46.723Z
updatedAt: 2026-12-24T10:16:54.852Z
---

The v3 inventory (card 3f4d878c, #745, `docs/research/v3-what-we-have.md`, part 3, points 23 to 27) found docs that contradict the app or each other. Example: `docs/panes` says a shell outlives an update, and `docs/updates` says the update ends it. Agents read these docs and act on them. For each point, check what the app does, then correct the doc that is wrong. Docs only: if the app is what's wrong, say so on the card instead of changing it.
