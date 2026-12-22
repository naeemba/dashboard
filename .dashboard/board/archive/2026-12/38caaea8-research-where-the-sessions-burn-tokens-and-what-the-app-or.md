---
id: 38caaea8-dc8d-4211-9e1f-5e019a02325a
title: "Research: where the sessions burn tokens, and what the app or a tool could do in code instead"
column: Done
order: 16.786069651741293
priority: high
parent: null
createdAt: 2026-12-07T13:44:45.938Z
updatedAt: 2026-12-07T14:38:52.425Z
finishedAt: 2026-12-07T14:38:52.425Z
---

Ask (user, 2026-12-07): review the sessions to find where the tokens are burnt, and find whether programming tools can reduce it.

Research, no branch: read, measure, report; change nothing. Move the card to Done yourself when the report is on it.

Measure from the session logs under ~/.claude/projects (JSONL; never read one whole, use jq or python) for the last 7 days, all projects the app runs: tokens by project, by session kind (main, worker, review loop, its subagents, simplify), by model, and split input, cache write, cache read and output from each message's usage. The app's own counts are in src/shared/usage/usage.ts and src/main/usage/.

Then find the largest avoidable spends, each with a number and one example:
- Tool results that are large and mostly unread: whole-file reads, long command output, repeated status tables, snapshots, screenshots, job logs. Rank tools by tokens returned.
- The same thing fetched again: files re-read, the same grep or gh call repeated, a heredoc re-sent after a refusal, polling.
- Fixed overhead per session: system prompt, injected instructions, skills listing, MCP tool schemas, CLAUDE.md, hook output added to every turn; and how many sessions pay it (each review subagent, each simplify finder).
- Review loops: tokens per round, rounds that found only nits, loops re-run after a restart.
- Cache misses: turns after a gap past the cache lifetime, and what invalidates the prefix.
- Model choice: work on the largest model that a smaller one would do (lookups, status checks, readers).

For each, say what would do it in code instead of in the model: a command that answers in one bounded line, a script or hook that pre-computes, output caps or filters (rtk is already in the Bash path: say what it saves and where it does not apply), a cheaper model for a stage, a smaller injected prompt, a cached lookup. Rank by tokens saved a week, and say which are the app's to build, which are the pr-loop repository's, and which are settings.

Report: a table of the top spends, then the ranked proposals, as comments on this card; main turns the accepted ones into cards.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T13:55:35.120Z -->

REPORT 1 of 4: what was measured, and the totals

Window: 2026-11-30 13:47Z to 2026-12-07 13:47Z, every session log under ~/.claude/projects touched in that week: 2,493 files, 2,301 sessions with a reply, 51,742 replies, 52,478 tool results. Each reply is counted once by its message id, from its own `usage`.

Dollars below are notional: the per-token rates are the ones the logs' own `cost-state` lines use, recovered by fitting 1,270 single-model sessions with zero residual. Per million tokens, Opus 5.5: input 4, output 20, cache read 0.2, cache write 5 (5-minute) or 8 (1-hour). Fable 5.2: 8, 40, 0.2, 10, 16. Sonnet 5.5: 2, 10, 0.1, 2.5, 4. Haiku 5.5: 0.1, 0.5, 0.01, 0.125, 0.2. A written token costs 25 to 40 times a read one, so the app's count (`tokensOf` in src/shared/usage/usage.ts adds the four equally) ranks sessions differently from cost.

Week total: 6,067M tokens, about $3,049.

| part | tokens | notional $ |
|---|---|---|
| cache read | 5,843M | 1,166 |
| cache write | 196M (124M 5-minute, 72M 1-hour) | 1,276 |
| output | 28M (9M of it thinking) | 606 |
| uncached input | 0.1M | under 1 |

By project: new-crm 3,023M / $1,271; dashboard 1,345M / $746; ledger-cli-ui 717M / $432; insta-experiences 481M / $276; tech-news-channel 178M / $161; job-search 190M / $80; accounting 75M / $42; openwrt-config 35M / $21; dotfiles 12M / $13; claude-pr-loop 4M / $7.

By session kind:

| kind | sessions | replies | tokens | $ | average context per reply |
|---|---|---|---|---|---|
| worker (its own turns) | 420 | 19,617 | 2,883M | 1,242 | 146k |
| review loop agents (192 loops) | 1,069 | 18,982 | 1,437M | 899 | 37k to 93k |
| main | 13 | 4,490 | 878M | 381 | 195k |
| simplify finders (167 runs) | 704 | 4,956 | 255M | 286 | 51k |
| builder subagents a worker spawned | 39 | 2,763 | 548M | 206 | 198k |
| pr-review finders and verifiers | 47 | 846 | 57M | 33 | 68k |

Review loop by stage: review $290 (184 agents, $1.60 each), fix $313 (349, $0.90), re-review $204 (207, $1.00), final-check $46 (135), conflicts $43 (188). A loop costs $4.70 on average. Last round reached: 60 loops stopped at round 1, 90 at 2, 23 at 3, 18 at 4 to 6.

By model: Opus 5.5 5,679M / $2,690; Fable 5.2 363M / $346; Sonnet 5.5 23M / $12; Haiku 5.5 2M / under $1. Every top-level session asks for the 1-hour cache; every subagent gets the 5-minute one.

Scratch database and scripts are in /tmp/usage-research (nothing in any repository was changed).

<!-- comment 2026-12-07T13:55:42.179Z -->

REPORT 2 of 4: the top spends

Token sizes of text are characters divided by 2.3, a ratio fitted on 45,658 turns of this week's logs (context growth against tool output returned).

| # | spend | week | example |
|---|---|---|---|
| 1 | Context re-read on every reply. 94% of replies that call a tool call exactly one, and each re-reads the whole context | 5,843M read, $1,166 | A worker reply re-reads 146k tokens (3 cents) to run one `sed -n`. 21,284 calls (41% of all) are plain reads: sed, cat, grep, rg, ls, wc, Read |
| 2 | Tool output carried forward. 61M tokens returned, then re-read 2,257M times over (39% of all reads); 1,407M of that is output more than 20 turns old | $451 read, about $300 write | A 10.7k-token `find` listing in a main session was re-read on 744 later replies: 8M tokens for one command |
| 3 | The fixed prefix every session pays. Worker 50k tokens, loop agent 31k, simplify finder 25k; 59M written at session start and 1,838M re-read | about $780 | A simplify finder writes 24.9k tokens before its first word, then makes 7 replies |
| 4 | The skills listing inside that prefix: 12.8k tokens in all 2,301 sessions, subagents included. It sits after the task text, so no subagent can share it from cache | 697M, about $300 | A `conflicts` agent whose job is one `gh pr view` carries the docx, Figma and product-tracking skill blurbs |
| 5 | Contexts past 150k | 1,149M read above the line, $229 | 7 of the 10 costliest sessions are mains living at 270k to 480k; main-dashboard: 1,052 replies, $77 |
| 6 | Review rounds on small findings. 162 of 182 first reviews found nothing worse than low (132 low, 30 nit); the fix rounds they set off cost $192. 35 re-reviews found only nits ($37, plus $16 of fixes) | about $245 | Re-review of a docs PR: three threads resolved, one new nit "rewrap the 173-char line", and round 3 ran for it |
| 7 | Simplify finders on the largest model | $286 (Opus $240, Fable $42) | 4 finders start together, none can read another's cache, each pays the full prefix |
| 8 | Cache misses: 184, rewriting 23M tokens | $171 | 78 are a main woken after more than an hour idle: 12M tokens, $99, about $1.50 a wake at 195k |
| 9 | Subagents inheriting Fable from a Fable parent | $158, would be $91 on Opus | 54 simplify finders and 64 loop agents ran on Fable |
| 10 | Refused calls. Heavy-run guard 708 (541 in subagents); "auto mode gave no verdict: a hook changed this call's input" 297 plus 239 for the other calls in the same reply | $71 for the refused turns, the retries about the same again | 280 commands over 350 tokens were typed out again after an error |
| 11 | The conflicts stage: 180 of 187 agents found the PR mergeable | $40 | "PR #1378 reports MERGEABLE against main, so there was nothing to resolve": 4 replies, 144k tokens |
| 12 | Same file read again in one session: 2,400 reads, 5.3M tokens, re-read 208M | about $68 | README.md read again 199 times across 110 sessions; /tmp/journal-entries-review.diff 19 times in 3 |

Ranked by tokens returned and then re-read (the cost that matters), the tools are: `sed` 6,972 calls, 437M re-read; `cat` 5,364, 427M; Read 1,493, 251M (98 images); `grep` 5,768, 181M; `git diff` 1,245, 77M; `python3` 3,867, 68M; `rg` 2,410, 64M; `ls` 1,255, 57M; codegraph explore 136, 91M (9k tokens a call); `~/.claude/scripts/pr` 1,110, 34M; browser snapshot 379, 28M. Bash output is already cut at 30k characters (15k tokens). Screenshots (284) and job logs are small.

What is inside the prefix, tokens per session: skills listing 12.9k; CLAUDE.md and rules 6.1k; tool schemas about 15k for a worker (Agent 2.6k, Workflow 2.5k, ScheduleWakeup 2.1k, Bash 1.6k) and 8.6k for a subagent; MCP server instructions 4.5k (top-level only); deferred tool names 2.7k; agent types 2.3k; Ponytail hook 2.3k (subagents too, through SubagentStart); Superpowers hook 1.5k; final-message hook 0.6k on each prompt. In the whole week no session invoked a skill from anthropic-skills, product-tracking-skills, superpowers or ponytail (323 Skill calls, all to simplify, dashboard-browser and the pr/mr skills), and no session called a Figma, Claude Docs, Claude in Chrome or Playwright tool (3,055 MCP calls: 2,992 dashboard, 63 codegraph).

<!-- comment 2026-12-07T13:55:48.840Z -->

REPORT 3 of 4: proposals, ranked by notional $ saved a week

Each 1k tokens taken out of the prefix of every session is worth about $23 a week (52M fewer read, 2.3M fewer written).

| # | proposal | saves a week | whose |
|---|---|---|---|
| 1 | Drop the unused plugins and connectors from agent sessions: anthropic-skills (3.8k tokens of listing), product-tracking-skills (1.9k), and the Figma, Claude Docs, Claude in Chrome and Playwright servers (about 3.5k of instructions at top level, about 2k of deferred names everywhere). None was used all week | about $200, 450M tokens | settings; the app if workers are to get a narrower set than the person's own session |
| 2 | Keep the skills listing and the Ponytail hook out of subagents that write no code (review, re-review, final-check, conflicts, simplify finders): 15k of their 25k to 31k prefix | up to $190 on top of 1 | settings for the hook (SubagentStart matcher); the listing needs a check of whether Claude Code can leave it out for a subagent, which I did not verify |
| 3 | Simplify finders on Sonnet, and one finder with the four lenses for a small diff | $150 on Sonnet; one finder for four saves about $68 of prefix writes | settings (the default subagent model the Agent tool reads) and the simplify skill's text |
| 4 | Compact a long session before it grows: a main past 150k compacts when it goes idle, and a main idle past an hour is compacted before the next message is delivered to it. The app already knows cache warmth (src/shared/usage/cache-warmth.ts) | $55 of main reads above 150k plus about $70 of the $99 idle rewrites; the same for workers is $126 more | the app |
| 5 | Stop the loop when a round's worst finding is a nit, and fix lows without a re-review round | $53 for the nit rule; up to $190 if lows are fixed without another round | pr-loop; this one is a quality decision, not only cost |
| 6 | Pin subagents of a Fable session to Opus | $67 | settings, or the model the loop and simplify pass to their agents |
| 7 | Fix the clash between the rtk rewrite hook and auto mode: 536 calls refused because the hook changed the command after it was reviewed | $40 to $80 | dotfiles (rtk-hook.js): let the rewrite happen where auto mode sees the final command, or skip the rewrite for the commands that gain nothing |
| 8 | Heavy-run guard refusals: 708 a week, three quarters from subagents that never read the rule | $31 to $60 | the app; the card already in Doing covers the message, and the loop's agent prompts should carry the `job run` line (pr-loop) |
| 9 | Conflicts stage in code: ask `gh pr view --json mergeable` in the workflow script and start the agent only when it says CONFLICTING | $40 | pr-loop |
| 10 | Final-check on Sonnet | $24 | pr-loop |
| 11 | Reads in one reply: a line in work-card and the loop prompts to send independent reads together, and codegraph reachable from a worktree (the MCP tool takes `projectPath`; 174 codegraph calls against 21,284 plain reads, and every worker and loop agent runs in a worktree with no index) | unmeasured: halving the 21,284 read turns would be about $210, but one codegraph call returns 9k tokens against 1.6k for a `sed`, so it only wins if it replaces four or more reads. Try it on one batch and compare | the app (work-card skill, worktree setup) and pr-loop |

What rtk does today: in the week it handled 43,612 commands and cut 19.0M tokens to 15.3M by its own count (3.7M, 19.7%), which is roughly $45 once the re-reads are counted. It rewrites cat, head, tail, grep, rg, ls, find, wc, git, gh and jest. It does not touch `sed -n` (the single largest source of carried output), a `cat` piped into anything, python3, a `for` loop or `pnpm test`, and it excluded 4,330 outputs already past the 30k cap. Extending it to `sed -n` would save little: those are already ranged reads, and the cost is the number of them, not their size.

<!-- comment 2026-12-07T13:55:55.836Z -->

REPORT 4 of 4: measured and not worth a card, and what the numbers cannot say

Not worth acting on:
- Loops re-run after a restart: 3 in the week, $15.
- The exact same command repeated in one session: 2,261 calls, 2.2M tokens, mostly browser snapshots of a page that had changed.
- Polling: `pr land` 184 calls ($13 of turns), `job run` 829 calls ($34). The job queue's notification already replaced the wait loops.
- Keeping an idle main's cache warm with a ping: an hourly ping at 195k costs 4 cents against $1.56 for a miss, so it pays for gaps under about 40 hours, but compacting first (proposal 4) cuts the later reads as well and the ping does not.
- Moving review, fix and re-review to Sonnet would halve $807, but 8 first reviews and 45 re-reviews did find medium or worse; I would not trade that without a side-by-side run.

Limits:
- Dollars are the rates Claude Code itself logs, not a bill; on a subscription the saving shows up as quota, and how quota weighs a read against a write is not in the logs.
- Savings overlap: a smaller prefix (1, 2) and fewer subagents (3, 9) count some of the same tokens. Summing the table overstates; 1 to 4 together are about $500 to $600 of the $3,049.
- Severity per round is read from the `[nit]`, `[low]`, `[medium]` tags in each agent's StructuredOutput; 31 rounds had no tag and are left out.
- "Re-read" assumes a tool result stays in context until the session's last reply; the 17 compactions in the week make that slightly high for mains.
- The 28 misses under five minutes ($18) have a cause I did not find.

<!-- comment 2026-12-07T14:38:52.425Z -->

Verification of the proposals (one worker each, 2026-12-07). Valid and carded: 1 (workers without unused plugins/connectors: 6.0% of the week; card 5f92b3c6, PR #587), 4 (compact an idle main past 150k: 3.4%, mains only; card fa5c76b9), 6 restated as one setting that runs every stage on one model (card d7145073). Valid, on the claude-pr-loop board: 9 (conflicts check in code, ~1.3%), 2 narrowed to review rounds without the Skill tool (2.1%, about 1.2% after #587), 8 (merged there as PR #11). 7 (rtk and auto mode): dotfiles PR #97. Not valid, no card: 10 (final check on Sonnet: Sonnet accepted all three bad fixes replayed), 11 (parallel reads: 72% of read calls already chain; the instruction changed nothing; codegraph from a worktree shipped 2026-11-19), 3 (simplify finders on Sonnet or one finder: found 4 of 10 and 2 of 10 of the fixes the Opus runs applied). 5 (stop on nit-only rounds): works, 0.8%, leaves ~47 nit threads a week open; the person's call.
