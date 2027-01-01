---
id: 639980e7-1c84-4055-bc92-5c89846db390
title: "Two more file id comparisons read rounded numbers on Windows: the rebuilt restart and readTextInside"
column: Cancelled
order: 56
priority: low
parent: null
createdAt: 2026-12-26T15:25:23.153Z
updatedAt: 2027-01-01T17:04:55.645Z
finishedAt: 2027-01-01T17:04:55.645Z
---

Same cause as 3980771b: stat without { bigint: true } rounds ids past 2^53, so two files can look like one. Found by reading, not seen failing.

- src/main/actions/update/update-actions.ts `inode`: after a rebuild, `dashboard app restart` could answer "no new build is installed" though one is.
- src/main/sandbox/ordinary-file.ts `readTextInside`: the check that the opened file is still the one standing there could pass for a different file.

Done when: both compare ids read with { bigint: true }, each with a test.

<!-- comment 2027-01-01T17:04:48.791Z -->

Cancelled on the person's word, 2027-01-01, after judging every open bug against main. Cannot be reached: Windows does not replace an install while its app runs, and it has no sandbox.
