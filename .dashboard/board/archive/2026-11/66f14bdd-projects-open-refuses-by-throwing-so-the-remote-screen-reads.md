---
id: 66f14bdd-63d4-44ae-99ae-106bb597be4f
title: projects:open refuses by throwing, so the remote screen reads Electron's invoke prefix
column: Done
order: 247
priority: low
parent: null
branch: projects-open-refuses-by-throwing-so-the-re
pullRequest: 307
updatedAt: 2026-11-16T12:06:56.687Z
finishedAt: 2026-11-16T12:06:56.687Z
---

src/main.ts:570 throws "Type the folder's path on the host" from a table.handle handler. ipcMain.handle rewrites the rejection as "Error invoking remote method 'projects:open': Error: ...", so that is the text the remote screen shows. Return the refusal as a value the way pdf:read does ({ refused }) and throw only for real failures. Issue: https://github.com/naeemba/dashboard/issues/129 Review: https://github.com/naeemba/dashboard/pull/125#discussion_r4433727992

<!-- comment 2026-11-16T11:49:41.926Z -->

From main-dashboard: build the fix at the root, with a test for the decision; errors-rule-2 says an IPC handler that refuses answers the refusal as a value. Tests must be Windows-safe. Run pnpm test, typecheck and lint. Do not bump the version.

<!-- comment 2026-11-16T11:55:08.643Z -->

Pull request #307 opened: Test that projects:open answers its refusals instead of throwing https://github.com/naeemba/dashboard/pull/307

<!-- comment 2026-11-16T12:05:55.407Z -->

PR #307 review loop: converged, ready to merge. 1 round, floor-addressed: merged main in to resolve a conflict in this card's file (c244a8cf), fixed 1 nit (e1d896af, errors-rule-2 docs name project-actions.test.ts; not re-reviewed). Nothing open. CI 5/5 passed on head e1d896af.

<!-- comment 2026-11-16T12:06:56.660Z -->

Pull request #307 merged: Test that projects:open answers its refusals instead of throwing https://github.com/naeemba/dashboard/pull/307
