---
id: 17f24de6-9f6c-4769-934a-5b6a9894baf6
title: Hung model requests time out and retry instead of freezing sessions for hours
column: Cancelled
order: 34
priority: high
parent: null
branch: hung-model-requests-time-out-and-retry-inst
createdAt: 2026-11-28T09:30:18.276Z
updatedAt: 2026-11-28T09:56:18.375Z
finishedAt: 2026-11-28T09:56:18.375Z
---

Night retro 2026-11-28: every Claude session on the machine froze together in six windows (~236 min; the longest 00:23-02:35 UTC). The machine stayed up; requests to the model simply did not answer (dashboard main sent one at 00:23:09, the answer came at 02:35:48). Wanted: sessions the app starts (worker panes, terminal and screen mode, and the project mains through the Agent SDK) get a request timeout so a hung request fails and retries: Claude Code documents API_TIMEOUT_MS. First verify it actually cuts off a stalled streaming request (not only a slow connect), then set it in the pane environment (environmentForPanes in src/main/command/pane-environment.ts) and for main's SDK session, with a value long enough for a long answer. If it does not cover a stalled stream, say so on the card and propose what would.

<!-- comment 2026-11-28T09:55:40.912Z -->

Stopped, no pull request: setting API_TIMEOUT_MS would not have saved that night. Tested with Claude Code 2.1.332, the CLI that ran that night and the one bundled in the SDK, against a local fake API (ANTHROPIC_BASE_URL):
- Mid-stream stall with API_TIMEOUT_MS=5000: held for 100s and never cut. API_TIMEOUT_MS does not cover a stalled stream.
- No answer at all with API_TIMEOUT_MS=5000: cut at 5s and retried 7 times in 70s. It only covers the wait for headers.
- Mid-stream stall with the defaults: the CLI's own stream watchdog (CLAUDE_ENABLE_STREAM_WATCHDOG, on by default, CLAUDE_STREAM_IDLE_TIMEOUT_MS has a 5 min floor) cut it at 300s and retried without streaming. That retry was cut again at 300s and retried.
- No answer at all with the defaults: cut at 361s and retried.
So the CLI already cuts both kinds of hang within about 6 min and retries. The night's hang was different: dashboard main's transcript (43c16374) shows its request at 00:23:09 and then nothing until the answer at 02:35:48. There was no api_error retry record anywhere in ~/.claude/projects across the window, so none of those timers ever fired. The journal shows the machine awake, but lanternd had "no route to host" all night and enp44s0 went down at 00:11 local. Whatever blocked the requests sat below the CLI's timers (my guess, unverified: a connect or DNS lookup through the VPN that the abort never reaches). A shorter API_TIMEOUT_MS only shortens the headers wait. It also bounds the non-streaming fallback, which has to carry a whole long answer, so a low value would cut long answers.
What would help: a watchdog in the app, not in the CLI's environment. When a session's turn has sent its request and nothing comes back for N minutes (say 15), interrupt that turn and resume it, the same way card 2fc8d59f resumes a turn that ended on an API error. That belongs with 2fc8d59f, or with the stall-warning card, not as an environment variable.
