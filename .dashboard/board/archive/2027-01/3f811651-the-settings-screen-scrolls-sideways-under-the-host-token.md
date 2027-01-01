---
id: 3f811651-5f4a-4d05-8f34-24d19d213c6e
title: The settings screen scrolls sideways under the host token
column: Cancelled
order: 55
priority: low
parent: null
createdAt: 2026-12-23T15:04:02.680Z
updatedAt: 2027-01-01T17:04:38.671Z
finishedAt: 2027-01-01T17:04:38.671Z
---

The Host section's `Token` row holds a 43-character token in a value column fixed at 200px (`.settings-value`, `src/renderer/app/dialogs.css`), and it does not wrap or cut. In the demo app the list is 671px wide and its content 776px. Give the value `overflow: hidden; text-overflow: ellipsis`, or `overflow-wrap: anywhere`.

Cost: a horizontal scrollbar sits under the whole settings screen, with a white square in its corner.

Issue: https://github.com/naeemba/dashboard/issues/740
Review: https://github.com/naeemba/dashboard/pull/739#discussion_r5034359442

<!-- comment 2027-01-01T17:04:31.724Z -->

Cancelled on the person's word, 2027-01-01, after judging every open bug against main. Already fixed: the value column is at most 280px wide and breaks long words (settings-v3.css).
