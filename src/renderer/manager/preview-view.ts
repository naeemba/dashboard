import { groupOpenings, type ProjectMember } from '../../shared/manager/manager';
import type { Preview } from './preview';

export type PreviewPanel = {
  element: HTMLElement;
  // `focus` is the item the keyboard is on, or null while it is on the list.
  draw(preview: Preview | null, focus: number | null, hint: string): void;
};

// A row of names over the rows under it, a span each so the stylesheet sizes the names and not the
// row. Not a row the keys or a click can land on.
export function columnNames(className: string, names: readonly string[]): HTMLElement {
  const item = document.createElement('li');
  item.className = className;
  item.setAttribute('role', 'presentation');
  item.append(...names.map((text) => {
    const cell = document.createElement('span');
    cell.textContent = text;
    return cell;
  }));
  return item;
}

// The name over a project's panes and over its worktrees, which take no key and no click.
const GROUP_NAMES: Record<ProjectMember['kind'], string> = { pane: 'Terminals', worktree: 'Worktrees' };

// The column beside the manager's list: the selected line's detail, which preview.ts decides. A click
// on an item moves the keyboard there and does what Enter does there (conventions-rule-1).
export function createPreviewPanel(onPick: (index: number) => void): PreviewPanel {
  const element = document.createElement('section');
  element.className = 'manager-panel manager-preview';
  const heading = document.createElement('h2');
  const text = document.createElement('pre');
  text.className = 'manager-tail';
  const items = document.createElement('ul');
  items.className = 'manager-list';
  const hint = document.createElement('p');
  hint.className = 'manager-muted manager-preview-hint';
  element.append(heading, text, items, hint);
  // The timer redraws every half minute; an unchanged preview is left alone, so text someone selected
  // in it to copy stays selected.
  let drawn = '';
  return {
    element,
    draw(preview, focus, hintText) {
      const key = JSON.stringify([preview?.heading, preview?.lines, preview?.items, focus, hintText]);
      if (key === drawn) return;
      drawn = key;
      element.hidden = preview === null;
      if (preview === null) return;
      heading.textContent = preview.heading;
      text.textContent = preview.lines.join('\n');
      text.hidden = preview.lines.length === 0;
      const openings = groupOpenings(preview.members);
      items.replaceChildren(...preview.items.flatMap((itemText, index) => {
        const item = document.createElement('li');
        item.textContent = itemText;
        item.classList.toggle('highlighted', index === focus);
        item.addEventListener('click', () => onPick(index));
        if (!openings.has(index)) return [item];
        return [columnNames('manager-group', [GROUP_NAMES[preview.members[index].kind]]), item];
      }));
      items.querySelector('.highlighted')?.scrollIntoView({ block: 'nearest' });
      hint.textContent = hintText;
      hint.hidden = preview.items.length === 0;
    },
  };
}
