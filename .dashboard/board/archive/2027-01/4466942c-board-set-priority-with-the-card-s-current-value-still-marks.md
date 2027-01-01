---
id: 4466942c-28c9-4fd3-87ca-40707fc922f4
title: board set --priority with the card's current value still marks it as just edited
column: Cancelled
order: 57
priority: low
parent: null
createdAt: 2026-12-23T16:07:39.370Z
updatedAt: 2027-01-01T17:05:13.100Z
finishedAt: 2027-01-01T17:05:13.100Z
---

The worker on 1a7d07a9 (#742) found this. When `board set --priority` gets the value the card already has, it still bumps the card's edited time, so the card reads as just edited when nothing changed. A set that changes nothing should leave the card alone.

<!-- comment 2027-01-01T17:05:05.578Z -->

Cancelled on the person's word, 2027-01-01, after judging every open bug against main. True, but almost nobody meets it, and the app's own priority picker guards against it.
