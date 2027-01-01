---
id: 1f4cc3d7-6363-4920-9fb1-be76328744cb
title: "[Improve] The app asks the person before a Claude session edits the app's settings file"
column: Backlog
order: 160
priority: medium
milestone: v3
parent: null
createdAt: 2027-01-01T15:36:37.575Z
updatedAt: 2027-01-01T15:36:37.575Z
---

**Now:** `~/.config/dashboard/settings.json` can be edited directly by a Claude main or worker, and no rule of the app asks the person. Claude's permission mode decides. It holds for every setting. Example: a main stopped by the message limit writes 0 there and goes on all night.

The app's own commands that write settings are kept off its allow list or have an ask rule (command-decision-17), and a sandboxed agent cannot reach the file.

**Better:** an agent changes the app's settings only after the app asks the person, by this way too.

- The app asks the person before a main's Claude session edits that file.
- A worker is refused.

Examples to follow: the `ask` rules in `appCommandPermissions` for main, and the worker guard that refuses changes to `~/.claude`.

**If we leave it:** a session can lift a limit that was set to stop it, and the person is not asked.

**Not included:** the message limit setting itself (e0ccd28f); sandboxed agents.

**Where:** `src/main/workers/dispatch.ts` (`appCommandPermissions`), `src/main/workflow/shared-tooling-guard.ts` (the worker guard, which covers only `~/.claude` and what it links to), `src/main/settings/settings-store.ts` (where the file is).

**Found in:** the spec check of card e0ccd28f-a723-4695-b094-38aa827e74aa. The person chose on 2027-01-01 to leave it out of that card and give it a card of its own.
