---
id: 77a09788-22e7-4788-8ddf-de91264a791c
title: The board reads cards stored as Markdown with YAML front matter, beside today's JSON (reader only, nothing writes it yet)
column: Done
order: 16.940298507462686
priority: high
parent: null
branch: the-board-reads-cards-stored-as-markdown-wi
pullRequest: 658
createdAt: 2026-12-19T18:29:58.647Z
updatedAt: 2026-12-19T20:40:24.525Z
finishedAt: 2026-12-19T20:40:24.525Z
---

Step 1 of 2 of the board file redesign. The research and its reasoning are the first comment on card e7a4e63b; read it first. The owner approved it, with this bar: clean, carefully designed, no flaws.

Target format, written by step 2 and read by this step:
- Path: `.dashboard/board/cards/<id8>-<slug>.md` for open cards, and `.dashboard/board/archive/<YYYY-MM>/<id8>-<slug>.md` for Done and Cancelled, by the month each card finished. The reader matches a card by the `id` in its front matter, never by its file name.
- Front matter: every scalar field of the card (id, title, column, order, priority, parent, branch, pullRequest, createdAt, updatedAt, and any other field the card type has today), parsed with the `yaml` dependency already installed.
- Body: the notes, then each comment. The notes and comments are opaque text, never parsed as Markdown. They are split only on a fixed marker line that can't occur by accident, e.g. `<!-- comment 2026-12-19T16:45:00.956Z -->` on its own line. That marker is invisible on GitHub. Specify how a note or comment that itself contains such a line is escaped, and test it. The research's `## Comments` heading was rejected for exactly this collision.

This step:
- All format knowledge stays in src/main/board/board-files.ts (board-rule-1). board.ts, board-store.ts, card merging (rebaseBoardChange) and the board command work on records and must not change.
- readBoardFolder reads both layouts and both formats: old `cards/<uuid>.json` forever, and the new .md in `cards/` and `archive/*/`. Writing stays JSON in this step, so an older build on another machine never meets a file it can't read before step 2 ships.
- Put the serializer in this step too, but leave it unused by the writer: a pure `cardToMarkdown(card)` / `cardFromMarkdown(text)` pair, canonical (fixed key order, fixed yaml options), so the same card always gives the same bytes.
- Tests, the bar for this change:
  - Round trip over every real card in the repository's .dashboard/board/cards: JSON → record → markdown → record must deep-equal, and markdown → record → markdown must be byte-identical.
  - Edge cases: an empty note, a note and a comment containing the marker line, front-matter-like '---' lines in a note, unicode and right-to-left text, CRLF, a trailing newline or none, a title with quotes and colons, and null and absent fields.
  - The reader with a folder holding both formats, the same id present in both formats (define which wins and why), and a broken .md that is set aside like a broken .json.
- scripts/release-notes-step.mjs and scripts/board-unchanged.mjs read cards at a git ref. Make them read both formats and both folders now, so step 2 doesn't make the first release list every Done card as new.
- Docs: a new board decision id from `docs next-id board decision` that amends board-decision-1 (format, naming, archive, the marker rule, and why per-column folders and a generated index were not taken), plus the board README.
- A follow-up card exists for step 2; don't do its writing or conversion here.

<!-- comment 2026-12-19T18:58:18.347Z -->

Pull request #658 opened: The board reads cards stored as Markdown with YAML front matter, beside JSON https://github.com/naeemba/dashboard/pull/658

<!-- comment 2026-12-19T19:17:13.508Z -->

Review loop converged in 1 round, ready to merge. 5 low/nit findings all fixed (release.yml cards step now fails on a node error; set-aside .md.broken prefix match needs the trailing dash; comments naming the wrong job/reader corrected; file suffixes spelled only in card-file.mjs; shadowing variable renamed). Nothing left open; CI green on the head commit. No change to what the card asked for or its design.

<!-- comment 2026-12-19T20:40:24.495Z -->

Pull request #658 merged: The board reads cards stored as Markdown with YAML front matter, beside JSON https://github.com/naeemba/dashboard/pull/658
