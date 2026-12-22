---
id: d7145073-58f5-4dbe-8666-05f78e26e552
title: One setting runs every worker, review round and subagent on a chosen model; left unset, each stage keeps its own default
column: Done
order: 16.81592039800995
priority: high
parent: null
branch: one-setting-runs-every-worker-review-round
pullRequest: 595
createdAt: 2026-12-07T14:17:43.869Z
updatedAt: 2026-12-07T15:25:41.729Z
finishedAt: 2026-12-07T15:25:41.729Z
---

Ask (user, 2026-12-07): each skill and loop stage has a proper default model, and all of them can be overridden at once. Their case: the Fable allowance reset and they wanted everything, subagents included, on Fable; today that took hand edits and a /model typed into panes, and subagents with a pinned model stayed where they were.

Verified (token proposal 6, verifier's report 2026-12-07; throwaway runs on CLI 2.1.337, parent on Haiku, pins on Sonnet, models read from modelUsage and each subagent transcript):
- CLAUDE_CODE_SUBAGENT_MODEL alone loses to an Agent call's model parameter and to agent frontmatter.
- CLAUDE_CODE_SUBAGENT_MODEL plus CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1 puts every subagent and every workflow agent (pinned or not) on that model.
- One settings object does it all: {"model": X, "env": {"CLAUDE_CODE_SUBAGENT_MODEL": X, "CLAUDE_CODE_SUBAGENT_MODEL_FORCE": "1"}}: parent, pinned agents and workflow agents all on X.
- The only thing it misses: a typed skill or command with model: in its frontmatter (that turn runs on the pinned model).

Build:
- A setting beside workers.model (name it for what it does, e.g. workers.everyModel). When set, every session the app starts (worker, review pane, resume) gets --model <it> plus the two environment variables. The environment goes in src/main/command/pane-environment.ts, the model through withDefaults in src/shared/workers/worker-choice.ts. The review pane is started on no choice today (attach-pane.ts:20); it must get the override too.
- Settable and clearable from a command, answering that it applies to the next start without a restart (card 7cee7e59 adds a worker-defaults command: use it if it has landed, else add the verb here and say so on that card). pane list shows the model each worker runs on already.
- Decide whether a typed pane start --model beats the override or the reverse, say which in the usage, and test that branch.
- Remove model: opus from WORK_CARD_SKILL in src/main/skills/work-card-skill.ts (it pins the turn past the override); keep effort: high.
- Verify in a pane with the setting on: every transcript under the session's subagents/ names the one model; with it off, a loop's review still logs its own default.
- Not tested by the verifier, so test here: FORCE on the app's bundled SDK version, on the built-in Explore and Plan agents, and with Fable as the forced model.
- README, docs/workers and docs/settings in the same pull request.

Leave out: ANTHROPIC_DEFAULT_*_MODEL remapping, a model allowlist, and choosing the per-stage defaults themselves (the review loop's are the pr-loop repository's; simplify's are a separate proposal).

Cost to say in the docs: the override spends more by design. Fable is about twice Opus on input, output and cache writes, so a week of review-loop agents would cost about twice as much with everything on Fable.

<!-- comment 2026-12-07T14:58:29.804Z -->

Overlap checked: #590 changes work-card-skill.ts lines 110-115 (this card only drops the model: opus line at 29); #592 / 0aa01c10 changes session-cli.ts and docs/workers README+decisions (this card edits one usage sentence and appends workers-decision-22); 827d2df9 (pane model) has no commits yet, same area: worker models. 7cee7e59's worker-defaults command had not landed, so the workers noun is added here.

<!-- comment 2026-12-07T15:00:22.017Z -->

Id clash: #594 (827d2df9) also took workers-decision-22. Whichever lands second renumbers its id (docs_next-id) before merge.

<!-- comment 2026-12-07T15:00:40.101Z -->

Pull request #595 opened: One setting runs every worker, review round and subagent on a chosen model https://github.com/naeemba/dashboard/pull/595

<!-- comment 2026-12-07T15:17:25.609Z -->

Review loop converged in 2 rounds. Round 1 fixed 3 findings in f6cd5f6b: 'none' clears everyModel, the clearing message says resumes keep the model, and workerOff covers the subagent model. Round 2 found nothing. Merged origin/main into the branch (8509b555) to clear conflicts in README.md and docs/workers/decisions.md; both sides kept, workers-decision-22 still free on main. CI green on 8509b555. Converged, ready to merge.

<!-- comment 2026-12-07T15:25:41.691Z -->

Pull request #595 merged: One setting runs every worker, review round and subagent on a chosen model https://github.com/naeemba/dashboard/pull/595
