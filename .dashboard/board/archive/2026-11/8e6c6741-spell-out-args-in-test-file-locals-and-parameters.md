---
id: 8e6c6741-3dbc-44e7-bf0d-9eae15186857
title: Spell out args in test-file locals and parameters
column: Done
order: 116
priority: low
parent: null
updatedAt: 2026-11-01T12:21:13.213Z
finishedAt: 2026-11-01T12:21:13.213Z
---

Test files beside the sources #136 renamed still name locals and parameters args (channels.test.ts, git.test.ts, board-cli.test.ts, remote-client.test.ts, remote-host.test.ts, remote-ipc.test.ts, session-replay.test.ts, session-requests.test.ts, dispatch.test.ts, finished-work.test.ts). Cost: the stub startWorker(id, directory, args, cardId) no longer matches the port's agentArguments, and the next naming audit flags them again. Frame literals { channel, args } stay (remote-host-decision-2). Issue: https://github.com/naeemba/dashboard/issues/138 Review: https://github.com/naeemba/dashboard/pull/136#discussion_r4434004883

<!-- comment 2026-11-01T12:21:13.177Z -->

Done in PR #147 (tracked there as card 350ca982): args spelled out in the test files.
