import type { BranchChanges, ChangedFile } from '../../shared/drawer/changes';
import { caselessKey } from '../keys/shortcuts';
import { headRows, type BranchView, type HeadRow } from './explorer-changes';

// What the diff panel lists over its diffs, and what a key does there (drawer-decision-15). diff-panel.ts puts it
// on screen; every rule with a branch is here.

// Explorer's rows on the branch, with how the diffs are drawn in the place of what the tree lists, then the
// changed files.
export type PanelRow = Omit<HeadRow, 'kind'> & { kind: Exclude<HeadRow['kind'], 'only'> | 'split' } | { kind: 'file'; file: ChangedFile };

export function panelRows(view: BranchView, split: boolean): PanelRow[] {
  const head = headRows(view).map(({ kind, name, detail }): PanelRow => (
    kind === 'only' ? { kind: 'split', name: split ? 'Show one column' : 'Show old and new side by side', detail: split ? 'split' : 'unified' } : { kind, name, detail }
  ));
  return [...head, ...panelFiles(view.changes).map((file) => ({ kind: 'file' as const, file }))];
}

// By name, as the list and the diffs under it both read: git's own order has the new files last.
export function panelFiles(changes: BranchChanges | null): ChangedFile[] {
  return [...(changes?.files ?? [])].sort((one, other) => one.name.localeCompare(other.name));
}

// What tells one row from another as the list is drawn again.
export const panelRowKey = (row: PanelRow | undefined): string => (row === undefined ? '' : row.kind === 'file' ? `file:${row.file.name}` : row.kind);

// Where the highlight is once the list is drawn again: on the row it was on, else on the first file,
// past the rows over them, so Enter on a panel just opened is a diff's.
export function panelHighlight(rows: readonly PanelRow[], kept: string): number {
  const at = rows.findIndex((row) => panelRowKey(row) === kept);
  return at !== -1 ? at : Math.max(0, rows.findIndex((row) => row.kind === 'file'));
}

// Why there is no diff to read, or null when there is one. `isRead` is whether git has answered at all.
export function panelEmpty(changes: BranchChanges | null, isRead: boolean): string | null {
  if (!isRead) return 'Reading what the branch changed';
  if (changes === null) return 'Git does not track this folder, so there is nothing to compare';
  return changes.files.length > 0 ? null : `Nothing changed on ${changes.branch || 'this commit'} against ${changes.base}`;
}

// The file after `name`, or before it, or undefined past either end: a diff read to its end goes on into the
// next one's.
export function neighborFile(files: readonly ChangedFile[], name: string, step: 1 | -1): string | undefined {
  const at = files.findIndex((file) => file.name === name);
  return at === -1 ? undefined : files[at + step]?.name;
}

// What VS Code opens: the file of the diff the keys are in at its line, else the row's, else the folder alone.
export function codeFile(reading: { name: string; line: number | null } | undefined, row: PanelRow | undefined): { name: string | null; line: number | null } {
  return reading ?? { name: row?.kind === 'file' ? row.file.name : null, line: null };
}

type Placed = { top: number; height: number };

// How far to scroll to leave the file being read where it was, once it has another height: one scrolled into
// is as far into it, by its share, as before. `sight` is the top of what is in sight.
export function scrollToKeep(sight: number, before: Placed, after: Placed): number {
  const into = sight - before.top;
  return after.top - sight + (into > 0 ? (into / before.height) * after.height : into);
}

export type PanelListKey = 'next' | 'previous' | 'act' | 'diff' | 'split' | 'send' | 'leave' | 'ignore';

// What an unmodified key does in the list; the panel hands a modified one back before asking (keys-rule-1).
export function panelListKey(key: string): PanelListKey {
  switch (caselessKey(key)) {
    case 'ArrowDown': return 'next';
    case 'ArrowUp': return 'previous';
    case 'Enter': return 'act';
    case 'Tab': return 'diff';
    case 't': return 'split';
    case 's': return 'send';
    case 'Escape': return 'leave';
    default: return 'ignore';
  }
}
