import './feedback-queues.css';
import type { Action } from '../../shared/keys/actions';
import type { Mode } from '../../shared/keys/modes';
import { clampIndex } from '../../shared/app/clamp-index';
import { MORE_SECTIONS } from '../../shared/manager/manager-sections';
import { icon, MODE_GLYPHS } from '../app/icons';
import { isActionOf } from '../keys/action-of';

export type MoreView = {
  element: HTMLElement;
  focus(): void;
  runAction(action: Action): void;
};

// The manager's More tab: the sections with no tab of their own, a row each, drawn as the queues'
// rows are. Enter or a click opens the one selected.
export function createMoreView(onOpen: (mode: Mode) => void): MoreView {
  const element = document.createElement('div');
  element.className = 'view view-more';
  element.tabIndex = -1;
  let selected = 0;
  const list = document.createElement('ul');
  list.className = 'queues-list';
  const rows = MORE_SECTIONS.map(({ name, mode, about }, at) => {
    const row = document.createElement('li');
    row.className = 'queues-row';
    const body = document.createElement('div');
    body.className = 'queues-body';
    const title = document.createElement('p');
    title.className = 'queues-first';
    title.textContent = name;
    const meta = document.createElement('p');
    meta.className = 'queues-meta';
    meta.textContent = about;
    body.append(title, meta);
    row.append(icon(MODE_GLYPHS[mode]), body);
    row.addEventListener('click', () => {
      select(at);
      onOpen(mode);
    });
    return row;
  });
  list.append(...rows);
  element.append(list);

  function select(at: number): void {
    selected = clampIndex(at, rows.length - 1);
    rows.forEach((row, index) => row.classList.toggle('highlighted', index === selected));
    rows[selected].scrollIntoView({ block: 'nearest' });
  }
  select(0);

  return {
    element,
    focus: () => element.focus(),
    runAction(action) {
      if (!isActionOf(action, 'more')) return;
      switch (action.kind) {
        case 'more-select': return select(selected + (action.direction === 'up' ? -1 : 1));
        case 'more-open': return onOpen(MORE_SECTIONS[selected].mode);
        default: return action satisfies never;
      }
    },
  };
}
