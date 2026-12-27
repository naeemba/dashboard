import { icon, type IconName } from '../app/icons';
import type { DrawerRow } from './drawer-rows';
import { fileLook } from './file-icons';
import { commentRowText, type HeadRow, type RowChange } from './explorer-changes';

// How Explorer draws a branch's rows; what they say is explorer-changes.ts's.

// `split` is the diff panel's own (diff-panel-rows.ts).
type HeadLook = Omit<HeadRow, 'kind'> & { kind: HeadRow['kind'] | 'split' };
const HEAD_ICONS: Record<HeadLook['kind'], IconName> = { place: 'branch', pull: 'pullRequest', only: 'filter', send: 'comments', code: 'editor', split: 'split' };

export function fileIcon(name: string): HTMLElement {
  const look = fileLook(name);
  const element = icon(look.icon);
  if (look.colour) element.style.color = `var(--${look.colour})`;
  return element;
}

export function fillHeadRow(item: HTMLElement, row: HeadLook, name: HTMLElement, detail: HTMLElement): void {
  item.classList.add('drawer-head', `drawer-head-${row.kind}`);
  name.textContent = row.name;
  detail.textContent = row.detail;
  item.append(icon(HEAD_ICONS[row.kind]), name, detail);
}

export function fillCommentRow(item: HTMLElement, { comment, loose }: Extract<DrawerRow, { kind: 'comment' }>, name: HTMLElement, detail: HTMLElement): void {
  const text = commentRowText(comment, loose);
  item.classList.add('drawer-comment');
  item.classList.toggle('sent', comment.sent === true);
  item.title = comment.text;
  name.dir = 'auto';
  name.textContent = text.name;
  detail.textContent = text.detail;
  item.append(icon('comments'), name, detail);
}

// A changed file's line counts and letter at the end of its row, its name in the letter's colour; a folder
// with a change under it is coloured alone.
export function markChanged(item: HTMLElement, { status, letter, counts }: RowChange): void {
  item.classList.add('changed', `changed-${status}`);
  if (letter === '') return;
  const detail = document.createElement('span');
  detail.className = 'drawer-detail drawer-change';
  detail.title = { added: 'Added on this branch', modified: 'Modified on this branch', deleted: 'Deleted on this branch' }[status];
  const lines = document.createElement('span');
  lines.textContent = counts;
  const mark = document.createElement('span');
  mark.className = 'drawer-change-letter';
  mark.textContent = letter;
  detail.append(lines, mark);
  item.append(detail);
}
