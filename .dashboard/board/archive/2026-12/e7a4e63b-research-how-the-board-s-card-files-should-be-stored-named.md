---
id: e7a4e63b-8f68-49b0-a328-3d68f260f459
title: "Research: how the board's card files should be stored, named and laid out"
column: Done
order: 554
priority: medium
parent: null
createdAt: 2026-12-19T16:39:10.406Z
updatedAt: 2026-12-19T18:32:07.322Z
finishedAt: 2026-12-19T18:32:07.322Z
---

The user finds .dashboard/board/cards/ unreadable on GitHub (https://github.com/naeemba/dashboard/tree/main/.dashboard/board/cards). It holds 625 files named `<uuid>.json`: 570 Done, 43 Cancelled, 10 Backlog, 2 Doing. Each card's notes are escaped JSON strings, so a card is hard to read as a page too.

Constraint: board-decision-1 (docs/board/decisions.md) moved from one board.json to one file per card because the single file was in 82 of 115 conflicted merges. Any design must keep branches that each touch their own card from conflicting. The app and the `board` command both write the board, only through board.ts and board-store.ts (board-rule-1). Cards move columns often, card branches carry their card's file, and the app pushes board changes to origin/main.

Research, no code changes:
1. Similar projects that keep a kanban, issues or tasks as files in a git repository: git-bug, git-issue, Backlog.md, kanban-md / markdown kanban tools, Obsidian Kanban, TaskWarrior's git sync, Fossil's tickets, Dendron, Jekyll/Hugo-style content folders, ADR tooling, and others you find. For each: file format, naming, folder layout, how it avoids merge conflicts, how it archives finished items, how it reads on GitHub, and its downsides.
2. Options for this board: file format (JSON vs Markdown with front matter vs YAML), file naming (id, slug, number, date), folder layout (flat, per column, archive of finished cards, per month), a generated index or README and whether it brings back conflicts, how comments are stored, and a migration from the 625 current files that doesn't break branches in flight.
3. A recommendation with its trade-offs, and what changes in board.ts, board-store.ts, the board command and the docs.

Report as a comment on this card, with sources (URLs) for every claim about another project.

<!-- comment 2026-12-19T16:45:00.956Z -->

## Findings: how the board's card files should be stored, named and laid out

### Short answer

Recommend: **Markdown with YAML front matter, named `<id8>-<slug>.md`. Open cards stay in `cards/`, and Done and Cancelled cards move once into `archive/<YYYY-MM>/`.** Keep `columns.json` and the `order` numbers. Add no index file in the first step.
Main trade-off: a move into or out of Done/Cancelled becomes a git rename, and the format needs a YAML/Markdown reader and writer where `JSON.parse` does the job today.
Runner-up: keep JSON and only rename plus archive (`archive/<YYYY-MM>/<id8>-<slug>.json`). That is about half the work. It fixes the folder listing but not the escaped-notes page.

### 1. Other projects

**Backlog.md** (https://github.com/MrLesk/Backlog.md)
- Format: Markdown with YAML front matter. The README says "Everything is stored as plain YAML-frontmatter Markdown in `backlog/`" (https://raw.githubusercontent.com/MrLesk/Backlog.md/HEAD/README.md). A real task has `id`, `title`, `status`, timestamps, a `workflow_history` list and an `ordinal` in its front matter. The description, acceptance criteria, plan and notes are body sections between `<!-- SECTION:...:BEGIN/END -->` markers (https://raw.githubusercontent.com/MrLesk/Backlog.md/main/backlog/tasks/back-1000%20-%20Replace-1.x-MCP-instruction-blocks-with-the-current-Backlog-instructions.md).
- Naming: `back-<n> - <Title-Slug>.md`, a sequential prefixed number plus the title (https://github.com/MrLesk/Backlog.md/tree/main/backlog/tasks).
- Archive: "`backlog task archive` (or `backlog cleanup`) moves finished tasks to `backlog/completed/` ... and canceled or duplicate tasks to `backlog/archive/tasks/`. Both keep their IDs" (README above).
- Conflicts: sequential ids can collide across branches. To catch that, Backlog.md reads task state across branches: `checkActiveBranches` (default true) and `activeBranchDays` (30) "may impact performance on large repositories" (https://raw.githubusercontent.com/MrLesk/Backlog.md/HEAD/ADVANCED-CONFIG.md).
- On GitHub: a task folder reads as a list of titles, and a task reads as a page. The downside is the long filenames and the HTML comment markers in the body.

**kanban-md** (https://github.com/antopolskiy/kanban-md)
- Format: "Each task file is standard Markdown with YAML frontmatter" (`title`, `status`, `priority`, ...). Layout is `kanban/config.yml` plus `kanban/tasks/001-set-up-ci-pipeline.md`, so a zero-padded number plus a slug. `next_id` lives in `config.yml` (https://raw.githubusercontent.com/antopolskiy/kanban-md/main/README.md).
- Archive: "Soft-delete a task by moving it to `archived`". This is a status: "The task file remains on disk", so it does not move to a separate folder (same README).
- Conflicts: none designed in. It ships "Self-healing task IDs. Commands automatically detect duplicate IDs, filename/frontmatter ID mismatches, and `next_id` drift", which is the cost of sequential numbers. `--title` "renames the file" (same README).

**git-issue** (Spinellis) (https://github.com/dspinellis/git-issue)
- Format: one directory per issue, `issues/xx/xxxxxxx...` named by "the SHA of the issue's initial commit". It holds one file per field (`description`, `tags`, `duedate`, ...) and a `comments` directory with one file per comment. Everything lives under `.issues`, which "should be placed under `.gitignore`" because it is its own repository (https://raw.githubusercontent.com/dspinellis/git-issue/master/README.md).
- Conflicts: hash names never collide, and a comment per file means two comments never touch the same file.
- Downsides: a hash-bucketed tree is the least readable on GitHub. The outer clone doesn't carry the issues (https://nesbitt.io/2026/08/20/issues-in-the-repo.html).

**git-bug** (https://github.com/git-bug/git-bug)
- Stores no working-tree files. Each bug is a chain of commits under `refs/bugs/<id>`, and each commit's tree holds an `ops` blob of JSON operations. It merges by "replaying both operation logs against the Lamport clocks, and there is never a text-level conflict" (https://nesbitt.io/2026/08/20/issues-in-the-repo.html; model: https://github.com/MichaelMure/git-bug/blob/master/doc/model.md).
- Downsides: "A default clone skips these refs entirely" and the data is "not really readable without the tool" (nesbitt.io above). Nothing shows on GitHub's file view.

**Fossil tickets** (https://fossil-scm.org/home/doc/trunk/www/fileformat.wiki#tktchng)
- Tickets are immutable change artifacts. Each `J` card sets one field, and the state is computed "by applying every artifact with a matching ticket id in timestamp order", so "the effective merge policy is last-writer-wins per field with no conflict markers" (https://nesbitt.io/2026/08/20/issues-in-the-repo.html).
- Not git, so it shows nothing on GitHub. Its per-field last-writer-wins is close to what `rebaseBoardChange` already does (board-decision-5).

**ticgit / orphan branch** (https://github.com/schacon/ticgit)
- Issues live on a branch called `ticgit`, one directory per issue named `<timestamp>_<slug>_<n>`. State is encoded in filenames (`STATE_open`, `COMMENT_<ts>_<email>`). The weak spot is that someone deletes the "stale" branch, or `push --prune` removes it (https://nesbitt.io/2026/08/20/issues-in-the-repo.html).

**Obsidian Kanban** (https://github.com/mgmeyers/obsidian-kanban)
- A whole board is one Markdown note with a `kanban-plugin` front matter key, "## headings are lanes, - [ ] list items are cards" (https://community.obsidian.md/plugins/boardflow-kanban, a compatible plugin describing the format).
- This is the `board.json` shape again: every move rewrites the one file, the conflict board-decision-1 left behind. The plugin "is looking for new maintainers" (https://raw.githubusercontent.com/mgmeyers/obsidian-kanban/main/README.md).

**Taskwarrior with git**
- 2.x kept `pending.data` and `completed.data`, and completed tasks moved out of `pending.data` at garbage collection (https://github.com/8ware/task-history-git).
- Git sync of those files "should not be used with 3.x since 3.x moved storage to a SQLite database file" (https://gh.r-mj.com/xingheng/taskwarrior-data). It is another whole-file store, so not a model here.

**ADR tooling**
- adr-tools writes "a new, numbered ADR file" (`NNNN-title.md`) into `doc/adr` (https://raw.githubusercontent.com/npryce/adr-tools/master/README.md).
- log4brains dropped numbers because `NNNN-adr-title.md` "causes an issue during a `git merge` when two developers have created a new ADR on their respective branch". It switched to `YYYYMMDD-adr-title.md`: "there won't have conflicts anymore and the files will still be correctly sorted" (https://thomvaill.github.io/log4brains/adr/adr/20201016-use-the-adr-slug-as-its-unique-id/).
- Duplicate numbers can also merge silently: "two ADR files with the same number and different slugs never trigger a git conflict" (https://codeberg.org/bomret/superdev/issues/936).

**Jekyll / Hugo content folders**
- Jekyll names posts `YEAR-MONTH-DAY-title.MARKUP` in `_posts`, with metadata in front matter. Directories above `_posts` become categories (https://jekyllrb.com/docs/posts/).
- So the date-then-slug name is the established readable pattern, and the folder carries one grouping.

**Dendron**
- Keeps a flat folder with the hierarchy in dot-delimited filenames (`a.b.c.md`) and draws a tree view over it, because the flat folder alone is hard to browse (https://wiki.dendron.so/notes/f3a41725-c5e5-4851-a6ed-5f541054d409). It is no longer maintained (https://forum.obsidian.md/t/dendron-importer-migrate-a-dendron-vault-into-obsidian/122359.md).
- It shows that a flat folder needs either readable names or a tool to be browsable.

**GitHub itself**
- It renders a Markdown file's YAML front matter "as an horizontal table, for easier reading" (https://github.blog/news-insights/product-news/viewing-yaml-metadata-in-your-documents/).
- It recommends at most 3,000 entries per directory: "Directories containing numerous frequently modified files can significantly increase repository maintenance costs" (https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits).
- Its contents API lists at most 1,000 files per directory (https://docs.github.com/en/rest/repos/contents).

Git merges with the `ort` strategy, which "can detect and handle merges involving renames", on by default (`find-renames`) (https://git-scm.com/docs/merge-strategies). That makes a folder move safe against a branch that left the file alone.

**What they agree on:**
- Every working-tree tool that reads well on GitHub uses Markdown plus front matter with a human-readable filename (Backlog.md, kanban-md, Jekyll, GitRoot's `issues/<id>-<slug>.md` per nesbitt.io).
- The tools that use sequential numbers all pay for it in collisions (Backlog.md's cross-branch scan, kanban-md's self-healing ids, log4brains' switch).
- Archiving is a folder move (Backlog.md) or a status that stays in place (kanban-md).

### 2. Options for this board

Local facts measured on this repository:
- 626 card files since 2026-11-05, about 14 a day; 613 of them are Done or Cancelled. At that rate the flat folder passes GitHub's 1,000-file API listing in about a month and its 3,000-entry recommendation in about six.
- Titles change rarely: 2 retitles in card files since 2026-11-15, against 333 cards added.
- Branches don't write card files themselves. Of the last 60 merges, the 21 whose branch side touched `.dashboard/board` were all `origin/main` merged into a work branch, carrying main's own board commits. board-decision-5 sends every write, from a worktree too, to origin's main. So a rename on main meets a branch whose copy of that file is unchanged from the merge base, and `ort` resolves that cleanly.
- `yaml` 2.9.1 is already a dependency (package.json).

**Format**
- *JSON* (today). It parses for free and diffs line-wise. `notes` is one escaped line, so a card reads badly on GitHub and in a diff: one changed word rewrites the whole line.
- *YAML only*. Block scalars (`|`) make notes readable. GitHub shows `.yaml` as code, not as a page.
- *Markdown + front matter*. Scalar fields go in front matter, which GitHub shows as a table. Notes and comments go in the body as real Markdown, rendered on GitHub, with a line-wise diff per paragraph. This is the recommendation.
  - Cost: a writer that round-trips byte-for-byte, so an unchanged card is not rewritten. `writeBoardFolder` compares bytes, so output must be canonical: fixed key order, `yaml` stringify with fixed options.
  - The body needs a parse rule for where notes end and comments begin.

**Naming**
- *uuid* (today). Unique and stable, but unreadable.
- *Sequential number*. Readable, but collides across branches and machines. Backlog.md, kanban-md and the ADR tools above all spend code on that. Rejected.
- *Date prefix* (log4brains, Jekyll). Sorts by age and doesn't collide with a slug, but the short id people type (`e7a4e63b`) is not in the name.
- *`<id8>-<slug>.md`*. This is the recommendation.
  - The first 8 hex characters are the id the app and agents already use, so a name finds by prefix. The slug comes from the title, capped at about 60 characters.
  - A retitle is a rename (2 since 2026-11-15). The reader matches a card by the `id` in its front matter, never by its name, so a stale slug is cosmetic.
  - Two cards sharing 8 hex characters are told apart by the full id in the file. The writer falls back to the full id in the name on a clash.

**Layout**
- *Flat* (today). Mixes 12 open cards with 613 finished ones, and grows toward the limits above.
- *Per column* (`cards/doing/...`). The most readable, but every move is a rename. Columns are user-named and renamable (a rename moves every card in it), and Ship/Review/Doing moves come from the app many times a day. Rejected: churn for every move, and a column rename becomes a mass rename.
- *Open + archive by month* (`cards/` for every column but Done and Cancelled; `archive/<YYYY-MM>/` by the month the card finished). This is the recommendation.
  - `cards/` stays at the open cards, around 12-40 files, readable at a glance.
  - Each archive month holds about 400 files at today's rate, well under the limits.
  - A card moves twice in its life: into the archive at Done and, rarely, back out when its pull request closes unmerged (board-decision-6).
  - Cancelled goes to the same archive. The column is in the front matter.
- *Per month by creation*. Never moves, but does nothing for "what is open".

**Generated index (README.md)**
- It would put the board's columns as a page on GitHub. It brings the conflicts back only if two writers make it on two lines of history.
- Here it could be written only by the publish step on origin's tip (`board-publish-git.ts`), regenerated in the same commit as each card write and never replayed as a change. Since branches don't author board writes, branches would not conflict on it.
- But it is a whole-board file again, the thing board-decision-1 removed. A repository whose main refuses pushes (board-decision-5) would keep it uncommitted. And the open folder with slug names already reads as a list.
- **Not in the first step.** Add it only if the slugged `cards/` listing turns out not to be enough.

**Comments**
- *In the front matter*. They render as a cramped table cell on GitHub, so no.
- *In the body*, under a `## Comments` heading, each as `### 2026-11-08 21:36 UTC` followed by its Markdown. Comments are append-only. Two writers appending meet at the end of the file, but every comment goes through `rebaseBoardChange`'s union on origin (board-decision-5), never through a git merge. This is the recommendation.
- *One file per comment* (git-issue). Conflict-proof by construction, but triples the file count and needs a folder per card. Not needed while comments go through the replay.

### 3. Recommendation

```
.dashboard/board/
  columns.json                         unchanged
  cards/e7a4e63b-research-how-the-boards-card-files-should-be-stored.md
  archive/2026-12/911e9039-a-restart-onto-a-new-build-leaves-sudo-working.md
```

A card file:

```
---
id: e7a4e63b-8f68-49b0-a328-3d68f260f459
title: "Research: how the board's card files should be stored, named and laid out"
column: Doing
order: 2
priority: medium
parent: null
branch: ...
pullRequest: 247
createdAt: 2026-12-19T16:39:10.406Z
updatedAt: 2026-12-19T16:39:10.406Z
---
<notes, as Markdown>

## Comments

### 2026-11-08T21:36:22.243Z
<comment body>
```

**Trade-offs:**
- (a) A move into or out of Done/Cancelled is a rename. `git log` on one card needs `--follow`, and a branch that edited a card main just archived would meet a rename/modify. Git resolves that by rename detection. Branches don't edit cards today, so it should not come up.
- (b) A Markdown body needs a delimiter rule. A note containing a line `## Comments` would be read as the start of comments. Escape it on write, or end notes at the last such heading followed only by `###` timestamp headings, and test both.
- (c) The canonical writer is new code with a byte-stability test.
- (d) Every reader of the old path changes once.

**What changes**
- `src/main/board/board-files.ts` (all on-disk knowledge lives here, 167 lines):
  - `cardFileName` becomes `<id8>-<slug>.md` under `cards/` or `archive/<YYYY-MM>/`, picked from column and finish time. The finish month can come from `updatedAt` at the move into Done; a stored `finishedAt` is more stable.
  - `cardFileNames` walks both folders.
  - `storedCard` parses front matter and body.
  - `writeBoardFolder` writes the new name and removes a card's file at its old path when the name or folder changed. That is the same write-then-remove order, so a stopped write still leaves the card at least once.
  - `isCardSetAside` and `.broken` handling follow the new names.
  - Reading old `cards/<uuid>.json` stays "read forever, written never", like `board.json` in board-decision-1. A branch cut before the move that merges back with an old file in it reads correctly, and the next write converts it.
- `src/main/board/board-store.ts`: `BOARD_PATHSPECS` already globs `.dashboard/board*`, so `archive/` is covered, and the `.broken`/temporary excludes match by suffix. Card meaning and `rebaseBoardChange` are unchanged, because they work on records, not bytes.
- `card-order.ts`: unchanged.
- The board command (`board-cli.ts`, `board-cli-entry.ts`): no format knowledge, so no change, except any message that prints a card's path.
- `board-guard.ts`: matches the folder, so check that its tests cover `archive/`.
- `scripts/release-notes-step.mjs`, `scripts/board-unchanged.mjs`: read `.dashboard/board/cards/` at the last tag. They must read both the old JSON and the new Markdown at either ref, or the first release after the move lists every Done card as new.
- `ship.ts` `isBoardPath`, `create-task*.ts`: use `BOARD_FOLDER_PATH`, so no change.
- Tests: `board-files.test.ts` gains the two real-git-merge proofs for the new layout. One: two branches each archiving a different card merge clean. Two: a branch with the old `<uuid>.json` untouched merges with main's migration clean. Plus a round-trip byte-stability test, and the `## Comments` delimiter case.
- Docs:
  - Amend board-decision-1, with an id from `docs next-id board decision`, for names, format and archive. Say why per-column folders and the index were not taken.
  - `docs/board/README.md` lines 475 and 505 name `cards/<id>.json`.
  - `docs/workflow/README.md:164` and `docs/workflow/decisions.md:140` for the release notes.
  - The comment at the top of `board-files.ts`.

**Migration, without breaking branches in flight**
1. Ship the reader for both formats first, in its own release. Every machine and worktree then reads either, before anything writes the new one.
2. The first write by the new build converts every card at once, in one commit on origin's main via the existing publish, like the `board.json` move: write the new files, then delete the old ones.
3. Branches already in flight hold `cards/<uuid>.json` unchanged from their merge base, so merging main into them, or them into main, takes main's deletions and additions cleanly.
4. The one conflict case is a branch that edited an old card file itself, which board-decision-5 refuses in worktrees. It would meet a modify/delete, resolved by dropping the branch's copy and redoing the change with `board`. The same recipe board-decision-1 gives for `board.json`.
5. Other projects the app has opened convert on their next board write, the same way.

**Runner-up: JSON, renamed and archived.**
- Same names and folders, still `.json`. No new parser or writer; only naming, folders and the migration.
- It fixes the GitHub folder listing and the growth toward 1,000/3,000 files. A card page stays escaped JSON, which was half the complaint.
- Choose it if the Markdown round-trip looks too risky for the board's two writers.
