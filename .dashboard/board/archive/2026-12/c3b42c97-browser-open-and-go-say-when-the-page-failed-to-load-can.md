---
id: c3b42c97-053f-4135-9294-c3d3211b735d
title: browser open and go say when the page failed to load, can answer with the read, and take the tab as they print it
column: Done
order: 508
priority: medium
parent: null
branch: browser-open-and-go-say-when-the-page-faile
pullRequest: 604
createdAt: 2026-12-07T13:43:41.678Z
updatedAt: 2026-12-08T12:00:11.175Z
finishedAt: 2026-12-08T12:00:11.175Z
---

- A worker opened a tab on a dev server in the same message that started it: "opened tab 9", then `wait-for header` burned 90 s on a failed load; a go to the same address fixed it.
- job-search: every open or go is followed by a separate read (13 pairs); once the read was sent beside the open with a guessed id ("there is no tab 26").
- `t=$(browser open … | tail -1); browser eval "$t" …` → "browser eval needs a tab id": "opened tab 8" is not accepted where a tab is expected (4 refusals in one loop).
- LinkedIn messaging read 19 tokens about a second after go.

Wanted: open and go answer a failed load as one ("tab 9 failed to load http://localhost:20100/: connection refused") and a wait-for or until timeout says what the tab is showing; open and go take the read flags (--read, --max-tokens, --find) and answer with the page text, waiting for the load; "opened tab 8" and "tab 8" are read as tab 8, or the refusal echoes what it was given. MCP tools the same.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-08T11:40:11.361Z -->

Pull request #604 opened: browser open and go say a failed load, read the page on asking, and take the tab as they print it https://github.com/naeemba/dashboard/pull/604

<!-- comment 2026-12-08T11:58:40.698Z -->

Review loop converged, ready to merge: 2 rounds, 6 findings addressed, 0 rejected (c75faf27, 1f1f6e0b, 54d1c5bb). Fixes: waits no longer run twice on a page that never stops loading, step clears a stale landing, doc and skill line fixes, and tests for the landing decisions and failed-load timeout. Nothing open, no conflicts, CI green on the head commit.

<!-- comment 2026-12-08T12:00:11.098Z -->

Pull request #604 merged: browser open and go say a failed load, read the page on asking, and take the tab as they print it https://github.com/naeemba/dashboard/pull/604
