import type { OpenProjects } from '../app/bridge';
import type { PullRequestStatus } from '../board/pull-request-status';

// What Explorer shows of a branch: where it can stand, what the branch changed against its base, and one
// file's diff (drawer-decision-14). Main reads each from git (branch-changes.ts), the drawer draws them.

// A folder Explorer can show: the project's own checkout, first, or a worktree of its repository. `panes`
// is the page's worker panes standing in it, by id, so the one focused picks its own.
export type ExplorerPlace = { path: string; branch: string; checkout?: true; panes: string[] };

// Only three: a rename is a deletion and an addition.
export type ChangeStatus = 'added' | 'modified' | 'deleted';

// `name` is the path from the folder shown, as an Explorer row's. A binary file counts no lines.
export type ChangedFile = { name: string; status: ChangeStatus; added: number; removed: number };

// `base` is what the branch is compared with, `origin/main`, or `HEAD` in a repository with no remote:
// then only what is not committed shows. `branch` is empty on a detached HEAD.
export type BranchChanges = { branch: string; base: string; files: ChangedFile[] };

// The branch's open pull request, with the glyph its card carries.
export type BranchPullRequest = { number: number; url: string; status: PullRequestStatus | null };

// A file's changes as git prints them, or why there is nothing to draw.
export type ChangeDiff = { patch: string; branch: string } | { unshown: string };

// Where a person's comments went (pane.comment): the worker they were typed to, with its project's name when
// it is on another page, the pane opened on them with the list that has it on, or, both null, nowhere yet:
// no agent is in that folder.
export type CommentReply = { pane: string | null; project?: string; opened: { index: number; open: OpenProjects } | null };

export function changeTotals(files: readonly ChangedFile[]): { added: number; removed: number } {
  return files.reduce((sum, file) => ({ added: sum.added + file.added, removed: sum.removed + file.removed }), { added: 0, removed: 0 });
}

const STATUSES: Record<string, ChangeStatus> = { A: 'added', D: 'deleted' };

// `git diff --raw --numstat -z --no-renames`: every file's status first, `:<modes and hashes> M`, then its
// name, and after them every file's `<added>\t<removed>\t<name>`, `-` for both in a binary one. A status
// that is neither A nor D (modified, a changed type, a merge's conflict) reads as modified.
export function parseChanges(output: string): ChangedFile[] {
  const files = new Map<string, ChangedFile>();
  const fields = output.split('\0');
  for (let index = 0; index < fields.length; index += 1) {
    const field = fields[index];
    if (field.startsWith(':')) {
      const name = fields[index += 1] ?? '';
      const status = STATUSES[field.slice(field.lastIndexOf(' ') + 1)] ?? 'modified';
      if (name !== '') files.set(name, { name, status, added: 0, removed: 0 });
      continue;
    }
    const [added, removed, ...rest] = field.split('\t');
    const file = files.get(rest.join('\t'));
    if (file === undefined) continue;
    file.added = Number(added) || 0;
    file.removed = Number(removed) || 0;
  }
  return [...files.values()];
}

// One line of a diff, with its number in the file before and after; a line on one side only has one.
export type NumberedLine = { kind: 'same' | 'added' | 'removed'; before?: number; after?: number; text: string };
export type Hunk = { header: string; lines: NumberedLine[] };

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

// A unified diff of one file as its hunks. Each hunk is read by the line counts its header gives, never by
// how a line looks: a removed `-- note` prints as `--- note`, which a reader of prefixes takes for the
// file's header. A hunk that ends short of its counts is filled with blank lines, since the git runner
// drops the blank ones a diff ends on.
export function parseDiff(patch: string): Hunk[] {
  const hunks: Hunk[] = [];
  const lines = patch.split('\n');
  let index = 0;
  while (index < lines.length) {
    const header = lines[index];
    const found = HUNK.exec(header);
    index += 1;
    if (found === null) continue;
    let before = Number(found[1]);
    let after = Number(found[3]);
    const endBefore = before + Number(found[2] ?? 1);
    const endAfter = after + Number(found[4] ?? 1);
    const hunk: Hunk = { header, lines: [] };
    while (before < endBefore || after < endAfter) {
      const line = lines[index] ?? ' ';
      index += 1;
      const text = line.slice(1).replace(/\r$/, '');
      if (line.startsWith('\\')) continue;
      if (line.startsWith('-')) hunk.lines.push({ kind: 'removed', before: before++, text });
      else if (line.startsWith('+')) hunk.lines.push({ kind: 'added', after: after++, text });
      else hunk.lines.push({ kind: 'same', before: before++, after: after++, text });
    }
    hunks.push(hunk);
  }
  return hunks;
}

// An untracked file as the diff that adds it, for git has none.
export function addedPatch(text: string): string {
  if (text === '') return '';
  const lines = text.replace(/\n$/, '').split('\n');
  return [`@@ -0,0 +1,${lines.length} @@`, ...lines.map((line) => `+${line}`)].join('\n');
}
