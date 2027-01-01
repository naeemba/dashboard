---
id: b1b460cb-6ec3-4dbd-8c1a-6d6be01bf36e
title: "[Bug] Three real failures show on the status bar as plain notices, not errors"
column: Backlog
order: 163
priority: low
parent: null
createdAt: 2027-01-01T16:56:19.238Z
updatedAt: 2027-01-01T17:14:04.296Z
---

- What happens: three real failures go to the status bar as a notice, not an error. They are logged as info, go away after about 8 seconds instead of 20, and raise no desktop banner. Once #903 is merged they also have the muted dot, the same as "Zoom 100%".
  1. Connecting to a host fails (the call throws): the catch calls ports.showNotice('host', failureText(error)).
  2. Withdrawing a queued worker in the workers popup fails (the call throws): "<id> not withdrawn: <reason>" goes through popup.onNotice.
  3. The host refuses a reconnect (bad token or version): the reason goes out through ports.status, which onHostReport always shows with showNotice, the same as "Reconnecting to …".
- What should happen: each goes through the error path (showError / onError). Refusals and progress lines stay notices. For 1, the flow's ports have no showError yet. For 2, popup.onError is already there, and withdraw() in src/renderer/manager/queues-view.ts already uses onError for the same failure. For 3, main already logs it as an error itself, so avoid a second log line.
- How to see it: for 1, connect to an address where nothing listens.
- Where: src/renderer/remote-host/connect-flow.ts:72; src/renderer/chat/chat-workers-view.ts:179; src/main/remote-host/remote-client.ts:122 and src/renderer/renderer.ts:535 (onHostReport)
- Found in: the review of https://github.com/naeemba/dashboard/pull/903 (card f1e95c29-952f-45e1-ad35-e9698d38319e). The wrong routing was there before that pull request; only the dot's colour is new.

<!-- comment 2027-01-01T17:14:04.296Z -->

Correction to case 1, read on main on 2027-01-01: an unreachable host never reaches the catch at connect-flow.ts:72. Main answers it as { refused } (src/main/remote-host/remote-ipc.ts:85), so connect-flow.ts:68 shows it. Changing only the catch leaves the example on this card as it is: main has to tell a failed connection from a refusal, or this refusal is shown as an error.
