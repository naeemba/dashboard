---
id: 89786bec-e93b-4840-8779-5ce939a51e44
title: job run takes a chain with one heavy part, and says "run it yourself" for a check it does not know
column: Done
order: 16.82089552238806
priority: high
parent: null
branch: job-run-takes-a-chain-with-one-heavy-part-a
pullRequest: 598
createdAt: 2026-12-07T13:42:09.708Z
updatedAt: 2026-12-07T15:27:43.141Z
finishedAt: 2026-12-07T15:27:43.141Z
---

The heavy-run refusal says "Register it with job run"; the agent registers its chain and job run refuses it because part of it is targeted. `npx tsc --noEmit -p . && npx eslint features/budgets/BudgetsView.test.tsx` was refused four times in 71 s (heavy-run, then job-refused three times, one an identical retry). 7 job-refused in 4 sequences in ledger-cli-ui. `vitest related --run <60 files>` was refused as "not a whole run" and then ran 90 s in the agent's own call, twice.

In tech-news-channel (Python, its only check is `python3 tech_news.py --check`, 0.5 s) 14 separate review subagents sent that check to job run because the SubagentStart text told them a whole check never runs in their own call; each got "job run takes only whole test suites, builds, typechecks and lints… files, a filter or one folder are a targeted run (`npx eslint a.ts b.ts`…)", wording about something else. In 2 agents the parallel calls in the same response were dropped too.

Wanted:
- job run accepts a chain as long as one part is a recognised heavy run, and accepts many-file runs such as `vitest related` the agent chose to queue.
- A command it does not recognise at all gets its own answer: "not a suite the queue knows; run it in your own call".
- The injected rule (board guard --jobs, main and worker prompts) is given only where the project has a recognised heavy command, or names the project's own; a project with none is told its check runs in the agent's call.
Fix where the guard and job run share the decision (errors-rule-1), with tests from the friction log's lines.

Source: retro of the sessions on 2.69.1 and 2.70.0 (2026-12-06 17:04Z to 2026-12-07), read from the session logs under ~/.claude/projects and the friction log.

<!-- comment 2026-12-07T15:02:13.979Z -->

Overlap: #595 (one setting runs every worker…) also changes src/main/workers/dispatch.ts (mainPrompt's pane start usage lines) and src/main/actions/pane/dispatch.ts (startChoice); this card changes mainPrompt's job-queue line, WORKER_INSTRUCTIONS/workerFlags and the resume call. #593 changes other parts of src/main/chat/chat-sessions.ts than the systemPrompt line this card touches. Different blocks, going on.

<!-- comment 2026-12-07T15:10:40.459Z -->

Pull request #598 opened: job run takes a targeted check beside a whole one, and a project with no known check is told so https://github.com/naeemba/dashboard/pull/598

<!-- comment 2026-12-07T15:27:10.694Z -->

Review loop converged in 2 rounds, ready to merge. Round 1 fixed 6 findings in a4014d3a: SubagentStart read startFolder before cwd (medium), pytest in requirements.txt/Pipfile counted as a known check, root README Jobs paragraph, unknown-command refusal wording, both sides of reviewPrompt tested, a docs code span. Round 2 re-review resolved all 6; nothing open. CI passed on the head commit.

<!-- comment 2026-12-07T15:27:43.105Z -->

Pull request #598 merged: job run takes a targeted check beside a whole one, and a project with no known check is told so https://github.com/naeemba/dashboard/pull/598
