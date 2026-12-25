import type { Action } from '../../shared/keys/actions';
import type { Mode } from '../../shared/keys/modes';
import { clampIndex } from '../../shared/app/clamp-index';
import { isOnManager, MORE_SECTIONS } from '../../shared/manager/manager-sections';
import { icon, MODE_GLYPHS } from '../app/icons';
import { isActionOf } from '../keys/action-of';
import { MODE_NAMES } from '../keys/help';
import { paragraph } from './queues-view';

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
  let sections: typeof MORE_SECTIONS = [];
  let rows: HTMLElement[] = [];
  element.append(list);

  // The sections whose features are on, read again each time the tab is come to.
  function draw(): void {
    sections = MORE_SECTIONS.filter(isOnManager);
    rows = sections.map(({ mode, about }, at) => {
      const row = document.createElement('li');
      row.className = 'queues-row';
      const body = document.createElement('div');
      body.className = 'queues-body';
      body.append(paragraph('queues-first', MODE_NAMES[mode]), paragraph('queues-meta', about));
      row.append(icon(MODE_GLYPHS[mode]), body);
      row.addEventListener('click', () => {
        select(at);
        onOpen(mode);
      });
      return row;
    });
    list.replaceChildren(...rows);
    select(selected);
  }

  function select(at: number): void {
    selected = clampIndex(at, rows.length - 1);
    rows.forEach((row, index) => row.classList.toggle('highlighted', index === selected));
    rows[selected]?.scrollIntoView({ block: 'nearest' });
  }

  return {
    element,
    focus() {
      draw();
      element.focus();
    },
    runAction(action) {
      if (!isActionOf(action, 'more')) return;
      switch (action.kind) {
        case 'more-select': return select(selected + (action.direction === 'up' ? -1 : 1));
        case 'more-open': return sections[selected] && onOpen(sections[selected].mode);
        default: return action satisfies never;
      }
    },
  };
}
