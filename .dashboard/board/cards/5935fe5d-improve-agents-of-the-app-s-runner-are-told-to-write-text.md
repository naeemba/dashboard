---
id: 5935fe5d-8901-4815-8812-2d7fd9c5a9d7
title: "[Improve] Agents of the app's runner are told to write text for pasting as a paste block"
column: Backlog
order: 158
priority: low
parent: null
createdAt: 2027-01-01T13:42:06.779Z
updatedAt: 2027-01-01T13:42:06.780Z
---

- **Now:** an agent run by the app's runner (every agent other than today's Claude screen) is not told to write text meant for pasting elsewhere (a ticket field, a QA guide, a message) as a `paste <label>` block, though the chat draws its screen the same way. Ask one for a ticket text and it comes as plain prose, with no box and no Copy as rich text / MD keys.
- **Better:** these agents are told too, as Claude's main and workers are through `PASTE_BLOCKS_RULE` in `src/main/workers/dispatch.ts`. Example to follow: `DIAGRAM_RULE`, which pull request #891 adds to the same instructions file.
- **If we leave it:** text from these agents has to be picked out of the reply and copied by hand.
- **Where:** `src/main/agents/instructions/agent-instructions.ts`; the rule is in `src/shared/chat/chat-paste.ts`.
- **Found in:** https://github.com/naeemba/dashboard/pull/891. The spec check on card 10ebe318-fbae-4e60-b7b0-12b37e5e2998 called it out of scope there.
