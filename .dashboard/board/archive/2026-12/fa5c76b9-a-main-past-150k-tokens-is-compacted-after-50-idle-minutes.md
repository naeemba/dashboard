---
id: fa5c76b9-6503-4dea-ae05-75c3418f9442
title: A main past 150k tokens is compacted after 50 idle minutes, while its cache is still warm, so the next wake rewrites about 45k tokens, not all of it
column: Done
order: 499
priority: medium
parent: null
branch: a-main-past-150k-tokens-is-compacted-after
pullRequest: 593
createdAt: 2026-12-07T14:28:44.599Z
updatedAt: 2026-12-07T15:11:40.467Z
finishedAt: 2026-12-07T15:11:40.467Z
---

Verified token proposal 4 (research card 38caaea8; verifier's report 2026-12-07). Cache misses cost 5.6% of the week, 3.2% of it a main woken after more than an hour idle and rewriting its whole context.

What the verifier showed:
- /compact with instructions works when sent to a session and the instructions are honoured (a code word asked to be kept verbatim survived): compact_boundary trigger manual, 3,889 tokens to 1,229.
- Claude Code's own idle compaction exists (threshold max(100k, CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS ?? 200k), at 90% of the 1-hour cache lifetime) but skips the app's screens: its timer answers 'unattended' unless the session is interactive or its entrypoint is a desktop one, and mains log entrypoint sdk-ts. None of the week's 17 compactions was idle-triggered, though 13 hour-idle wakes were above 200k.
- Cost of a compaction: warm, a 433k context, about $0.16; cold, a 351k context after 1.8 hours, $1.52 against $2.81 to rewrite it. The next reply writes 36k to 66k. It takes 36 to 94 seconds.

Build:
- A decision module with a test, e.g. src/main/chat/idle-compaction.ts. Inputs: the last reply's context tokens, its CacheUse (src/shared/usage/cache-warmth.ts), now, whether main is mid-turn, whether a question waits, the setting. Output: compact now, compact before delivering, or nothing.
- Rule 1, warm: context over the threshold, tier 1h, 50 minutes since the last cache use, not working, no question waiting: send /compact with instructions through the same send that tell uses.
- Rule 2, cold: a notice is about to be delivered to a main whose cache is cold and whose context is over the threshold: queue /compact ahead of it (covers the app closed or the machine asleep at the 50-minute mark).
- The instructions sent with it: keep the person's standing instructions, decisions still open with the person, and the state of every worker, queue entry and pull request in flight, verbatim. pane status is the call after a compaction.
- A new action in src/main/actions/session/ (actions-rule-1); the timer wiring stays in main.
- Setting: threshold in tokens, default 150000, 0 turns it off. Mains only. A line on the screen says the app compacted it and why.
- Docs: a chat decision; correct the workers-decision-12 line about main keeping Claude Code's default. README if a setting is user-facing.
- Verify: the module's test; then by hand, leave a main over the threshold for 50 minutes, see the compaction on the screen, and check the next reply's cache write is about 45k.

What it costs, to say in the docs: the conversation becomes an 18k to 29k summary; what the person told main mid-conversation survives only if the summary keeps it. A main waiting on workers then acts on reports with only the summary of why it dispatched them. About 22 more compactions a week; main is busy up to 90 seconds for each, and a notice arriving then queues behind it.

Leave out: workers, keep-warm pings, setting CLAUDE_CODE_ENTRYPOINT to a desktop value (other code branches on it), and typing /compact into terminal panes.

<!-- comment 2026-12-07T14:29:10.294Z -->

Verifier's verdict: valid with changes. Saving for mains: $104 net a week, 3.4% of the week, with the warm rule at 150k ($86, 2.8%, with only the cold rule before a wake); the research said about $125, 4.1%. Workers: 0%, left out, since workers-decision-12 keeps workers uncompacted.

<!-- comment 2026-12-07T14:35:08.120Z -->

Overlap check: #587 (workers start without extras) changes src/main/chat/chat-sessions.ts (the appSessionSettings call in start), src/main/main.ts (workerOff wiring) and appends workers-decision-20 to docs/workers/decisions.md. This card wires a timer in main and edits the workers-decision-12 idleCompaction line: same files, other functions and lines. Going on.

<!-- comment 2026-12-07T14:49:40.148Z -->

Pull request #593 opened: An idle main over 150k tokens is compacted while its cache is warm, or before the next notice once cold https://github.com/naeemba/dashboard/pull/593

<!-- comment 2026-12-07T15:10:25.885Z -->

Review loop converged in 2 rounds: 6 findings fixed in 34f2fc53 (busy main left out of the cold rule, a fresh compaction no longer inherits the old cache time, /clear drops the saved context, save/compacting decisions moved into the tested module, a wrong comment, blank lines); main merged in (17a8f005, settings.ts conflict). CI's readme check then failed: the card's README line for the setting was missing, added in 444ce484. CI green on 444ce484. Converged, ready to merge. Still owed by hand: leave a main over 150k idle 50 minutes, see the compaction line, check the next reply writes about 45k.

<!-- comment 2026-12-07T15:11:40.431Z -->

Pull request #593 merged: An idle main over 150k tokens is compacted while its cache is warm, or before the next notice once cold https://github.com/naeemba/dashboard/pull/593
