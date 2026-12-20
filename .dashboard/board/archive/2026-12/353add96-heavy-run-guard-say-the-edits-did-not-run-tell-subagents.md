---
id: 353add96-2a80-4737-9733-ed9cfb44038c
title: "Heavy-run guard: say the edits did not run, tell subagents about the queue, settle per-file loops, agree with job run"
column: Done
order: 464
priority: medium
parent: null
branch: heavy-run-guard-say-the-edits-did-not-run-t
pullRequest: 549
createdAt: 2026-12-05T21:49:23.987Z
updatedAt: 2026-12-05T22:19:20.193Z
finishedAt: 2026-12-05T22:19:20.193Z
---

Retro 2026-12-06, new-crm: 26 refusals in a day. 11 chained an edit (sed -i, python3 heredoc, cat > file) with jest/vitest/tsc/eslint, so the edit was lost; ~10 heredocs were re-sent in full and one agent spent a turn checking its file was written. 15 were plain runs from review/fix subagents that did not know the queue. Meanwhile 214 direct runs went through by narrowing to single files, 13 as 'for f in ...; npx vitest run $f' loops. job run refused 'npx eslint <file list>' (ab08740d), 'pnpm lint dir && cd ../backend && npx eslint files' (1d330cf3) and 'pnpm install --frozen-lockfile && vitest dirs' (405c01ec) — check each against what the guard sends there, so a refusal from one never points at the other. Change: (1) the refusal opens with 'Nothing on this line ran, your edits included: run the edit alone, then the check'; (2) decide whether a loop running a test runner per file is a suite (I lean yes: count it heavy) and say in the message what narrowing is fine; (3) the job-queue line reaches the prompts of subagents a worker spawns and of review/fix agents (pr-loop prompts); (4) guard and job run give one answer for every command in this list. Fix at the shared reader.

<!-- comment 2026-12-05T22:02:19.205Z -->

Pull request #549 opened: Heavy-run guard: say the edits did not run, refuse per-file loops, tell subagents the queue, agree with job run https://github.com/naeemba/dashboard/pull/549

<!-- comment 2026-12-05T22:18:06.088Z -->

Review loop: converged, ready to merge. 1 round (floor-addressed): 4 low/nit findings in heavy-runs.ts fixed (neutral opening for lines without edits plus a test, loop variable read from the loop itself, one shared light-run sentence with job-cli, comment moved), commits 17476034 018edd9d 7597577b 109f7db8. None rejected, no conflicts, CI green on head.

<!-- comment 2026-12-05T22:19:20.157Z -->

Pull request #549 merged: Heavy-run guard: say the edits did not run, refuse per-file loops, tell subagents the queue, agree with job run https://github.com/naeemba/dashboard/pull/549
