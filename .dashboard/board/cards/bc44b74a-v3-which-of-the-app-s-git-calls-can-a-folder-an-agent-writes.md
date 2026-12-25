---
id: bc44b74a-5d06-4278-84e3-82a2baddcf71
title: "v3: which of the app's git calls can a folder an agent writes make fill the memory"
column: Backlog
order: 70
priority: low
milestone: v3
parent: null
createdAt: 2026-12-25T21:04:50.355Z
updatedAt: 2026-12-25T21:04:50.355Z
---

Found with #789: a huge objects/info/alternates made one git call of the app take gigabytes, outside the sandbox. That call has limits now. Look first at which other git calls the app makes in folders an agent can write do the same, and by what. Then the one limit #789 made, at the shared place all of them pass, not one per call. Nothing to do where nothing is found.
