// The text of /adopt-docs, which install-skills.ts writes to ~/.claude/skills/adopt-docs/SKILL.md.
// Written from this repository's own docs/ as the worked example: when the pattern here changes,
// this text changes with it (docs/skills/README.md).
export const ADOPT_DOCS_SKILL = `---
name: adopt-docs
description: Move this repository's docs into the docs/<feature>/ pattern (README, hard rules, decisions, history), add the docs rule to CLAUDE.md, and open one pull request
---

Move this repository's documentation into the feature docs pattern, then open
one pull request with the change. Docs only, plus the one \`.gitattributes\` line
in step 4: never change code, other config, tests or the board, even where the
repository's own \`CLAUDE.md\` says to move a card first.

## The pattern

    docs/README.md                 the index: one row per feature, one line each
    docs/<feature>/README.md       what it is, its files, its scenarios, open questions
    docs/<feature>/hard-rules.md   rules whose breaking was seen, and what it looked like
    docs/<feature>/decisions.md    settled questions, with why, when and which pull request
    docs/<feature>/history.md      one dated line per merged change

- A feature is a part of the product a person would name: "the board", "sign-in",
  "billing", "the importer". Find them by folder and by what the code does, not
  by file type. Five to fifteen is usual, fewer in a small repository; one per top-level folder is
  usually too many or too few.
- Every tracked file outside \`docs/\` and \`.dashboard/\` is claimed by exactly
  one feature, in that feature's README under \`## Files\`: source, config,
  build files, lockfiles and assets alike. Generated files are claimed by their
  folder (\`drizzle/\`), not one by one. Tests sit beside what they test. A
  cross-cutting folder claims files only when no feature owns them.
- \`hard-rules.md\`, \`decisions.md\` and \`history.md\` exist only once they have
  a first entry. Never write an empty one or a placeholder.
- Every rule and decision has a stable id, \`<feature>-rule-N\` and
  \`<feature>-decision-N\`, numbered from 1 and never renumbered.
- Rules that hold for every feature (code style, naming, workflow) go in a
  cross-cutting folder such as \`docs/conventions/\` or \`docs/workflow/\`, listed
  under a \`## Cross-cutting\` heading in the index.

## 1. Stop if it is already done

The checkout you start in may be on someone's branch with work in progress.
Leave it exactly as it is, and judge the repository by its default branch, not
by that checkout.

\`<default branch>\` is what \`git symbolic-ref --short refs/remotes/origin/HEAD\`
names (without \`origin/\`), else \`main\`, else \`master\`. First:

    git fetch origin
    git ls-remote --heads origin docs/adopt-docs
    git branch --list docs/adopt-docs

Either one printing a branch means an earlier run: print
"earlier run: docs/adopt-docs exists" and stop.

Then read \`git show origin/<default branch>:docs/README.md\` and
\`git show origin/<default branch>:CLAUDE.md\`. If the first is an index of
\`docs/<feature>/README.md\` folders and the second already says a change to a
feature's files changes its docs, print "already in the docs pattern" and stop.
No branch, no pull request.

## 2. Work in a worktree of your own

Every shell command you run starts a fresh shell: a variable set in one is
empty in the next, and a \`cd\` carries over only when it ends inside the
working directory. So the worktree gets a fixed path, written out in full every
time. Run:

    pwd && pwd -P && git rev-parse --show-toplevel

If the last two lines differ, print "start the session at the repository's top
level" and stop: from a subfolder the worktree is outside the working
directory, and the move into it below would not carry over. (\`pwd -P\` and git
both read links, so a checkout reached through one is not a subfolder.)
Otherwise call the first path, the one the session's working directory is
named by, \`<checkout>\`, and \`<checkout>/.adopt-docs\` \`<worktree>\`
(\`/home/me/app/.adopt-docs\`, say). It sits inside the working directory, so
writing there asks no permission, and outside \`.git\`, which is guarded more
strictly than any other path. Print it once, then write the literal path
wherever \`<worktree>\` appears below, never a shell variable:

    git worktree add --no-track -b docs/adopt-docs <worktree> origin/<default branch>
    mkdir -p "$(git rev-parse --git-path info)" && echo /.adopt-docs/ >> "$(git rev-parse --git-path info/exclude)"

Both run in the checkout you started in. The second line hides the folder from
that checkout: without it, a \`git add .\` there commits the worktree as an
embedded repository on someone's branch. Write the line with that one shell
command, never by editing a file under \`.git\`. It is the only mark this run
leaves in that checkout, and it stays after step 8.

Then move into the worktree with a lone \`cd <worktree>\`, which carries over
because the worktree is inside the working directory; a hook refuses an edit of
a file in another worktree than the one the session is in.

\`--no-track\`, so no later push can land on the default branch. Everything
below happens in that worktree: every git command is \`git -C <worktree> ...\`,
every other command (\`gh\`, \`glab\`, a check script) is
\`cd <worktree> && ...\` in the same command, and every file is read, written
or edited by its absolute path under \`<worktree>\`. A command with neither
runs where the session is, which after the \`cd\` is the worktree; the \`-C\`
and the \`cd <worktree> &&\` keep it there where a \`cd\` does not carry over.

## 3. Read before writing

- Every file in \`docs/\`, the \`README.md\`, \`CLAUDE.md\` (and \`AGENTS.md\` or
  whatever \`CLAUDE.md\` links to or imports with \`@\`), and any other Markdown
  outside \`node_modules\`.
- The source tree: folders, entry points, routes, the schema, what each module
  exports. Enough to say what each feature does and which files are its.
- History: \`git -C <worktree> log --merges --first-parent --format='%ad %s' --date=short\`
  (the worktree is on the default branch), and the merged pull requests (\`gh pr list --state merged
  --limit 200 --json number,title,mergedAt,body\`, or \`glab mr list --merged\`
  on GitLab), and the commits pushed straight to the default branch
  (\`git -C <worktree> log --first-parent --no-merges\`). Commit messages and pull request
  bodies are where decisions and rules come from. A pull request's body can be
  overtaken by a later commit in it: its final diff is what was decided.

## 4. Write each feature's folder

**README.md**, in this order:

    # <Feature>

    <What it is, for someone who has never seen it. A paragraph or two.>

    ## <How it works, as many sections as it needs>

    ## Files

    Folders: \`src/billing/\`.     (leave this line out when it has no folder)

    - <what this group does>: \`invoice.ts\`, \`invoice.test.ts\`

    ## Scenarios

    - Given <state>, when <action>, then <outcome>.

    ## Open questions

Scenarios are the behaviour the code shows today, read from the code and its
tests. Do not invent a scenario the code does not do. Open questions are gaps
you found (a TODO, a known bug, two parts that disagree); leave the heading out
when there are none.

**hard-rules.md**, only for a rule whose breaking was seen: a fix commit or pull
request that names what went wrong, or a "never"/"always" comment that says what
happened. A rule in \`CLAUDE.md\` with no such record stays a one-liner there,
with no entry. A comment saying what *would* happen is not a seen breaking. Each
entry says what happens to a person when it is broken, not the mechanism, and
each one gets a one-line rule in \`CLAUDE.md\` (step 7), unless a test, lint
or CI step holds it and the entry names that check:

    # <Feature>: hard rules

    The one-line rule is in \`CLAUDE.md\`, or the entry names the check that holds it; this is what breaking it looked like.

    ## <feature>-rule-1: <the rule in a few words>

    <What it guards, and what someone saw when it broke: "a card moved on the
    command line came back with no date, and the board said it was never
    made.">

**decisions.md**, for questions that were settled: an option weighed and
turned down, a "we chose X over Y" in a pull request or commit. Give the merge
date and the pull request, or the commit's date and short hash for a direct
push. Never invent a reason; if the
history says what was chosen but not why, write only what was chosen.

    # <Feature>: decisions

    Settled questions. Read the entry before re-litigating it.

    ## <feature>-decision-1: <the decision in a few words>

    <What was decided, what it was weighed against, why.> (2026-03-14, #42)

**history.md**, one line per merged change that touched the feature, oldest
first: each merged pull request by its merge date, each direct push by its
commit date and short hash. These lines are written after the fact, so they name
their pull request; a line a change adds for itself from now on is written in
its own commit before the pull request opens, and names none:

    # <Feature>: history

    One line per merged change: date and why.

    - 2026-03-14 #42 — <why, in one line> (<feature>-decision-1)
    - 2026-04-02 — <why, in one line> (<feature>-rule-2)

Two pull requests that each append a line to the same \`history.md\` conflict on
it, so the history files merge with git's union driver, which keeps both lines.
Add this line to \`.gitattributes\` at the root, creating the file if it is
missing, unless a line there already gives \`docs/**/history.md\` a merge driver:

    docs/**/history.md merge=union

A \`.gitattributes\` this creates is claimed like any other config file, under
\`## Files\` of the feature or cross-cutting folder that owns the repository's
tooling.

## 5. Move what is already there

Every existing doc either moves into a feature (or a cross-cutting folder) or
stays where it is. Nothing is lost:

- Move with \`git -C <worktree> mv\` to the feature's \`README.md\` when a whole file belongs to
  one feature, then reshape it, moving its settled questions out to
  \`decisions.md\`. Text that splits across features is copied into each, word
  for word, in a commit of its own before the commit that reshapes it, so the
  diff shows nothing was dropped.
- Every fact, rule, example and link in the old docs is somewhere in the new
  ones. Rewording is fine; dropping is not. Check it section by section against
  the old file before committing.
- Specs, plans, research and design notes that are inputs rather than the
  record go to \`docs/<feature>/\` if they belong to one, else stay where they
  are, listed in the index as inputs.
- A doc you cannot place stays exactly where it is. Never delete a doc you
  cannot place. List each one in the pull request.
- Fix every link and every backticked path the move broke, in the docs, the
  \`README.md\` and \`CLAUDE.md\`. A code comment or a board card naming a moved
  doc stays as it is: list each one in the pull request as a follow-up.

## 6. Write the index

\`docs/README.md\`:

    # Docs

    One folder per feature. Each feature's \`README.md\` lists the files it owns,
    what it does, its acceptance scenarios and open questions; \`hard-rules.md\`,
    \`decisions.md\` and \`history.md\` appear with their first entry. A file is
    claimed by one feature only, in that feature's README.

    Every rule and decision has a stable id, \`<feature>-rule-N\` and
    \`<feature>-decision-N\`, never renumbered. History lines, pull requests and
    commits cite the id.

    A change's history line goes in the change's commit, before its pull request
    is opened: the date and why, with no pull request number, which nobody has
    yet. \`git log\` finds the pull request that merged it.

    A hard rule's one line is in \`CLAUDE.md\`, unless its entry names the test,
    lint or CI step that holds it.

    ## Features

    | Feature | What it is |
    |---|---|
    | [billing](billing/README.md) | <one line> |

then \`## Cross-cutting\` if there is any (same table), then \`## Inputs\`: one
line per spec, plan or research file or folder left as an input.

## 7. Add the docs rule to CLAUDE.md

Create \`CLAUDE.md\` at the root if it is missing. Edit the file it links to or
imports when it is a link or an \`@\` import. Near the top, under the title:

    Feature docs live in \`docs/\`; a change to a feature's files changes its docs
    in the same PR. \`docs/README.md\` is the index. Each rule below names the id of
    the entry saying what breaking it looked like, in
    \`docs/<feature>/hard-rules.md\`; settled questions are in each feature's
    \`decisions.md\`. Read the entry before arguing with a rule. To update a
    feature's docs, grep its README for what changed and read a rule or decision
    by its id, never a whole README or \`decisions.md\`. Ask a new rule or
    decision its id before writing it:
    \`node "$DASHBOARD_COMMAND" docs next-id <feature> <decision|rule>\` prints
    the next one free on the base branch and in the open pull requests.

Then end each rule already in \`CLAUDE.md\` that now has a hard-rules entry
with its id in brackets: \`(billing-rule-1)\`, and add a one-line rule, with its
id, for each hard-rules entry \`CLAUDE.md\` did not have yet. Keep every existing
rule's wording, with or without an id; \`CLAUDE.md\` stays the one-line rules,
the docs hold the why.

## 8. Check, commit, open the pull request

- Every source file is claimed by one feature, and only one. List any you left
  unclaimed in the pull request.
- Every link and \`#anchor\` in \`docs/\`, \`README.md\` and \`CLAUDE.md\`
  resolves: write a small script that checks each one, rather than eyeballing.
- \`git -C <worktree> diff --stat origin/<default branch>\` shows only Markdown and
  \`.gitattributes\`.
- Commit in a few pieces (the moves, the new folders, the index and
  \`CLAUDE.md\`), push with \`git -C <worktree> push -u origin docs/adopt-docs\`, and open
  the pull request with \`cd <worktree> && gh pr create\` (or \`glab mr create\`). The body says which
  features there are, what moved where, every doc left unplaced and why, every
  file left unclaimed, and every code comment or card still naming a moved doc.
  Do not merge.
- Remove your worktree with \`cd <checkout> && git worktree remove <worktree>\`,
  \`<checkout>\` being the path \`pwd\` printed in step 2; the branch stays, and so does the \`/.adopt-docs/\` exclude line.

Print the pull request's URL and stop.
`;
