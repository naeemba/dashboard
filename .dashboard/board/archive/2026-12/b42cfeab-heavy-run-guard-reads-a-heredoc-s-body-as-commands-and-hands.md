---
id: b42cfeab-357b-445d-82e8-4674a3109f7e
title: Heavy-run guard reads a heredoc's body as commands and hands its text back as the job
column: Done
order: 529
priority: medium
parent: null
branch: heavy-run-guard-reads-a-heredoc-s-body-as-c
pullRequest: 625
createdAt: 2026-12-08T11:26:45.946Z
updatedAt: 2026-12-09T14:10:42.823Z
finishedAt: 2026-12-09T14:10:42.823Z
---

cat > notes.md <<'EOF' whose body holds 'cd web && pnpm test', followed by a targeted 'npx vitest run src/a.test.ts', is refused and answered with job run -- 'cd web && pnpm test', though only a targeted run is on the line. restOfLine strips heredoc bodies (withoutHeredocBodies); heavyParts, tripped and startsHeavyRun (via anyCommand) do not. Predates #601. Fix: read withoutHeredocBodies(command) once in heavyRunAdvice, which still keeps a body fed to bash <<EOF as a subshell; add the line as a let-through heavyRunGuard test. Issue: https://github.com/naeemba/dashboard/issues/603 Review: https://github.com/naeemba/dashboard/pull/601#discussion_r4840024699

<!-- comment 2026-12-09T11:46:56.826Z -->

GitHub issue #603 (second bullet). Check main first. The PR says 'Closes #603' if db087393's bullet is merged by then, else 'Refs #603'.

<!-- comment 2026-12-09T13:28:42.062Z -->

Pull request #625 opened: Heavy-run guard: a heredoc's body is text, never a run https://github.com/naeemba/dashboard/pull/625

<!-- comment 2026-12-09T13:53:29.004Z -->

Review loop: converged, ready to merge. 4 rounds, 7 findings addressed, 0 rejected, no floor threads left (commits 17d93410 fb18fb72 5bd86055 4c43df31). CI green on 4c43df31. Rounds widened the fix past the card: a heredoc fed to a shell (bash <<EOF) now has its opener left out and its body handed back, keeping the opener's redirect/flags/prefix, and a quoted << is not read as a heredoc.

<!-- comment 2026-12-09T14:10:42.788Z -->

Pull request #625 merged: Heavy-run guard: a heredoc's body is text, never a run https://github.com/naeemba/dashboard/pull/625
