---
id: e0ccd28f-a723-4695-b094-38aa827e74aa
title: "[Feature] The message limit between two sessions is a setting"
column: Ship
order: 1
priority: medium
milestone: v3
parent: null
branch: feature-the-message-limit-between-two-sessi
assignee: Naeem Baghi
agent: terminal 6
createdAt: 2027-01-01T14:47:53.491Z
updatedAt: 2027-01-01T14:49:23.691Z
---

**Who wants it, and why:** the person, decided 2027-01-01. A project's main could not send its answer to another project's main in the middle of real work, and there was no way to raise the limit.

**Today:** `EXCHANGE_LIMIT = 10` is fixed in `src/main/messages/exchange.ts` (messages-decision-4). When two sessions have sent each other 10 messages, with no word from the person and no finished task in between, the next is refused.

**Done when:**

- A row in the settings screen and a key in the settings file hold the number.
- The default is 10. 0 turns the limit off: two sessions are never stopped.
- A changed value applies at once, with no restart.
- The refusal, the status bar notice and the `message` command's help name the number that is set, not a fixed ten. The refusal or the notice says where the setting is.
- An agent cannot use it as a way round: as today, an agent changes the app's settings only after the app asks the person.
- `docs/messages` (messages-decision-4 too), `docs/settings` and the settings schema are updated.

**Not included:** a limit per project; any change to what starts the count again.

**Where:** `src/main/messages/exchange.ts` (the limit, the refusal, the notice), `src/main/messages/message-cli.ts` (the help says "After ten messages"), `src/shared/settings/settings.ts`, `src/main/settings/settings-schema.ts`, `src/renderer/settings/settings-rows.ts`. `workers.totalCap` is a number setting to follow.
