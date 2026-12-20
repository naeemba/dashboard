---
id: 6c596880-6b2c-411c-9857-62c4880ec17d
title: Shell guards read the line with a real shell parser instead of hand-rolled word splitting
column: Done
order: 474
priority: low
parent: null
branch: shell-guards-read-the-line-with-a-real-shel
pullRequest: 558
createdAt: 2026-12-04T14:01:06.136Z
updatedAt: 2026-12-06T12:50:35.693Z
finishedAt: 2026-12-06T12:50:35.693Z
---

Follow-up from PR #542 (security review, left open): hook-answer.ts:75 treats any whitespace as a word break where bash splits only on space, tab and newline, so x<form feed>#rm ~/.claude/x reads as a comment but runs; $'...' ANSI-C quoting is not recognised (\' inside does not close it). These follow #533, #536, #542, each closing more gaps in the hand-rolled reader (quotes inside words, escapes, continuations, quoted verbs). Evaluate replacing the reader with a maintained bash parser (e.g. tree-sitter-bash or an existing npm bash AST parser) so word splitting, quoting and comments match bash by construction; keep the guards' decisions as they are, fed from the parsed tree. If a parser is too heavy for the hook's start time, fix the two gaps above by hand with tests. Measure the hook's added time either way.

<!-- comment 2026-12-06T12:02:01.944Z -->

Parser evaluation, timed in node: tree-sitter-bash adds about 21 ms per hook call and reads `x<form feed>#rm` as a comment too, the same gap this card names. sh-syntax (mvdan/sh as wasm) adds 55-75 ms, is 4.4 MB and async only. So both gaps are fixed by hand in hook-answer.ts (workflow-decision-19), adding about 8 µs per line. The cleanup review found readers outside the shared loops still reading words their own way. Left for a follow-up: (1) pastWrappers cuts at \s and dequotes \S+ pieces, so `env X='a b' rm -rf ~/.claude` is not read (true before this change too); (2) the find -exec end regex knows only \; ';' ";", so `-exec rm {} $';'` gives no nested command; (3) `\s-delete`, `\s-fprint` (hook-answer.ts) and `-a\s+["']?Dashboard` (running-app-guard.ts) match the raw line, so `$'-delete'` is missed. The fix for each is to read them from the words of invocation/wordsOf.

<!-- comment 2026-12-06T12:03:35.407Z -->

Pull request #558 opened: Shell guards cut words at bash's blanks and read $'…' as bash does https://github.com/naeemba/dashboard/pull/558

<!-- comment 2026-12-06T12:31:39.568Z -->

Review loop converged in 3 rounds, CI green on e345a759: ready to merge. R1 fixed 4 of 5 findings and rejected 1 as out of scope (raw-line readers that predate the PR, now named as not covered in the docs). R2 fixed the sh -c body read: every o/O in a flag cluster takes the next word (-eo pipefail, -co) and a lone - is pinned with a test. R3 found nothing. Still open from comment #1: pastWrappers, the end of find -exec, and the raw-line -delete/-fprint and running-app-guard matches.

<!-- comment 2026-12-06T12:50:35.657Z -->

Pull request #558 merged: Shell guards cut words at bash's blanks and read $'…' as bash does https://github.com/naeemba/dashboard/pull/558
