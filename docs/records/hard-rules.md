# Records: hard rules

Each entry says what breaking the rule looks like.

## records-rule-1: A layout step that has shipped is never edited

`LAYOUT_STEPS` is only added to. The file counts the steps it has had, so an edit
to step 1 reaches new installs and nobody else.

What breaking it looks like: a column is added inside step 1's `CREATE TABLE`.
Every test passes and a fresh demo works, since both start from no file. On the
computer of everyone who already ran the app, step 1 is done and is not run
again, and the first write says `table events has no column named ...`.

Held by the snapshot in `src/main/records/open-records.test.ts`: a diff that
changes a line of it, rather than adding one at the end, breaks this rule.
