---
id: e0ccd28f-a723-4695-b094-38aa827e74aa
title: "[Feature] The message limit between two sessions is a setting"
column: Done
order: 879
priority: medium
milestone: v3
parent: null
branch: feature-the-message-limit-between-two-sessi
pullRequest: 900
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2027-01-01T14:47:53.491Z
updatedAt: 2027-01-01T16:33:37.352Z
finishedAt: 2027-01-01T16:33:24.057Z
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

<!-- comment 2027-01-01T14:50:50.514Z -->

Spec check: read the card against the code; nothing changed, no test run.

For the person:
1. "As today, an agent changes the app's settings only after the app asks" is only partly so. The app asks for its own commands that write settings (command-decision-17), and a sandboxed agent cannot see the file. But a Claude main or worker can edit ~/.config/dashboard/settings.json directly: the app has no ask rule for that file (appCommandPermissions in src/main/workers/dispatch.ts), and the worker guard covers only ~/.claude and what it links to. In auto mode Claude's own classifier decides. If it stays: a stopped main writes 0 in the file, the app takes it at once, and two sessions talk all night with nobody asked.

For the builder:
2. The help cannot always read the number. A sandboxed agent's command runs inside the sandbox, which hides settings.json, and readSettings then answers the defaults. With 25 set, its help would say 10. Get the number from the app, or name no number as the set one there. A number handed over at the session's start goes stale when the setting changes.
3. Refusal and notice print the count sent, not the limit. One session sends 30, the other answers once: the next is refused "after 31 messages" with a limit of 10. Name the limit itself too.
4. "The refusal or the notice says where the setting is": put it in the notice. The refusal is read by the agent that was just stopped.
5. workers.totalCap is the wrong number to copy for values: it refuses 0 and reads empty as no cap. Here 0 is off. main.idleCompactionTokens takes 0, and the job-setting rows read empty as the default. Take whole numbers from 0; anything else in the file is the default. At 0 the help needs a sentence of its own.
6. The card's list of files lacks src/renderer/settings/settings-sections.ts (where the row is listed), and app-mail.ts and core.ts (which must pass the live value, not one read at launch).

<!-- comment 2027-01-01T15:28:29.444Z -->

Spec check, follow-up. The person asked what other settings do when an agent changes them. Read in the code and docs; nothing changed, no test run.

- App commands that write settings are never pre-approved: `budget --cap`/`--pace` and `workers` are left off the allow list, and `browser proxy set`/`clear` are explicit ask rules (command-decision-17, appCommandPermissions in src/main/workers/dispatch.ts). A worker is refused where main would be asked. Commands only left off the list go by Claude's permission mode, so auto mode may decide without asking the person.
- Direct edits of ~/.config/dashboard/settings.json by a Claude main or worker: no app rule, for any setting. Claude's permission mode decides.
- Sandboxed agents cannot see the file.

So option (b), no new command for the limit and no new rule for the file, matches the other settings. The person has not chosen yet; asked again through the card. Points 2 to 6 of the first comment still stand for the builder.

<!-- comment 2027-01-01T15:35:40.222Z -->

The person decided (b), 2027-01-01: the message limit goes the same way as every other setting. Add no command that sets it, and no new rule for direct edits of settings.json in this card. Read the "An agent cannot use it as a way round" line that way. That gap covers every setting and would be a card of its own; none has been made. Name the setting in the status bar notice, not in the refusal the stopped agent reads. Points 2 to 6 of the first comment are for the builder.

<!-- comment 2027-01-01T15:35:44.378Z -->

Ship passed: The spec is ready to build. The person decided the limit is treated like every other setting: no command sets it, and direct edits of settings.json stay as they are. The builder should follow points 2 to 6 of the first comment.

<!-- comment 2027-01-01T15:52:52.750Z -->

Built and opened as https://github.com/naeemba/dashboard/pull/900 (commit edefe342b).

- Setting messages.exchangeLimit: default 10, 0 is off, read at each message, so no restart. Settings screen row 'Messages between two sessions' under Workers and jobs; empty puts the default back.
- The refusal and the notice name the limit set; only the notice says where the setting is. 'message --help' names it too; in the sandbox, which hides settings.json, the command asks the running app.
- As decided: no command sets it, no new rule for direct edits of settings.json.
- docs/messages (messages-decision-4), docs/settings, docs/command, README and the schema are updated.

Seen: pnpm check passes on the commit. With the limit forced back to 10 two new tests fail. The built help said 'At 25 messages' with 25 in the file.
Not tested: the help from inside a sandbox end to end (only the app's answer and the rights check have tests). Screenshots are of the default theme only, not Catppuccin Mocha.
For the reviewer: messageRights in src/main/line/agent-rights.ts now lets the bare message request through; it only answers the help.
Found on the way, no card made: scripts/performance/screenshot.mjs cannot press Ctrl+, (patched for the pictures, then restored).

<!-- comment 2027-01-01T15:52:57.948Z -->

Doing passed: The message limit is the setting messages.exchangeLimit (default 10, 0 off, applies at once), in pull request #900; pnpm check passes. Not tested end to end: the message help from inside a sandbox.

<!-- comment 2027-01-01T15:53:05.675Z -->

Pull request #900 opened: [Feature] Make the message limit between two sessions a setting https://github.com/naeemba/dashboard/pull/900

<!-- comment 2027-01-01T16:14:44.329Z -->

Review loop on https://github.com/naeemba/dashboard/pull/900, now at a0592cd12, ready for review and not merged. All CI checks pass there, windows and clean-machine included; no conflict with main.

Fixed (1 must fix, 3 suggestions):
- Must fix: the tests still passed when the set number was ignored. New cases in app-mail.test.ts, message-program.test.ts and settings-rows.test.ts; each of the four breaking changes, put back one at a time, now fails a test (eed6d16e6).
- The status bar notice is shorter and gives the count sent beside the limit: "main-api and main-web stopped after 31 messages (limit 10): write to either, or change the limit in Settings, Workers and jobs" (51b77f54e).
- `dashboard message --help` starts with "dashboard message" again (f62392a4d).
- parseMessageCommand is now parseMessageSend (a0592cd12).

Turned down by the review, never posted:
- Leaving the number out of the help in the sandbox, to save asking the app: the card asks the help to name the set number.
- The count sent in the refusal too: the stopped agent can do nothing with it.

No cards made.

For the person: approve that a sandboxed agent may send the app the bare `message` request (src/main/line/agent-rights.ts). It only returns the help text.
Not tried in the running app: the notice in a narrow window, and the help from inside a real sandbox.

<!-- comment 2027-01-01T16:14:48.706Z -->

Review passed: Pull request #900 is ready to merge at a0592cd12: all 4 review comments are fixed and all checks pass. Before merging, the person has to approve that a sandboxed agent may send the app the bare message request, which only returns the help text.

<!-- comment 2027-01-01T16:33:37.352Z -->

Pull request #900 merged: [Feature] Make the message limit between two sessions a setting https://github.com/naeemba/dashboard/pull/900
