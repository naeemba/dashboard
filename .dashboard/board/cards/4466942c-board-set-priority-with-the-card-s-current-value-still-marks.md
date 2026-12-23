---
id: 4466942c-28c9-4fd3-87ca-40707fc922f4
title: board set --priority with the card's current value still marks it as just edited
column: Backlog
order: 37
priority: low
parent: null
createdAt: 2026-12-23T16:07:39.370Z
updatedAt: 2026-12-23T16:07:39.371Z
---

The worker on 1a7d07a9 (#742) found this. When `board set --priority` gets the value the card already has, it still bumps the card's edited time, so the card reads as just edited when nothing changed. A set that changes nothing should leave the card alone.
