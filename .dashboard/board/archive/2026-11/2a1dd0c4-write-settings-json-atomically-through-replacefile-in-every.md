---
id: 2a1dd0c4-fa1e-417a-88e6-fafb81f4c7b6
title: Write settings.json atomically through replaceFile in every writer
column: Done
order: 372
priority: urgent
parent: null
branch: write-settings-json-atomically-through-repl
pullRequest: 444
createdAt: 2026-11-28T21:34:51.422Z
updatedAt: 2026-11-29T00:46:32.781Z
finishedAt: 2026-11-29T00:46:32.781Z
---

Whole-app review 2026-11-29.
This merges three findings that report the same bug.
Problem: writePrivately (settings-store.ts:41-44) does `writeFileSync(file, text, { mode: 0o600 }); chmodSync(file, 0o600)`, which truncates and rewrites in place. writeSettings (63-71, the settings.write action's port, main.ts:155) and tidySettingsFile (80-88, every launch; keepHostToken at main.ts:174) use it. writeBudget, in the same file (95-107), writes through `replaceFile(linkTarget(file), ..., 0o600)`, with the comment 'Whole or not at all: the app reads this file while the command writes it'. That reasoning holds the other way too. replace-file.ts:9-31 says it is how every file the dashboard keeps is written. No decision in docs/settings or docs/app keeps an in-place write.
What happens: you save on the settings screen while a worker runs `dashboard budget --cap 80`. The command reads a half-written file and refuses with 'settings.json does not read as JSON; fix it'. If the app is killed or the disk fills mid-save, the next launch finds an empty or cut-off settings.json and falls back to defaults: key bindings, theme and caps are gone, keepHostToken makes a new host token, and every remote screen is locked out.
Root fix: make writePrivately's body `replaceFile(linkTarget(file), text, 0o600)` (or inline that call into writeSettings and tidySettingsFile). Keep linkTarget: a plain replaceFile on the path would turn a dotfiles symlink into a regular file. replaceFile already creates the folder and sets the mode with fchmod before the rename.
Deleted: the in-place writeFileSync and chmodSync in writePrivately, the mkdirSync in writeSettings, and the writeFileSync import if unused. Keep the existing try/catch blocks so a failed write is still swallowed.
Guard: a settings-store test that a symlinked settings.json stays a link, with the new text at its target, after writeSettings and after tidySettingsFile (the test file already imports symlinkSync).
Files: src/main/settings/settings-store.ts, src/main/settings/settings-store.test.ts, src/main/app/replace-file.ts

ROOT FIX, REQUIRED: before writing code, (a) look for an earlier fix or decision on this (git log -S on the key strings, the feature's docs decisions.md and history.md, the board's Done cards) and read it; (b) find every other place that does the same job: every door (board command, pane command, MCP tools in mcp-tools.ts, keys, IPC, the sweeps) and every copy of the logic. Fix it once at the point they all route through, delete the per-caller copies, and add a test that fails if a new door skips it. The report lists each sibling place found and what was done with it. A fix of only the path named here is not done.

<!-- comment 2026-11-28T21:52:15.630Z -->

Pull request #444 opened: Write settings.json whole, through replaceFile, from every writer https://github.com/naeemba/dashboard/pull/444

<!-- comment 2026-11-28T23:47:06.615Z -->

Review loop: converged, ready to merge. 2 rounds (floor-addressed). Round 1 fixed settings.json writes following only one symlink hop, so a two-link chain lost its middle link (43c27d93). Round 2 fixed the same for a chain whose end file does not exist yet, walking it hop by hop (044d4266). Nothing rejected or left open, no conflicts, CI green on the head commit.

<!-- comment 2026-11-29T00:16:16.903Z -->

Follow-up from main: one link rule (src/main/app/link-chain.ts linkWriteTarget) shared by settings.json and the board guard. A chain whose end folder is missing is refused, naming the end; a missing end file in a folder that is there is made (17fb0c85). The guard now makes that end file too, where it used to refuse any dangling link. One pr-rereview round: 2 test findings fixed (ea808819). Still open: the refusal is swallowed by writeSettings, so with dotfiles not cloned a settings change, and the host token, is lost each restart. CI green on ea808819.

<!-- comment 2026-11-29T00:44:45.299Z -->

Follow-up (a) from main: a refused settings write is no longer reported as saved. settings.write answers { refused } (the shared link-chain message, plus 'the change holds until the app restarts'), the settings screen shows it, and the launch host-token save and a joined screen's address save log a warning (c7a62705). The budget command prints it. tidySettingsFile cannot be refused: it writes only a file it just read. One pr-rereview round: thread resolved, 1 nit fixed (e6acdae9). No threads open. CI green on e6acdae9. Converged, ready to merge.

<!-- comment 2026-11-29T00:46:32.752Z -->

Pull request #444 merged: Write settings.json whole, through replaceFile, from every writer https://github.com/naeemba/dashboard/pull/444
